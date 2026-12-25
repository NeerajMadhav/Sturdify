#!/usr/bin/env node
// Installs, updates, or uninstalls Sturdify for any coding agent: in one project, or once per machine (--global).
// Which clients exist, how each is detected, and where its skills, rules, subagents, and hooks go all come from
// skills/skill-scout/manifest.json -> shared + clients + other_clients; add a client there, not here.
// An agent that is not listed works too: its folder is found if it already holds skills; else --tools any, --skills-dir, --rules-file.
// Parts: lib/ledger.mjs (which files are ours), lib/detect.mjs (stack), lib/external.mjs (external skills),
// lib/agents.mjs (subagent formats), lib/hooks.mjs (git guard).

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_FORMATS } from "./lib/agents.mjs";
import { loadClients, skillFolders } from "./lib/clients.mjs";
import { onPath, readProject } from "./lib/detect.mjs";
import { installExternal } from "./lib/external.mjs";
import { installGuard, removeGuard } from "./lib/hooks.mjs";
import { Ledger, filesIn, hashOf } from "./lib/ledger.mjs";
import { readText, sameFile, writeText } from "./lib/text.mjs";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { version: VERSION, engines } = JSON.parse(readFileSync(join(KIT, "package.json"), "utf8"));
const MANIFEST = JSON.parse(readFileSync(join(KIT, "skills", "skill-scout", "manifest.json"), "utf8"));
const { clients: ALL_CLIENTS, find: findClient, isKnownFolder } = loadClients(MANIFEST);
const CONTEXT_TEMPLATES = join(KIT, "skills", "kickoff", "templates", "project_context");
// Only the project knows whether it has screens, a server, stored data, or model training: kickoff/adopt create these after reading it.
// Such a template says so in its first lines.
const PROJECT_SHAPED = new Set(readdirSync(CONTEXT_TEMPLATES).filter((f) => f.endsWith(".md") && /Only needed if/.test(readFileSync(join(CONTEXT_TEMPLATES, f), "utf8").split(/^## /m)[0])));
const MARK_START = "<!-- sturdify:start (managed by the Sturdify installer; edit outside these markers) -->";
const MARK_END = "<!-- sturdify:end -->";
// Pre-rename installs used "delivery-kit" markers; match both so upgrades replace the old block.
const START_RE = /<!-- (?:sturdify|delivery-kit):start[^>]*-->/;
const END_RE = /<!-- (?:sturdify|delivery-kit):end -->/;
const USAGE = `Sturdify ${VERSION}
Usage: node bin/install.mjs --target <project folder> | --global
  --tools a,b       agents to add, remembered for updates ('auto' or nothing chosen yet = detect; --list-tools shows all; 'any' for one not listed)
  --skills-dir p    also put the skills in this folder (inside the project, or the home folder with --global)
  --rules-file p    also add the rules to this file (same)
  --skip-external   do not install external skills
  --check           report what is installed and whether it is current; changes nothing
  --uninstall       remove what the installer wrote (project_context/ stays)
  --list-tools      list every agent the kit knows
  --version         print the version`;
const FLAGS = new Set(["target", "global", "tools", "skills-dir", "rules-file", "list-tools", "skip-external", "check", "uninstall", "version", "help"]);
// Home-scoped manifest paths may start with ${ENV:-default} (e.g. CODEX_HOME) so relocated config folders are honoured.
const ENV_PATH = /^\$\{(\w+):-([^}]*)\}/;

/** Parses --key value / --key=value / -Key value / --flag arguments (case-insensitive keys; -SkipExternal = --skip-external). */
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const [raw, inline] = argv[i].split(/=(.*)/s);
    const key = raw.replace(/^-+/, "").toLowerCase().replace(/^(skip|skills|rules|list)(external|dir|file|tools)$/, "$1-$2");
    if (!raw.startsWith("-") || !FLAGS.has(key)) throw new Error(`Unknown argument: ${argv[i]}\n${USAGE}`);
    const next = argv[i + 1];
    if (inline !== undefined) out[key] = inline;
    else if (["target", "tools", "skills-dir", "rules-file"].includes(key) && next !== undefined && !next.startsWith("-")) { out[key] = next; i++; } else out[key] = true;
  }
  return out;
}

/** Inserts or replaces the kit's managed block in a markdown file without touching the rest. */
function upsertBlock(file, block, ledger) {
  if (!ledger.isInside(file)) { console.warn(`! ${file} is a link to a file outside this project - not changed.`); return "skipped"; }
  const managed = `${MARK_START}\n${block.trim()}\n${MARK_END}`;
  const old = existsSync(file) ? readText(file) : null;
  const current = old?.text ?? "";
  mkdirSync(dirname(file), { recursive: true });
  const s = START_RE.exec(current);
  const e = END_RE.exec(current);
  const next = s && e && e.index > s.index
    ? current.slice(0, s.index) + managed + current.slice(e.index + e[0].length)
    : (current.trim() ? `${current.trimEnd()}\n\n` : "") + `${managed}\n`;
  writeText(file, next, old);
  return current ? "updated" : "created";
}

/** Removes the kit's managed block; deletes the file when nothing else was in it. */
function removeBlock(file, ledger) {
  if (!existsSync(file) || !ledger.isInside(file)) return;
  const old = readText(file);
  const current = old.text;
  const s = START_RE.exec(current);
  const e = END_RE.exec(current);
  if (!s || !e || e.index < s.index) return;
  const rest = [current.slice(0, s.index).trimEnd(), current.slice(e.index + e[0].length).trim()].filter(Boolean).join("\n\n");
  if (rest) writeText(file, `${rest}\n`, old); else rmSync(file);
  console.log(`  removed the rules block from ${file}`);
}

/** Appends template "## " sections missing from an existing project_context file; never edits or reorders existing text. Returns the added headings. */
function addMissingSections(src, dst) {
  const old = readText(dst);
  const current = old.text;
  const heading = (s) => s.match(/^## (.+)$/m)[1].trim();
  const have = new Set([...current.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim().toLowerCase()));
  const missing = readFileSync(src, "utf8").split(/^(?=## )/m).slice(1).filter((s) => !have.has(heading(s).toLowerCase()));
  if (!missing.length) return [];
  writeText(dst, `${current.trimEnd()}\n\n${missing.map((s) => s.trimEnd()).join("\n\n")}\n`, old);
  return missing.map(heading);
}

/** Resolves a manifest path: project paths join the project; home paths join the home folder unless their ${ENV:-default} prefix is set to an absolute folder. */
function clientPath(base, p, global) {
  const m = global ? ENV_PATH.exec(p) : null;
  if (!m) return join(base, p);
  const env = process.env[m[1]];
  return join(env && isAbsolute(env) ? env : join(base, m[2]), p.slice(m[0].length));
}

/** False, with a message, for a folder that is a link out of the project: the kit writes only inside it. */
function usable(dir, ledger) {
  if (ledger.isInside(dir)) return true;
  console.warn(`! ${dir} is a link to a folder outside this project - skipped.`);
  return false;
}

/** The same folders once each: linking .claude/skills to .agents/skills is common, and writing one folder as two would delete the skill being copied. */
function distinctFolders(dirs, ledger) {
  const seen = new Map();
  for (const dir of dirs) {
    if (!usable(dir, ledger)) continue;
    if (existsSync(dir) && !statSync(dir).isDirectory()) { console.warn(`! ${dir} is a file, not a folder (a git link that Windows checked out as text?) - skipped, so that agent gets no skills here.`); continue; }
    const real = existsSync(dir) ? realpathSync(dir) : dir;
    if (!seen.has(real)) seen.set(real, dir);
  }
  return [...seen.values()];
}

/** Splits a comma list of paths and checks that each stays inside the install folder. Returns them relative, with forward slashes. */
function insidePaths(target, value, option) {
  if (typeof value !== "string") return [];
  return value.split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
    const rel = relative(target, resolve(target, p));
    if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`${option} must be a path inside ${target}: ${p}`);
    return rel.replace(/\\/g, "/");
  });
}

/** Clients in use: a project marker (project install), a home-folder marker, or the client's CLI on PATH. Returns { tools, fallback }. */
function detectClients(target, global) {
  const home = homedir();
  const found = ALL_CLIENTS.filter(({ detect }) =>
    (!global && detect.project.some((p) => existsSync(join(target, p))))
    || detect.home.some((p) => existsSync(clientPath(home, p, true)))
    || detect.cli.some(onPath)).map((c) => c.id);
  return found.length ? { tools: new Set(found), fallback: false } : { tools: new Set(MANIFEST.shared.default_clients), fallback: true };
}

/** Writes one manifest rule: `block` = managed rules block, `import` = one-line @AGENTS.md import, `cursor-rule` = Cursor .mdc file. */
function writeRule(file, rule, block, ledger) {
  const format = rule.format ?? "block";
  switch (format) {
    case "block": {
      const managedChars = `${MARK_START}\n${block.trim()}\n${MARK_END}`.length;
      if (rule.max_chars && managedChars > rule.max_chars) {
        console.warn(`! ${file}: rules block is ${managedChars} chars, over this client's ${rule.max_chars} limit - not written`);
        return;
      }
      console.log(`  ${file} ${upsertBlock(file, block, ledger)}`);
      const size = readText(file).text.length;
      if (rule.max_chars && size > rule.max_chars) console.warn(`! ${file} is ${size} chars; the client reads only ${rule.max_chars}. Shorten your own text in it.`);
      return;
    }
    case "import": {
      const shared = join(ledger.root, MANIFEST.shared.rules);
      // CLAUDE.md is often a link to AGENTS.md: writing the import there would replace the rules with a line that points at itself.
      if (sameFile(file, shared)) { console.log(`  ${file} is linked to ${MANIFEST.shared.rules} - it already has the rules`); return; }
      // Git on Windows may check such a link out as a small text file; editing that would break the link for everyone else.
      if (existsSync(file) && readText(file).text.trim() === MANIFEST.shared.rules) { console.warn(`! ${file} is a git link to ${MANIFEST.shared.rules} that Windows checked out as text - not changed, so this agent does not see the rules here. Turn on Developer Mode, run 'git config core.symlinks true', and check the file out again.`); return; }
      console.log(`  ${file} ${upsertBlock(file, `@${MANIFEST.shared.rules}`, ledger)}`);
      return;
    }
    case "cursor-rule":
      ledger.write(file, `---\ndescription: Sturdify always-on rules\nalwaysApply: true\n---\n\n${block.trim()}\n`);
      console.log(`  rules -> ${file} (if Cursor does not show it under Customize -> Rules, paste templates/AGENTS.block.md into a User Rule)`);
      return;
    default:
      throw new Error(`manifest.json: unknown rule format '${format}' for ${file}`);
  }
}

/** Writes the kit's subagents in one client's format and returns the folder. */
function installAgents({ format, dir, global_dir: globalDir, models }, target, global, ledger) {
  const writer = AGENT_FORMATS[format];
  if (!writer) throw new Error(`manifest.json: unknown subagents format '${format}'`);
  const dst = clientPath(target, global ? globalDir ?? dir : dir, global);
  if (!usable(dst, ledger)) return dst;
  for (const f of readdirSync(join(KIT, "agents")).filter((f) => f.endsWith(".md"))) {
    ledger.write(join(dst, f.replace(/\.md$/, writer.ext)), writer.render(readFileSync(join(KIT, "agents", f), "utf8"), models));
  }
  console.log(`  agents -> ${dst}`);
  return dst;
}

/** Creates the core project_context/ files from the bundled templates; existing files keep their text and only gain missing sections. */
function installProjectContext(target, ledger) {
  const ctxDst = join(target, "project_context");
  if (!usable(ctxDst, ledger)) return;
  mkdirSync(join(ctxDst, "learnings-archive"), { recursive: true });
  for (const f of readdirSync(CONTEXT_TEMPLATES)) {
    const src = join(CONTEXT_TEMPLATES, f);
    if (!statSync(src).isFile()) continue;
    const dst = join(ctxDst, f);
    ledger.assertInside(dst);
    if (existsSync(dst)) {
      const added = f.endsWith(".md") ? addMissingSections(src, dst) : [];
      console.log(added.length ? `  updated: project_context/${f} (added empty sections at the end: ${added.join(", ")}; if you had renamed one, delete the duplicate)` : `  kept existing: project_context/${f}`);
      if (f === "maturity.yml") reportNewChecks(src, dst);
      continue;
    }
    if (PROJECT_SHAPED.has(f)) continue;
    cpSync(src, dst);
    console.log(`  created: project_context/${f}`);
  }
  console.log(`  ${[...PROJECT_SHAPED].join(", ")}: created by kickoff or adopt only if the project has that part`);
}

/** Readiness checks added to the kit since this project was set up. maturity-gate adds them, because their wording is fitted to the project. */
function reportNewChecks(src, dst) {
  const ids = (file) => [...readText(file).text.matchAll(/^\s*- id: (\S+)/gm)].map((m) => m[1]);
  const have = new Set(ids(dst));
  const added = ids(src).filter((id) => !have.has(id));
  if (added.length) console.log(`  new readiness checks not in this project yet: ${added.join(", ")} - say "is this production ready?" and maturity-gate adds and scores them`);
}

/** Read-only health report. Returns true when the install is complete and matches this kit. */
function check(target, global) {
  const ledger = new Ledger(target, { confined: !global });
  if (!ledger.exists) { console.log(`No Sturdify install record in ${target}.`); return false; }
  const paths = Object.keys(ledger.files).map((key) => ledger.pathOf(key));
  const missing = paths.filter((p) => !existsSync(p));
  const edited = paths.filter((p) => existsSync(p) && !ledger.untouched(p));
  const kitFiles = filesIn(join(KIT, "skills"));
  const old = kitFiles.filter((f) => ledger.files[ledger.key(join(target, MANIFEST.shared.skills, f))] !== hashOf(readFileSync(join(KIT, "skills", f))));
  const lock = JSON.parse(readFileSync(join(KIT, "skills-lock.json"), "utf8")).skills;
  const stalePins = Object.entries(ledger.external).filter(([name, { commit, foreign }]) => !foreign && lock[name] && lock[name].commit !== commit).map(([name]) => name);
  const show = (label, items) => { if (items.length) console.log(`  ${label}: ${items.length} (${items.slice(0, 5).join(", ")}${items.length > 5 ? ", …" : ""})`); };
  console.log(`Sturdify ${ledger.version} in ${target}; this kit is ${VERSION}. Agents: ${ledger.custom.tools?.join(", ") ?? "auto-detected on each update"}.`);
  show("missing files", missing);
  show("files you edited (backed up before an update)", edited);
  show("kit files that differ from this version", old);
  show("external skills with a newer reviewed version", stalePins);
  const current = !missing.length && !old.length && !stalePins.length && ledger.version === VERSION;
  console.log(current ? "Up to date." : "Re-run the installer to update.");
  return current;
}

function uninstall(target, global) {
  const ledger = new Ledger(target, { confined: !global });
  if (!ledger.exists) throw new Error(`No install record at ${ledger.path}. This install predates --uninstall: run the installer once to create the record, then uninstall.`);
  for (const { hooks } of ALL_CLIENTS) if (hooks) removeGuard(hooks.format, clientPath(target, global ? hooks.global_dir ?? hooks.dir : hooks.dir, global), ledger);
  if (!global) removeBlock(join(target, MANIFEST.shared.rules), ledger);
  for (const p of ledger.custom.rules_files) removeBlock(join(target, p), ledger);
  for (const c of ALL_CLIENTS) for (const rule of c.rules[global ? "global" : "project"]) if (rule.format !== "cursor-rule") removeBlock(clientPath(target, rule.path, global), ledger);
  const count = Object.keys(ledger.files).length;
  for (const key of Object.keys(ledger.files)) ledger.remove(key);
  rmSync(ledger.path);
  const recordDir = dirname(ledger.path);
  if (!readdirSync(recordDir).length) rmdirSync(recordDir);
  ledger.reportBackups();
  console.log(`Removed ${count} Sturdify file(s) from ${target}.${global ? "" : " Your project_context/ was kept."}${Object.keys(ledger.external).length ? " The skills CLI may still list external skills in its own lock file." : ""}`);
}

/** The record of an install that has not finished, so a failure half way still records what was written. */
let unfinished = null;

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.version) { console.log(VERSION); return; }
  if (args.help) { console.log(USAGE); return; }
  if (args["list-tools"]) { for (const c of ALL_CLIENTS) console.log(`${c.id.padEnd(18)}${c.name}`); return; }
  const global = args.global === true;
  if (global === (typeof args.target === "string")) throw new Error(`Pass either --target <project folder> or --global.\n${USAGE}`);
  const target = global ? homedir() : resolve(args.target);
  if (!global && (!existsSync(target) || !statSync(target).isDirectory())) throw new Error(`Target folder does not exist: ${target}`);
  if (target === KIT) throw new Error("Target is the kit itself. Pass a project folder.");
  const minNode = Number(engines.node.match(/\d+/)[0]);
  if (Number(process.versions.node.split(".")[0]) < minNode) throw new Error(`Node.js ${minNode}+ required, found ${process.versions.node}`);
  if (args.check) { if (!check(target, global)) process.exitCode = 1; return; }
  if (args.uninstall) { uninstall(target, global); return; }
  for (const key of ["tools", "skills-dir", "rules-file"]) if (args[key] === true) throw new Error(`--${key} needs a value.\n${USAGE}`);
  if (!onPath("git")) console.warn("! git not found - install it; the kit's git-workflow and review steps need it.");

  const extraSkillsDirs = insidePaths(target, args["skills-dir"], "--skills-dir");
  const extraRulesFiles = insidePaths(target, args["rules-file"], "--rules-file");
  const ledger = new Ledger(target, { confined: !global });
  unfinished = ledger;
  const custom = ledger.custom;
  const asked = typeof args.tools === "string" ? args.tools.split(/[,\s]+/).filter(Boolean).map((t) => findClient(t)?.id ?? t) : null;
  // Added to an earlier choice, not replacing it: a dropped agent would keep files that no update reaches.
  if (asked) custom.tools = asked.join() === "auto" ? null : [...new Set([...(custom.tools ?? []), ...asked])];
  const detected = detectClients(target, global);
  const { tools, fallback } = custom.tools ? { tools: new Set(custom.tools), fallback: false } : detected;
  const unknown = [...tools].filter((t) => !findClient(t));
  if (unknown.length || !tools.size) throw new Error(`Unknown --tools value: ${unknown.join(", ") || "(empty)"}. Run --list-tools to see the names. For an agent that is not listed use --tools any, plus --skills-dir <folder> and --rules-file <file> if it does not read .agents/skills and AGENTS.md.`);
  custom.skills_dirs = [...new Set([...custom.skills_dirs, ...extraSkillsDirs])];
  custom.rules_files = [...new Set([...custom.rules_files, ...extraRulesFiles])];
  console.log(`Installing Sturdify ${VERSION}${ledger.version && ledger.version !== VERSION ? ` (was ${ledger.version})` : ""} ${global ? `for this user (${target})` : "into the project"} for: ${[...tools].join(", ")}${fallback ? " (no known agent found - using the shared AGENTS.md and .agents/skills)" : ""}`);
  const others = asked || !custom.tools || detected.fallback ? [] : [...detected.tools].filter((t) => !tools.has(t));
  if (others.length) console.log(`  note: using the agents you chose earlier. Also found here: ${others.join(", ")} - add them with --tools, or use --tools auto`);
  // Read the project before writing anything, so the kit's own files are never taken for the product's.
  const project = global ? null : readProject(target, MANIFEST);

  const selected = [...tools].map(findClient);
  const scope = global ? "global" : "project";
  // Agents the manifest does not know are recognised by what they already have: a folder with skills in it.
  const present = skillFolders(target);
  const unlisted = custom.tools ? [] : present.filter(({ folder }) => !isKnownFolder(folder)).map(({ skills }) => skills);
  if (unlisted.length) console.log(`  found skill folder(s) of an agent the kit does not know by name: ${unlisted.join(", ")} - included`);
  ledger.assertInside(join(target, MANIFEST.shared.skills));
  mkdirSync(join(target, MANIFEST.shared.skills), { recursive: true });
  const skillDirs = distinctFolders([join(target, MANIFEST.shared.skills), ...selected.flatMap((c) => c.skill_dirs[scope].map((p) => clientPath(target, p, global))), ...[...custom.skills_dirs, ...unlisted].map((p) => join(target, p))], ledger);
  const inUse = new Set(skillDirs.map((d) => (existsSync(d) ? realpathSync(d) : d)));
  for (const { skills } of present) {
    const old = join(target, skills, "GLOBAL.md");
    if (existsSync(old) && !inUse.has(realpathSync(dirname(old))) && !ledger.files[ledger.key(old)]) console.warn(`! Found an older kit install in ${skills}. Delete the kit's folders there, or your agent may list each skill twice.`);
  }
  const unrecorded = !ledger.exists && skillDirs.some((d) => existsSync(join(d, "GLOBAL.md")));
  ledger.copyFolder(join(KIT, "skills"), ...skillDirs);
  for (const dst of skillDirs) console.log(`  skills -> ${dst}`);
  const agentDirs = selected.filter((c) => c.subagents).map((c) => installAgents(c.subagents, target, global, ledger));
  for (const c of selected) {
    if (c.hooks) installGuard(c.hooks.format, { kit: KIT, dir: clientPath(target, global ? c.hooks.global_dir ?? c.hooks.dir : c.hooks.dir, global), projectDir: c.hooks.dir, global, ledger });
    if (c.note) console.log(`  note: ${c.note}`);
  }

  const block = readFileSync(join(KIT, "templates", "AGENTS.block.md"), "utf8");
  if (!global) {
    installProjectContext(target, ledger);
    console.log(`  ${MANIFEST.shared.rules} ${upsertBlock(join(target, MANIFEST.shared.rules), block, ledger)}`);
  }
  // Global installs have no shared rules file: each client reads its own user-level file.
  for (const c of selected) for (const rule of c.rules[scope]) writeRule(clientPath(target, rule.path, global), rule, block, ledger);
  for (const p of custom.rules_files) writeRule(join(target, p), {}, block, ledger);
  const noRules = global && !custom.rules_files.length ? [...selected.filter((c) => !c.rules.global.length), ...unlisted.map((name) => ({ name }))] : [];
  if (noRules.length) console.warn(`! No user-level rules file is known for: ${noRules.map((c) => c.name).join(", ")}. The skills are installed; for the always-on rules, paste ${join(KIT, "templates", "AGENTS.block.md")} into that agent's own global rules, or re-run with --rules-file <file in your home folder>.`);

  // Files of external skills are updated by external.mjs, so a kit update must not treat them as leftovers.
  const externalPrefixes = skillDirs.flatMap((d) => Object.keys(ledger.external).map((name) => `${ledger.key(join(d, name))}/`));
  const stale = ledger.removeStale([...skillDirs, ...agentDirs], (key) => externalPrefixes.some((p) => key.startsWith(p)));
  if (stale.length) console.log(`  removed ${stale.length} file(s) from an earlier version that the kit no longer has`);

  if (args["skip-external"]) {
    console.log("Skipped external skills (--skip-external). The skill-scout skill installs them later.");
  } else {
    const agents = [...new Set([MANIFEST.shared.skills_cli, ...selected.map((c) => c.skills_cli).filter(Boolean)])];
    installExternal({ kit: KIT, manifest: MANIFEST, target, global, project, agents, skillDirs, ledger });
  }
  ledger.save(VERSION);
  unfinished = null;
  ledger.reportBackups(unrecorded);

  console.log(global
    ? "\nDone. Open any project and say: 'Kick off a new project' or 'Adopt this project into the kit' - that creates its project_context/ from the bundled templates."
    : "\nDone. Open the project in your agent and say: 'Kick off a new project' or 'Adopt this project into the kit'.");
}

try {
  main();
} catch (e) {
  console.error(`Error: ${e.message}`);
  if (unfinished?.written.size) {
    unfinished.save(unfinished.version);
    unfinished.reportBackups();
    console.error("The install stopped part way. Fix the problem and run it again: it continues where it stopped (or --uninstall removes what was written).");
  }
  process.exit(1);
}
