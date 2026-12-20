#!/usr/bin/env node
// Validates the kit: skill frontmatter (Agent Skills spec), GLOBAL trigger-table coverage and size budget, routing references,
// markdown links and anchors, subagent frontmatter, skill-scout manifest, maturity.yml structure, the Cursor git-guard hook,
// the installer's project_context upgrade (keeps existing text, appends missing sections), and a global install into a fake home.
// Usage: node bin/validate.mjs   (exit 1 on errors)

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decide } from "../templates/cursor/hooks/git-guard.mjs";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS = join(KIT, "skills");
const MANUAL_ONLY = new Set(["incident-response", "deployment"]);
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
  if (d.length > 1024) errors.push(`skills/${name}/SKILL.md: description ${d.length} chars > 1024 (Agent Skills spec)`);
  if (!/Triggers on/.test(d)) warnings.push(`skills/${name}/SKILL.md: description has no 'Triggers on:' phrases`);
  if (!/Do NOT use for/.test(d)) warnings.push(`skills/${name}/SKILL.md: description has no 'Do NOT use for:' boundary`);
  for (const [needle, msg] of [["GLOBAL.md", "must link GLOBAL.md"], ["Active skill:", "routing gate must inline the 'Active skill:' step"], ["Routing Gate", "missing Routing Gate section"], ["Cross-Skill Routing", "missing Cross-Skill Routing section"]]) {
    if (!fm.body.includes(needle)) errors.push(`skills/${name}/SKILL.md: ${msg}`);
  }
  if ("argument-hint" in fm.fields) errors.push(`skills/${name}/SKILL.md: remove 'argument-hint' (not supported everywhere)`);
  const manual = fm.fields["disable-model-invocation"] === "true";
  if (MANUAL_ONLY.has(name) !== manual) errors.push(`skills/${name}/SKILL.md: disable-model-invocation must be ${MANUAL_ONLY.has(name)}`);
}

// GLOBAL.md: the trigger table's "Choose" column routes to every skill, and only to real skills
const global = read(join(SKILLS, "GLOBAL.md"));
const triggerMatch = global.match(/### Trigger Disambiguation\n([\s\S]*?)\n\n/);
if (!triggerMatch) errors.push("GLOBAL.md: 'Trigger Disambiguation' table not found");
else {
  const chosen = new Set();
  for (const row of triggerMatch[1].split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| User") && !l.startsWith("|--"))) {
    for (const m of row.split("|")[2].matchAll(/`\/?([a-z0-9-]+)`/g)) chosen.add(m[1]);
  }
  for (const s of skillNames) if (!chosen.has(s)) errors.push(`GLOBAL.md: trigger table never routes to '${s}'`);
  for (const c of chosen) if (!skillNames.includes(c)) errors.push(`GLOBAL.md: trigger table routes to '${c}' but no such skill folder`);
}
const GLOBAL_MAX_KB = 20;
const globalKb = Buffer.byteLength(global) / 1024;
if (globalKb > GLOBAL_MAX_KB) errors.push(`GLOBAL.md: ${globalKb.toFixed(1)} KB exceeds the ${GLOBAL_MAX_KB} KB budget (it is read by every skill)`);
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
const mdFiles = [...walk(SKILLS), ...walk(join(KIT, "agents")), ...walk(join(KIT, "templates")), join(KIT, "README.md"), join(KIT, "SOURCES.md")].filter(existsSync);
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
  if (!fm.fields.model) warnings.push(`agents/${f}: no model (defaults to inherit)`);
  if ("readonly" in fm.fields && !["true", "false"].includes(fm.fields.readonly)) errors.push(`agents/${f}: readonly must be true or false`);
  if (fm.body.trim().length < 100) errors.push(`agents/${f}: prompt body is too short to be useful`);
}

