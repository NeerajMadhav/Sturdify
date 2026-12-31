#!/usr/bin/env node
// Validates the kit: skill frontmatter (Agent Skills spec), trigger-table coverage and size budgets, routing references,
// markdown links and anchors, subagent frontmatter, skill-scout manifest (incl. the clients table), maturity.yml structure and owners,
// the Claude Code plugin files, trigger-eval coverage, the installer's project_context upgrade, a global install into a fake home (expected paths read from manifest.clients),
// and client auto-detect from project markers, home markers, and PATH, isolated from this machine's real home and PATH.
// Behaviour tests (git guard decisions, updates, uninstall, external skills) are in test/.
// Usage: node bin/validate.mjs   (exit 1 on errors)

import { execFile, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_FORMATS, parseAgent } from "./lib/agents.mjs";
import { loadClients } from "./lib/clients.mjs";
import { HOOK_FORMATS } from "./lib/hooks.mjs";
import { skillHash } from "./lib/ledger.mjs";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS = join(KIT, "skills");
const MANUAL_ONLY = new Set(["incident-response", "deployment"]);
// Claude Code lists about 8,000 characters of skill descriptions (1% of a 200K context) for every installed skill together, so the kit must leave room for others.
const DESCRIPTION_MAX = 190;
const DESCRIPTIONS_TOTAL_MAX = 6000;
let descriptionChars = 0;
const errors = [];
const warnings = [];
const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const rel = (p) => relative(KIT, p).replace(/\\/g, "/");

/** Returns { fields, body } from a markdown file with YAML frontmatter, folding multi-line values. */
function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return null;
  const fields = {};
  let key = null;
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) { key = kv[1]; fields[key] = /^[>|]-?$/.test(kv[2]) ? "" : kv[2].replace(/^["']|["']$/g, ""); }
    else if (key && /^\s+\S/.test(line)) fields[key] = `${fields[key]} ${line.trim()}`.trim();
  }
  return { fields, body: text.slice(m[0].length) };
}

/** GitHub-style heading anchor. */
const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (p.endsWith(".md")) out.push(p);
  }
  return out;
}

// Skills: spec frontmatter + kit conventions
const skillNames = readdirSync(SKILLS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const bundled = existsSync(join(KIT, ".agents", "skills")) ? readdirSync(join(KIT, ".agents", "skills")) : [];
const knownSkills = new Set([...skillNames, ...bundled]);

for (const name of skillNames) {
  const file = join(SKILLS, name, "SKILL.md");
  if (!existsSync(file)) { errors.push(`skills/${name}: missing SKILL.md`); continue; }
  const text = read(file);
  const fm = frontmatter(text);
  if (!fm) { errors.push(`skills/${name}/SKILL.md: missing YAML frontmatter on line 1`); continue; }
  const { name: n, description: d = "" } = fm.fields;
  if (n !== name) errors.push(`skills/${name}/SKILL.md: name '${n}' must equal folder '${name}'`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) errors.push(`skills/${name}: name must be lowercase letters/digits/single hyphens, max 64`);
  if (!d) errors.push(`skills/${name}/SKILL.md: missing description`);
  // Clients cut long skill lists from the end of each description, so the distinctive words must come first and stay short.
  descriptionChars += d.length;
  if (d.length > DESCRIPTION_MAX) errors.push(`skills/${name}/SKILL.md: description ${d.length} chars > ${DESCRIPTION_MAX}`);
  if (/^Load\b/i.test(d)) errors.push(`skills/${name}/SKILL.md: description must start with what the skill covers, not 'Load when'`);
  if ("paths" in fm.fields) errors.push(`skills/${name}/SKILL.md: remove 'paths' (clients hide the skill until a matching file is touched)`);
  if (!/Not for: /.test(d)) errors.push(`skills/${name}/SKILL.md: description has no 'Not for:' boundary`);
  if (d.includes('"')) errors.push(`skills/${name}/SKILL.md: description has double quotes (some clients show them as &quot;)`);
  for (const [needle, msg] of [["GLOBAL.md", "must link GLOBAL.md"], ["Active skill:", "routing gate must inline the 'Active skill:' step"], ["Routing Gate", "missing Routing Gate section"], ["Cross-Skill Routing", "missing Cross-Skill Routing section"]]) {
    if (!fm.body.includes(needle)) errors.push(`skills/${name}/SKILL.md: ${msg}`);
  }
  if ("argument-hint" in fm.fields) errors.push(`skills/${name}/SKILL.md: remove 'argument-hint' (not supported everywhere)`);
  const manual = fm.fields["disable-model-invocation"] === "true";
  if (MANUAL_ONLY.has(name) !== manual) errors.push(`skills/${name}/SKILL.md: disable-model-invocation must be ${MANUAL_ONLY.has(name)}`);
  const codexPolicy = join(SKILLS, name, "agents", "openai.yaml");
  if (MANUAL_ONLY.has(name) !== (existsSync(codexPolicy) && /allow_implicit_invocation: false/.test(read(codexPolicy)))) errors.push(`skills/${name}: agents/openai.yaml must set allow_implicit_invocation: false for manual-only skills, and only for them`);
}
if (descriptionChars > DESCRIPTIONS_TOTAL_MAX) errors.push(`skill descriptions total ${descriptionChars} chars > ${DESCRIPTIONS_TOTAL_MAX} (they load in every session)`);

// PLAYBOOK.md: the trigger table's "Choose" column routes to every skill, and only to real skills
const global = read(join(SKILLS, "GLOBAL.md"));
const playbook = read(join(SKILLS, "PLAYBOOK.md"));
const triggerMatch = playbook.match(/### Trigger Disambiguation\n([\s\S]*?)\n\n/);
if (!triggerMatch) errors.push("PLAYBOOK.md: 'Trigger Disambiguation' table not found");
else {
  const chosen = new Set();
  for (const row of triggerMatch[1].split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| User") && !l.startsWith("|--"))) {
    for (const m of row.split("|")[2].matchAll(/`\/?([a-z0-9-]+)`/g)) chosen.add(m[1]);
  }
  for (const s of skillNames) if (!chosen.has(s)) errors.push(`PLAYBOOK.md: trigger table never routes to '${s}'`);
  for (const c of chosen) if (!skillNames.includes(c)) errors.push(`PLAYBOOK.md: trigger table routes to '${c}' but no such skill folder`);
}
// project_context/ is optional: a skill may add one of its files only when the folder is already there. kickoff and adopt create it, on request.
for (const s of skillNames.filter((n) => !["kickoff", "adopt"].includes(n))) {
  for (const line of read(join(SKILLS, s, "SKILL.md")).split("\n")) if (/copy (it from )?`\.\.\/kickoff\/templates\/project_context/.test(line) && !/`project_context\/` exists/.test(line)) errors.push(`skills/${s}/SKILL.md: creates a project_context file without checking that the folder exists`);
}
// The shared rules reach every agent, so they must not assume one. Paths in backticks (`.claude/skills/`) are fine.
for (const file of ["templates/AGENTS.block.md", "skills/GLOBAL.md"]) {
  const prose = read(join(KIT, file)).replace(/`[^`]*`/g, "");
  const { clients } = JSON.parse(read(join(SKILLS, "skill-scout", "manifest.json")));
  for (const { id } of clients) if (new RegExp(`\\b${id}\\b`, "i").test(prose)) errors.push(`${file}: names '${id}'; shared rules must work in any agent`);
}
// What an agent reads before it starts costs tokens on every task, so each file has a budget. Over it → move detail to a skill or PLAYBOOK.md.
for (const [file, maxKb, why] of [["templates/AGENTS.block.md", 3.5, "loaded in every session"], ["skills/GLOBAL.md", 13, "read by every skill"], ["skills/PLAYBOOK.md", 21, "opened for lookups"]]) {
  const kb = Buffer.byteLength(read(join(KIT, file))) / 1024;
  if (kb > maxKb) errors.push(`${file}: ${kb.toFixed(1)} KB exceeds its ${maxKb} KB budget (${why})`);
}
for (const s of skillNames) {
  const kb = Buffer.byteLength(read(join(SKILLS, s, "SKILL.md"))) / 1024;
  if (kb > 9) warnings.push(`skills/${s}/SKILL.md: ${kb.toFixed(1)} KB — consider trimming (target under 9 KB)`);
}

// Routing tables: every **skill** in a table row's first cell must exist; every skill is referenced somewhere
const referenced = new Set();
for (const file of walk(SKILLS)) {
  const text = read(file);
  for (const m of text.matchAll(/^\|\s*\*\*([a-z0-9-]+)\*\*\s*\|/gm)) {
    if (!knownSkills.has(m[1])) errors.push(`${rel(file)}: routing table references unknown skill '${m[1]}'`);
  }
  for (const m of text.matchAll(/\*\*([a-z][a-z0-9-]*)\*\*/g)) if (knownSkills.has(m[1])) referenced.add(m[1]);
  for (const m of text.matchAll(/`([a-z][a-z0-9-]*)`/g)) if (skillNames.includes(m[1])) referenced.add(m[1]);
}
for (const s of skillNames) if (!MANUAL_ONLY.has(s) && !referenced.has(s)) warnings.push(`skill '${s}' is never referenced by another skill (no handoff into it)`);

// Markdown links and anchors across the kit
const mdFiles = [...walk(SKILLS), ...walk(join(KIT, "agents")), ...walk(join(KIT, "templates")), join(KIT, "README.md"), join(KIT, "SOURCES.md"), join(KIT, "SECURITY.md"), join(KIT, "THIRD_PARTY_NOTICES.md")].filter(existsSync);
const anchorCache = new Map();
const anchorsOf = (p) => {
  if (!anchorCache.has(p)) anchorCache.set(p, new Set([...read(p).matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1]))));
  return anchorCache.get(p);
};
for (const file of mdFiles) {
  const text = read(file).replace(/```[\s\S]*?```/g, "");
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const link = m[1];
    if (/^(https?:|mailto:)/.test(link)) continue;
    const [path, anchor] = link.split("#");
    const target = path ? resolve(dirname(file), path) : file;
    if (!existsSync(target)) { errors.push(`${rel(file)}: broken link '${link}'`); continue; }
    if (anchor && target.endsWith(".md") && statSync(target).isFile() && !anchorsOf(target).has(anchor)) errors.push(`${rel(file)}: link '${link}' points to a missing heading`);
  }
}