// skill-scout manifest
try {
  const manifest = JSON.parse(read(join(SKILLS, "skill-scout", "manifest.json")));
  for (const key of ["policy", "core", "conditional"]) if (!manifest[key]) errors.push(`manifest.json: missing '${key}'`);
  const sc = manifest.policy?.scanner;
  if (!sc?.tool || !Array.isArray(sc.args) || !Array.isArray(sc.block_severity) || !sc.requires) errors.push("manifest.json: policy.scanner needs tool, args[], block_severity[], requires");
  else if (!sc.args.includes("--no-llm")) errors.push("manifest.json: policy.scanner.args must include --no-llm (keeps skill contents local)");
  for (const e of [...manifest.core, ...manifest.conditional]) {
    if (!e.source || !e.skill || !e.why) errors.push(`manifest.json: entry ${JSON.stringify(e)} needs source, skill, why`);
    if (e.bundle === false && bundled.includes(e.skill)) errors.push(`manifest skill '${e.skill}' is marked bundle:false but .agents/skills/${e.skill} exists (license)`);
    else if (e.bundle !== false && !bundled.includes(e.skill)) warnings.push(`manifest skill '${e.skill}' has no bundled copy in .agents/skills (offline install skips it)`);
  }
} catch (e) {
  errors.push(`skills/skill-scout/manifest.json: invalid JSON (${e.message})`);
}