// Subagents
const agentsDir = join(KIT, "agents");
for (const f of readdirSync(agentsDir).filter((f) => f.endsWith(".md"))) {
  const fm = frontmatter(read(join(agentsDir, f)));
  const base = f.replace(/\.md$/, "");
  if (!fm) { errors.push(`agents/${f}: missing YAML frontmatter`); continue; }
  if (fm.fields.name !== base) errors.push(`agents/${f}: name must equal '${base}'`);
  if (!fm.fields.description) errors.push(`agents/${f}: missing description`);
  if (fm.fields.model !== "inherit") errors.push(`agents/${f}: model must be 'inherit'; a named model breaks for users who do not have it`);
  if ("readonly" in fm.fields) errors.push(`agents/${f}: use 'tools' (Claude Code format); the installer adds readonly for Cursor`);
  if (!skillNames.includes(fm.fields.skills)) errors.push(`agents/${f}: skills must name one kit skill to preload`);
  const parsed = parseAgent(read(join(agentsDir, f)));
  if (parsed.readonly && /\bBash\b/.test(parsed.tools) && !/Never use it to create, edit, or delete/.test(parsed.body)) errors.push(`agents/${f}: a checker with a shell must be told not to change files with it`);
  for (const [format, { render }] of Object.entries(AGENT_FORMATS)) if (!render(read(join(agentsDir, f)), {}).includes(base)) errors.push(`agents/${f}: cannot be converted to ${format}`);
  if (fm.body.trim().length < 100) errors.push(`agents/${f}: prompt body is too short to be useful`);
}

// skill-scout manifest
try {
  const manifest = JSON.parse(read(join(SKILLS, "skill-scout", "manifest.json")));
  for (const key of ["policy", "core", "conditional", "shared", "clients", "other_clients", "screens", "stack_files"]) if (!manifest[key]) errors.push(`manifest.json: missing '${key}'`);
  const sc = manifest.policy?.scanner;
  if (!sc?.tool || !Array.isArray(sc.args) || !Array.isArray(sc.block_severity) || !sc.requires) errors.push("manifest.json: policy.scanner needs tool, args[], block_severity[], requires");
  else if (!sc.args.includes("--no-llm")) errors.push("manifest.json: policy.scanner.args must include --no-llm (keeps skill contents local)");
  for (const e of [...manifest.core, ...manifest.conditional]) {
    if (!e.source || !e.skill || !e.why) errors.push(`manifest.json: entry ${JSON.stringify(e)} needs source, skill, why`);
    if (e.bundle === false && bundled.includes(e.skill)) errors.push(`manifest skill '${e.skill}' is marked bundle:false but .agents/skills/${e.skill} exists (license)`);
    else if (e.bundle !== false && !bundled.includes(e.skill)) warnings.push(`manifest skill '${e.skill}' has no bundled copy in .agents/skills (offline install skips it)`);
  }
  const kitText = skillNames.filter((n) => n !== "skill-scout").map((n) => read(join(SKILLS, n, "SKILL.md"))).join("\n");
  for (const e of [...manifest.core, ...manifest.conditional]) if (!kitText.includes(`**${e.skill}**`)) errors.push(`manifest skill '${e.skill}': no kit skill tells the agent when to use it`);
  const lock = JSON.parse(read(join(KIT, "skills-lock.json"))).skills;
  for (const e of manifest.policy.audit_exceptions ?? []) {
    if (!["skill", "commit", "level", "reason", "approved_by", "date"].every((k) => e[k])) errors.push(`manifest.json: audit exception ${JSON.stringify(e)} needs skill, commit, level, reason, approved_by, date`);
    else if (lock[e.skill]?.commit !== e.commit) errors.push(`manifest.json: audit exception for '${e.skill}' is not for the pinned commit; review the new version`);
  }
  for (const name of bundled) if (skillHash(join(KIT, ".agents", "skills", name)) !== lock[name]?.computedHash) errors.push(`.agents/skills/${name}: does not match the reviewed version in skills-lock.json`);
  for (const [name, e] of Object.entries(manifest.policy.known_audits ?? {})) if (!e.level || !e.detail || lock[name]?.commit !== e.commit) errors.push(`manifest.json: known_audits.${name} needs level, detail, and the pinned commit; after moving a pin, read the audit again`);
  for (const r of manifest.stack_files?.list ?? []) {
    try { new RegExp(r.file); if (r.pattern && !new RegExp(`${r.pattern}|`, "gm").exec("").slice(1).length) throw new Error("pattern has no group"); } catch (e) { errors.push(`manifest.json: stack_files ${r.file}: ${e.message}`); }
    if (r.format ? !["json", "pyproject"].includes(r.format) || (r.format === "json" && !r.keys?.length) : !r.pattern) errors.push(`manifest.json: stack_files ${r.file} needs a pattern, or format json (with keys) or pyproject`);
  }
  for (const e of manifest.ask_first ?? []) {
    if (!e.when || !e.source || !e.skill || !e.why) errors.push(`manifest.json: ask_first entry ${JSON.stringify(e)} needs when, source, skill, why`);
  }
  for (const e of manifest.core) if (e.needs !== undefined && e.needs !== "screens") errors.push(`manifest.json: core '${e.skill}' needs must be "screens" or absent`);
  const scr = manifest.screens;
  if (!["deps", "extensions", "skip_dirs"].every((k) => Array.isArray(scr?.[k]))) errors.push("manifest.json: screens needs deps[], extensions[], skip_dirs[]");
  // Managed block = markers (~110 chars) + AGENTS.block.md; it must fit every client's rules-file limit.
  const blockChars = read(join(KIT, "templates", "AGENTS.block.md")).trim().length + 110;
  const readme = read(join(KIT, "README.md"));
  const ids = new Set();
  const names = new Set();
  const detailed = new Set(manifest.clients.map((c) => c.id));
  for (const c of loadClients(manifest).clients) {
    const where = `manifest.json: client '${c.id}'`;
    if (!/^[a-z][a-z0-9-]*$/.test(c.id ?? "") || ids.has(c.id)) errors.push(`${where}: id must be unique, lowercase`);
    ids.add(c.id);
    if (!c.name) errors.push(`${where}: needs a name`);
    for (const n of new Set([c.id, c.skills_cli, ...(c.aliases ?? [])].filter(Boolean))) { if (names.has(n)) errors.push(`${where}: '${n}' already names another client`); names.add(n); }
    for (const k of ["project", "home", "cli"]) if (!Array.isArray(c.detect?.[k])) errors.push(`${where}: detect.${k} must be an array`);
    for (const k of ["project", "global"]) if (!Array.isArray(c.skill_dirs?.[k]) || !Array.isArray(c.rules?.[k])) errors.push(`${where}: skill_dirs.${k} and rules.${k} must be arrays`);
    const projectPaths = [...(c.detect?.project ?? []), ...(c.skill_dirs?.project ?? []), ...(c.rules?.project ?? []).map((r) => r.path)];
    if (projectPaths.some((p) => p?.startsWith("${"))) errors.push(`${where}: \${ENV:-default} paths are only for home-folder entries`);
    for (const r of [...(c.rules?.project ?? []), ...(c.rules?.global ?? [])]) {
      if (!r.path || !["block", "import", "cursor-rule"].includes(r.format ?? "block")) errors.push(`${where}: rule ${JSON.stringify(r)} needs path and format block | import | cursor-rule`);
      if (r.max_chars && blockChars > r.max_chars) errors.push(`${where}: rules block (~${blockChars} chars) exceeds ${r.path} limit ${r.max_chars}`);
    }
    if (c.subagents && (!AGENT_FORMATS[c.subagents.format] || !c.subagents.dir)) errors.push(`${where}: subagents needs format ${Object.keys(AGENT_FORMATS).join(" | ")} and dir`);
    if (c.hooks !== undefined && (!HOOK_FORMATS.includes(c.hooks.format) || !c.hooks.dir)) errors.push(`${where}: hooks needs format ${HOOK_FORMATS.join(" | ")} and dir`);
    if (detailed.has(c.id) && !readme.includes(c.name)) errors.push(`README.md: never names client '${c.name}' from manifest.clients`);
  }
  const sh = manifest.shared;
  if (!sh?.skills || !sh?.rules || !sh?.skills_cli || !sh?.default_clients?.length || !sh.default_clients.every((id) => ids.has(id))) errors.push("manifest.json: shared needs skills, rules, skills_cli, and default_clients that are client ids");
} catch (e) {
  errors.push(`skills/skill-scout/manifest.json: invalid JSON (${e.message})`);
}