// maturity.yml template
const tplDir = join(SKILLS, "kickoff", "templates", "project_context");
const maturity = read(join(tplDir, "maturity.yml"));
if (/\t/.test(maturity)) errors.push("maturity.yml: contains tabs (YAML requires spaces)");
const ids = [...maturity.matchAll(/^\s+- id: (\S+)\n\s+check: (.+)\n\s+status: (\S+)\n\s+evidence: (.*)$/gm)];
const allIds = [...maturity.matchAll(/- id: (\S+)/g)].map((m) => m[1]);
if (ids.length !== allIds.length) errors.push(`maturity.yml: ${allIds.length - ids.length} check(s) not in 'id / check / status / evidence' order`);
const dupes = allIds.filter((id, i) => allIds.indexOf(id) !== i);
if (dupes.length) errors.push(`maturity.yml: duplicate ids ${[...new Set(dupes)].join(", ")}`);
for (const [, id, check, status] of ids) {
  if (!["pass", "fail", "unknown", "n/a"].includes(status)) errors.push(`maturity.yml: ${id} has invalid status '${status}'`);
  if (/:\s/.test(check) && !/^["']/.test(check)) errors.push(`maturity.yml: ${id} check text contains ': ' - quote it or YAML breaks`);
}

// References like "`ops.md` → **Release log**" must name a real heading in that template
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

// Cursor hooks template: valid hooks.json whose scripts exist, and the git guard's decisions
try {
  const hooks = JSON.parse(read(join(KIT, "templates", "cursor", "hooks.json")));
  if (hooks.version !== 1) errors.push("templates/cursor/hooks.json: version must be 1");
  for (const h of Object.values(hooks.hooks ?? {}).flat()) {
    const script = h.command?.match(/\.cursor\/hooks\/(\S+)/)?.[1];
    if (script && !existsSync(join(KIT, "templates", "cursor", "hooks", script))) errors.push(`templates/cursor/hooks.json: script '${script}' missing from templates/cursor/hooks/`);
  }
} catch (e) {
  errors.push(`templates/cursor/hooks.json: invalid JSON (${e.message})`);
}
for (const [cmd, want] of [
  ["git status", "allow"],
  ["git config user.name", "allow"],
  ["npm test", "allow"],
  ['git commit -m "fix: handle -n flag; then push"', "ask"],
  ["npm test && git push origin main", "ask"],
  ["git -C sub commit -am wip", "ask"],
  ['git commit --author="Bot <bot@x.io>" -m x', "deny"],
  ["git -c user.email=bot@x.io commit -m x", "deny"],
  ["git config --global user.email bot@x.io", "deny"],
  ["git commit -nm x", "deny"],
  ["git push --no-verify", "deny"],
  ['git commit --trailer "Co-authored-by: Bot <bot@x.io>" -m x', "deny"],
  ["git log --oneline", "allow"],
  ["git config --get user.email", "allow"],
  ["git status & git push", "ask"],
  ['bash -c "git push origin main"', "ask"],
  ['"C:\\Program Files\\Git\\cmd\\git.exe" commit -m x', "ask"],
  ["git merge feature", "ask"],
  ["git config alias.ci commit", "ask"],
  ['git commit -m "docs: explain git push --no-verify"', "ask"],
  ["git -c core.hooksPath=/dev/null commit -m x", "deny"],
  ["git config core.hooksPath .nohooks", "deny"],
  ["GIT_AUTHOR_NAME=Bot git commit -m x", "deny"],
]) {
  const got = decide(cmd).permission;
  if (got !== want) errors.push(`git-guard: '${cmd}' -> ${got}, expected ${want}`);
}

// Installer upgrade: existing project_context text is kept and missing template sections are appended once
const tmp = mkdtempSync(join(tmpdir(), "sturdify-validate-"));
try {
  mkdirSync(join(tmp, "project_context"));
  const old = "# Product\n\n## Summary\nCLIENT TEXT\n";
  writeFileSync(join(tmp, "project_context", "product.md"), old);
  writeFileSync(join(tmp, "project_context", "ui.md"), "# UI\n");
  const install = () => spawnSync(process.execPath, [join(KIT, "bin", "install.mjs"), "--target", tmp, "--tools", "codex", "--skip-external"], { encoding: "utf8" });
  const first = install();
  const second = install();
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

// Global install into a fake home: skills carry the project_context templates, hooks.json is merged not replaced, rules blocks are written once
const home = mkdtempSync(join(tmpdir(), "sturdify-home-"));
try {
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const seen = spawnSync(process.execPath, ["-e", "process.stdout.write(require('os').homedir())"], { env, encoding: "utf8" }).stdout;
  if (resolve(seen) !== resolve(home)) throw new Error(`cannot redirect the home folder for the global install test (got ${seen})`);
  const other = { command: "node other.mjs" };
  mkdirSync(join(home, ".cursor"));
  writeFileSync(join(home, ".cursor", "hooks.json"), JSON.stringify({ version: 1, hooks: { beforeShellExecution: [other] } }));
  const install = () => spawnSync(process.execPath, [join(KIT, "bin", "install.mjs"), "--global", "--tools", "cursor,claude,codex", "--skip-external"], { env, encoding: "utf8" });
  const runs = [install(), install()];
  const bad = runs.find((r) => r.status !== 0);
  if (bad) errors.push(`global install: exit ${bad.status} (${bad.stderr.trim()})`);
  else {
    const at = (...p) => join(home, ...p);
    for (const p of [at(".agents", "skills", "GLOBAL.md"), at(".agents", "skills", "kickoff", "templates", "project_context", "product.md"), at(".claude", "skills", "kickoff", "templates", "project_context", "maturity.yml"), at(".cursor", "agents"), at(".claude", "agents"), at(".cursor", "hooks", "git-guard.mjs"), at(".cursor", "rules", "sturdify.mdc")]) {
      if (!existsSync(p)) errors.push(`global install: missing ${relative(home, p)}`);
    }
    const shell = JSON.parse(read(at(".cursor", "hooks.json"))).hooks.beforeShellExecution;
    if (shell[0]?.command !== other.command || shell.filter((h) => h.command.includes("git-guard.mjs")).length !== 1) errors.push("global install: ~/.cursor/hooks.json must keep existing hooks and add the git guard once");
    for (const f of [at(".claude", "CLAUDE.md"), at(".codex", "AGENTS.md")]) {
      if (read(f).split("sturdify:start").length !== 2) errors.push(`global install: ${relative(home, f)} must hold the rules block exactly once`);
    }
    if (existsSync(at("project_context")) || existsSync(at("AGENTS.md"))) errors.push("global install: must not create project files in the home folder");
  }
} finally {
  rmSync(home, { recursive: true, force: true });
}

console.log(`Kit validation: ${skillNames.length} skills, ${readdirSync(agentsDir).filter((f) => f.endsWith(".md")).length} agents, ${allIds.length} maturity checks, ${mdFiles.length} markdown files, ${sectionRefs} template-section references`);
for (const w of warnings) console.log(`  warn: ${w}`);
for (const e of errors) console.log(`  ERROR: ${e}`);
console.log(errors.length ? `FAILED - ${errors.length} error(s)` : `OK - no errors${warnings.length ? `, ${warnings.length} warning(s)` : ""}`);
process.exit(errors.length ? 1 : 0);