// maturity.yml template
const tplDir = join(SKILLS, "kickoff", "templates", "project_context");
const maturity = read(join(tplDir, "maturity.yml"));
if (/\t/.test(maturity)) errors.push("maturity.yml: contains tabs (YAML requires spaces)");
const ids = [...maturity.matchAll(/^\s+- id: (\S+)\n\s+check: (.+)\n\s+status: (\S+)\n\s+evidence: (.*)$/gm)];
const allIds = [...maturity.matchAll(/- id: (\S+)/g)].map((m) => m[1]);
// `npx -y` downloads and runs a package without asking, so it needs an exact version; a new release could otherwise run unreviewed.
for (const file of mdFiles.filter((p) => !p.startsWith(join(KIT, "README")))) {
  for (const m of read(file).matchAll(/\bnpx (?:-y|--yes) ([^\s`]+)/g)) if (!/@\d+\.\d+\.\d+$/.test(m[1]) && m[1] !== "<skills_cli>") errors.push(`${rel(file)}: 'npx -y ${m[1]}' needs an exact version`);
}
// The MVP path must say when each demo and client-mvp check gets done; one it forgets surfaces late, as rework.
{
  const path = read(join(SKILLS, "PLAYBOOK.md")).match(/^## MVP path\n[\s\S]*?(?=^## )/m)?.[0] ?? "";
  const named = new Set([...path.matchAll(/\b(DE|MVP)-(\d+(?:, \d+)*)/g)].flatMap(([, p, n]) => n.split(", ").map((x) => `${p}-${x}`)));
  const missing = allIds.filter((id) => /^(DE|MVP)-/.test(id) && !named.has(id));
  if (missing.length) errors.push(`skills/PLAYBOOK.md: MVP path does not say when these checks are done: ${missing.join(", ")}`);
}
if (ids.length !== allIds.length) errors.push(`maturity.yml: ${allIds.length - ids.length} check(s) not in 'id / check / status / evidence' order`);
const dupes = allIds.filter((id, i) => allIds.indexOf(id) !== i);
if (dupes.length) errors.push(`maturity.yml: duplicate ids ${[...new Set(dupes)].join(", ")}`);
for (const [, id, check, status] of ids) {
  if (!["pass", "fail", "unknown", "n/a"].includes(status)) errors.push(`maturity.yml: ${id} has invalid status '${status}'`);
  if (/:\s/.test(check) && !/^["']/.test(check)) errors.push(`maturity.yml: ${id} check text contains ': ' - quote it or YAML breaks`);
}

// Every project copies these templates, so they must stay blank: headings, hints in comments, empty tables. Project details belong in the project's own project_context/.
{
  const FIXED = [/^Deny by default: /, /^Harness \/ UI protocol: none, /]; // standing instructions that ship outside a comment
  const forms = readdirSync(tplDir).filter((f) => f.endsWith(".md") && f !== "GUIDE.md").map((f) => join(tplDir, f));
  for (const file of [...forms, join(tplDir, "..", "DESIGN.md")]) {
    const body = read(file).replace(/<!--[\s\S]*?-->/g, "").split(/^(?=## )/m).slice(1).join("").split("\n").map((l) => l.trim());
    body.forEach((line, i) => {
      if (!line || line.startsWith("## ") || FIXED.some((re) => re.test(line))) return;
      if (/^- \*\*[^*]+:\*\*( none)?$/.test(line)) return; // empty Checkpoint field
      if (line.startsWith("|")) {
        if (/^\|[-| ]+\|$/.test(line) || /^\|[-| ]+\|$/.test(body[i + 1] ?? "")) return; // table header
        if (line.split("|").slice(2, -1).every((cell) => !cell.trim() || /^`n\/a — /.test(cell.trim()))) return; // label with an empty value
      }
      errors.push(`${rel(file)}: template must stay blank, found "${line.slice(0, 60)}"`);
    });
  }
  const START = { stage: "0", stage_name: "intake", target_level: "null", current_level: "none", last_assessed: "null", checks_fitted: "false", skipped_checks: "[]" };
  for (const [key, value] of Object.entries(START)) if (maturity.match(new RegExp(`^${key}: *(\\S+)`, "m"))?.[1] !== value) errors.push(`maturity.yml: template must stay blank, ${key} should be ${value}`);
  for (const [, id, , status, evidence] of ids) if (status !== "unknown" || evidence.trim() !== '""') errors.push(`maturity.yml: template must stay blank, ${id} has a score or evidence`);
}

// References like "`ops.md` → **Release log**" must name a real heading in that template
// Every readiness check has one owner skill to route a failure to.
const owners = [...read(join(SKILLS, "maturity-gate", "SKILL.md")).matchAll(/^\| \*\*[a-z-]+\*\* \| ((?:(?:PR|DE|MVP|PRD)-\d+(?:, )?)+) \|$/gm)].flatMap((m) => m[1].split(", "));
for (const id of allIds) if (owners.filter((o) => o === id).length !== 1) errors.push(`maturity-gate: ${id} needs exactly one owner skill (found ${owners.filter((o) => o === id).length})`);
for (const id of owners) if (!allIds.includes(id)) errors.push(`maturity-gate: owner table names unknown check ${id}`);

const headings = Object.fromEntries(readdirSync(tplDir).filter((f) => f.endsWith(".md")).map((f) => [f, [...read(join(tplDir, f)).matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())]));
let sectionRefs = 0;
for (const file of mdFiles) {
  for (const m of read(file).matchAll(/`(?:project_context\/)?([\w-]+\.md)`\s*→\s*\*{0,2}([A-Z][^,;.)|*\n`]*)/g)) {
    const [, tpl, raw] = m;
    if (!headings[tpl]) continue;
    const ref = raw.trim();
    sectionRefs++;
    if (!headings[tpl].some((h) => ref.startsWith(h) || h.startsWith(ref))) errors.push(`${rel(file)}: ${tpl} has no section '${ref}'`);
  }
}
for (const [file, needle] of [["skills/plan/SKILL.md", "## Progress"], ["skills/plan/SKILL.md", "**Resume:**"]]) {
  if (!read(join(KIT, file)).includes(needle)) errors.push(`${file}: missing '${needle}' (checkpoint contract)`);
}

// Claude Code plugin: same version as the package, valid hooks whose scripts exist, session text under the 10,000-char hook limit
try {
  const pkg = JSON.parse(read(join(KIT, "package.json")));
  const plugin = JSON.parse(read(join(KIT, ".claude-plugin", "plugin.json")));
  const market = JSON.parse(read(join(KIT, ".claude-plugin", "marketplace.json")));
  if (plugin.version !== pkg.version) errors.push(`plugin.json: version ${plugin.version} must equal package.json ${pkg.version}`);
  if (!market.plugins?.some((p) => p.name === plugin.name && p.source === "./")) errors.push("marketplace.json: must list the plugin with source './'");
  for (const h of Object.values(JSON.parse(read(join(KIT, "hooks", "hooks.json"))).hooks).flat().flatMap((e) => e.hooks)) {
    const script = h.args?.[0]?.replace("${CLAUDE_PLUGIN_ROOT}/", "");
    if (!script || !existsSync(join(KIT, script))) errors.push(`hooks/hooks.json: script '${script}' not found`);
    else if (!pkg.files.includes(script.split("/")[0])) errors.push(`package.json: files must include '${script.split("/")[0]}'`);
  }
  const session = spawnSync(process.execPath, [join(KIT, "hooks", "session-rules.mjs")], { encoding: "utf8" }).stdout;
  if (!session.includes("GLOBAL.md") || session.length > 10000) errors.push(`hooks/session-rules.mjs: must print the rules in under 10,000 chars (got ${session.length})`);
} catch (e) {
  errors.push(`Claude Code plugin files: ${e.message}`);
}

// Trigger evals: every auto-invoked skill has at least two prompts that should pick it, and expectations name real skills
const evalCases = JSON.parse(read(join(KIT, "evals", "triggers.json"))).cases;
for (const s of skillNames) {
  const n = evalCases.filter((c) => c.expect.includes(s)).length;
  if (!MANUAL_ONLY.has(s) && n < 2) errors.push(`evals/triggers.json: '${s}' has ${n} prompt(s), needs 2`);
}
for (const c of evalCases) for (const s of c.expect) if (s !== "none" && !skillNames.includes(s)) errors.push(`evals/triggers.json: unknown skill '${s}'`);

// Install tests below read client paths from the manifest and run with a fake home, an empty PATH, and no
// ${ENV:-default} overrides, so this machine's real tools and config never change the result or get written to.
const MANIFEST = JSON.parse(read(join(SKILLS, "skill-scout", "manifest.json")));
const { clients: CLIENTS } = loadClients(MANIFEST);
const ENV_OVERRIDES = [...new Set([...JSON.stringify(CLIENTS).matchAll(/\$\{(\w+):-/g)].map((m) => m[1]))];
const installer = join(KIT, "bin", "install.mjs");
/** Runs node and resolves to { status, stdout, stderr }. Async, so the independent install checks below run side by side. */
const node = (args, options) => new Promise((done) => {
  execFile(process.execPath, args, { ...options, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => done({ status: error?.code ?? 0, stdout, stderr }));
});
/** Env with HOME/USERPROFILE = home, PATH = pathDir only, and client config-folder overrides removed. */
function isolatedEnv(home, pathDir, extra = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== "path" && !ENV_OVERRIDES.includes(k)));
  return { ...env, HOME: home, USERPROFILE: home, PATH: pathDir, ...extra };
}
/** Home-folder path of a manifest entry, using its ${ENV:-default} default. */
const homeEntry = (home, p) => join(home, p.replace(/^\$\{\w+:-([^}]*)\}/, "$1"));
const toolList = (r) => (`${r.stdout}`.match(/ for: ([^\n(]+)/)?.[1] ?? "").trim().split(/,\s*/).filter(Boolean);

// Installer upgrade: existing project_context text is kept and missing template sections are appended once
async function checkUpgrade() {
  const tmp = mkdtempSync(join(tmpdir(), "sturdify-validate-"));
  try {
    mkdirSync(join(tmp, "project_context"));
    const old = "# Product\n\n## Summary\nCLIENT TEXT\n";
    writeFileSync(join(tmp, "project_context", "product.md"), old);
    writeFileSync(join(tmp, "project_context", "ui.md"), "# UI\n");
    const install = () => node([join(KIT, "bin", "install.mjs"), "--target", tmp, "--tools", "codex", "--skip-external"], {});
    const first = await install();
    const second = await install();
    const after = read(join(tmp, "project_context", "product.md"));
    const want = headings["product.md"];
    if (first.status !== 0 || second.status !== 0) errors.push(`installer: exit ${first.status}/${second.status} (${(first.stderr || second.stderr).trim()})`);
    else if (!after.startsWith(old) || want.some((h) => after.split(`## ${h}\n`).length !== 2)) errors.push("installer: upgrade must keep existing product.md text and add each missing template section exactly once");
    const ctx = (f) => existsSync(join(tmp, "project_context", f));
    if (!ctx("tracker.md") || !ctx("maturity.yml")) errors.push("installer: core project_context files (tracker.md, maturity.yml) not created");
    if (ctx("backend.md") || ctx("data.md") || ctx("ml.md")) errors.push("installer: backend.md / data.md / ml.md must be left to kickoff or adopt, not created by the installer");
    if (headings["ui.md"].some((h) => !read(join(tmp, "project_context", "ui.md")).includes(`## ${h}\n`))) errors.push("installer: an existing ui.md must still gain its missing template sections");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// Global install into a fake home: every client's skill folders, rules files, and subagents land where manifest.clients says; hooks.json is merged; blocks are written once
async function checkGlobalInstall() {
  const home = mkdtempSync(join(tmpdir(), "sturdify-home-"));
  try {
    const env = isolatedEnv(home, join(home, "no-bin"));
    const seen = (await node(["-e", "process.stdout.write(require('os').homedir())"], { env })).stdout;
    if (resolve(seen) !== resolve(home)) throw new Error(`cannot redirect the home folder for the global install test (got ${seen})`);
    const other = { command: "node other.mjs" };
    mkdirSync(join(home, ".cursor"));
    writeFileSync(join(home, ".cursor", "hooks.json"), JSON.stringify({ version: 1, hooks: { beforeShellExecution: [other] } }));
    const install = () => node([installer, "--global", "--tools", CLIENTS.map((c) => c.id).join(","), "--skip-external"], { env });
    const runs = [await install(), await install()];
    const bad = runs.find((r) => r.status !== 0);
    if (bad) errors.push(`global install: exit ${bad.status} (${bad.stderr.trim()})`);
    else {
      const at = (...p) => join(home, ...p);
      const expected = [at(MANIFEST.shared.skills, "GLOBAL.md"), at(MANIFEST.shared.skills, "kickoff", "templates", "project_context", "product.md"), at(".cursor", "hooks", "git-guard.mjs")];
      const blocks = [];
      for (const c of CLIENTS) {
        for (const d of c.skill_dirs.global) expected.push(join(homeEntry(home, d), "kickoff", "templates", "project_context", "maturity.yml"));
        if (c.subagents) expected.push(join(homeEntry(home, c.subagents.global_dir ?? c.subagents.dir), `reviewer${AGENT_FORMATS[c.subagents.format].ext}`));
        for (const r of c.rules.global) { expected.push(homeEntry(home, r.path)); if ((r.format ?? "block") === "block") blocks.push(homeEntry(home, r.path)); }
      }
      for (const p of expected) if (!existsSync(p)) errors.push(`global install: missing ${relative(home, p)}`);
      const shell = JSON.parse(read(at(".cursor", "hooks.json"))).hooks.beforeShellExecution;
      if (shell[0]?.command !== other.command || shell.filter((h) => h.command.includes("git-guard.mjs")).length !== 1) errors.push("global install: ~/.cursor/hooks.json must keep existing hooks and add the git guard once");
      for (const f of blocks) if (existsSync(f) && read(f).split("sturdify:start").length !== 2) errors.push(`global install: ${relative(home, f)} must hold the rules block exactly once`);
      // Paths an earlier kit version wrote that no client reads.
      for (const p of [at(".kiro", "AGENTS.md"), at(".codeium", "windsurf", "AGENTS.md"), at(".windsurf", "skills"), at(".codeium", "windsurf", "skills")]) {
        if (existsSync(p)) errors.push(`global install: wrote ${relative(home, p)}, which no client reads`);
      }
      if (existsSync(at("project_context")) || existsSync(at(MANIFEST.shared.rules))) errors.push("global install: must not create project files in the home folder");
      const alt = at("codex-elsewhere");
      const moved = await node([installer, "--global", "--tools", "codex", "--skip-external"], { env: { ...env, CODEX_HOME: alt } });
      if (moved.status !== 0 || !existsSync(join(alt, "AGENTS.md"))) errors.push("global install: CODEX_HOME must redirect Codex's AGENTS.md");
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

// Project install for clients that read the shared folders: AGENTS.md + .agents/skills, a .kiro/skills copy, and nothing for unselected clients
async function checkSharedInstall() {
  const multi = mkdtempSync(join(tmpdir(), "sturdify-multi-"));
  try {
    const r = await node([installer, "--target", multi, "--tools", "copilot,windsurf,kiro,antigravity,opencode", "--skip-external"], {});
    if (r.status !== 0) errors.push(`multi-tool install: exit ${r.status} (${r.stderr.trim()})`);
    else {
      for (const p of [join(multi, ".agents", "skills", "GLOBAL.md"), join(multi, ".kiro", "skills", "GLOBAL.md"), join(multi, "AGENTS.md")]) {
        if (!existsSync(p)) errors.push(`multi-tool install: missing ${relative(multi, p)}`);
      }
      // Windsurf and Antigravity read .agents/skills and AGENTS.md; a GEMINI.md or .windsurf/skills copy would load the kit twice.
      for (const p of [join(multi, "GEMINI.md"), join(multi, ".windsurf", "skills"), join(multi, ".cursor"), join(multi, ".claude"), join(multi, "CLAUDE.md")]) {
        if (existsSync(p)) errors.push(`multi-tool install: must not write ${relative(multi, p)}`);
      }
    }
  } finally {
    rmSync(multi, { recursive: true, force: true });
  }
}

// Auto-detect: project markers, home markers, and a CLI on PATH each select a client; nothing found -> default client, said out loud
async function checkAutoDetect() {
  const sandbox = mkdtempSync(join(tmpdir(), "sturdify-dyn-"));
  try {
    const fakeHome = join(sandbox, "home");
    const bin = join(sandbox, "bin");
    mkdirSync(fakeHome, { recursive: true });
    mkdirSync(bin, { recursive: true });
    const env = isolatedEnv(fakeHome, bin);
    const project = (name, dirs = []) => {
      const p = join(sandbox, name);
      for (const d of dirs) mkdirSync(join(p, d), { recursive: true });
      mkdirSync(p, { recursive: true });
      return p;
    };
    const detect = (target) => node([installer, "--target", target, "--skip-external"], { env });

    const bare = await detect(project("bare"));
    const def = MANIFEST.shared.default_clients;
    if (bare.status !== 0) errors.push(`auto-detect: bare project exit ${bare.status} (${bare.stderr.trim()})`);
    else if (toolList(bare).join(",") !== def.join(",") || !bare.stdout.includes("no known agent found")) errors.push(`auto-detect: bare project must fall back to ${def.join(",")} and say so (got ${toolList(bare).join(",")})`);

    const marked = project("marked", [".kiro", ".windsurf", ".agent", ".github/skills"]);
    const r = await detect(marked);
    const want = ["copilot", "windsurf", "kiro", "antigravity"];
    if (r.status !== 0) errors.push(`auto-detect: marked project exit ${r.status} (${r.stderr.trim()})`);
    else {
      const got = toolList(r);
      if (want.some((t) => !got.includes(t)) || got.length !== want.length) errors.push(`auto-detect: project markers must select exactly ${want.join(",")} (got ${got.join(",")})`);
      if (!existsSync(join(marked, ".kiro", "skills", "GLOBAL.md")) || existsSync(join(marked, ".cursor"))) errors.push("auto-detect: marked project must get .kiro/skills and no Cursor files");
    }

    writeFileSync(join(bin, process.platform === "win32" ? "claude.cmd" : "claude"), "");
    mkdirSync(join(fakeHome, ".codeium", "windsurf"), { recursive: true });
    const viaMachine = project("machine");
    const m = await detect(viaMachine);
    if (m.status !== 0) errors.push(`auto-detect: CLI/home detection exit ${m.status} (${m.stderr.trim()})`);
    else {
      const got = toolList(m);
      if (!got.includes("claude") || !got.includes("windsurf")) errors.push(`auto-detect: a CLI on PATH (claude) and a home marker (~/.codeium/windsurf) must be detected (got ${got.join(",")})`);
      if (!existsSync(join(viaMachine, "CLAUDE.md")) || !existsSync(join(viaMachine, ".claude", "skills", "GLOBAL.md"))) errors.push("auto-detect: detected Claude Code must get CLAUDE.md and .claude/skills");
    }

    const bad = await node([installer, "--target", viaMachine, "--tools", "notepad", "--skip-external"], { env });
    if (bad.status === 0 || !`${bad.stderr}${bad.stdout}`.includes("Unknown --tools")) errors.push("auto-detect: unknown --tools must fail");
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

await Promise.all([checkUpgrade(), checkGlobalInstall(), checkSharedInstall(), checkAutoDetect()]);

console.log(`Kit validation: ${skillNames.length} skills, ${readdirSync(agentsDir).filter((f) => f.endsWith(".md")).length} agents, ${allIds.length} maturity checks, ${mdFiles.length} markdown files, ${sectionRefs} template-section references`);
for (const w of warnings) console.log(`  warn: ${w}`);
for (const e of errors) console.log(`  ERROR: ${e}`);
console.log(errors.length ? `FAILED - ${errors.length} error(s)` : `OK - no errors${warnings.length ? `, ${warnings.length} warning(s)` : ""}`);
process.exit(errors.length ? 1 : 0);
