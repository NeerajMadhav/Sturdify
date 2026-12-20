#!/usr/bin/env node
// Installs Sturdify for Cursor, Codex, and (when detected or requested) Claude Code: into one project, or once per machine (--global).
// Usage: node bin/install.mjs --target <project> | --global  [--tools cursor,claude,codex] [--skip-external]

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONTEXT_TEMPLATES = join(KIT, "skills", "kickoff", "templates", "project_context");
// Only the project knows whether it has screens, a server, stored data, or model training: kickoff/adopt create these after reading it.
const PROJECT_SHAPED = new Set(["ui.md", "backend.md", "data.md", "ml.md"]);
const GUARD_ENTRY = { matcher: "[Gg][Ii][Tt]", timeout: 10, failClosed: true };
const MARK_START = "<!-- sturdify:start (managed by the Sturdify installer; edit outside these markers) -->";
const MARK_END = "<!-- sturdify:end -->";
// Pre-rename installs used "delivery-kit" markers; match both so upgrades replace the old block.
const START_RE = /<!-- (?:sturdify|delivery-kit):start[^>]*-->/;
const END_RE = /<!-- (?:sturdify|delivery-kit):end -->/;
const CLAUDE_MODELS = new Set(["inherit", "sonnet", "opus", "haiku", "fable"]);
const MODEL_MAP_CLAUDE = { "composer-2.5": "haiku" };

/** Parses --key value / --key=value / -Key value / --flag arguments (case-insensitive keys; -SkipExternal = --skip-external). */
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const [raw, inline] = argv[i].split(/=(.*)/s);
    const key = raw.replace(/^-+/, "").toLowerCase().replace(/^skipexternal$/, "skip-external");
    const next = argv[i + 1];
    if (inline !== undefined) out[key] = inline;
    else if (next !== undefined && !next.startsWith("-")) { out[key] = next; i++; } else { out[key] = true; }
  }
  return out;
}

/** Runs a command through the shell (needed for npx.cmd on Windows) and returns status, stdout, and combined output. Args come from the kit manifest or kit paths, never user input. */
function run(cmd, args, cwd) {
  const r = spawnSync([cmd, ...args].join(" "), { cwd, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, stdout: r.stdout ?? "", out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

/** Scans one skill folder with the manifest's optional scanner (SkillSpector); returns verdict (its recommendation, CAUTION when incomplete, or ERROR), the highest finding severity, and a short detail. */
function scanSkill(scanner, dir) {
  const res = run(scanner.tool, [...scanner.args, `"${dir}"`]);
  try {
    const report = JSON.parse(res.stdout);
    const complete = report.execution_successful === true && report.analysis_completeness?.is_complete === true;
    const { score, recommendation, max_issue_severity: maxSeverity } = report.risk_assessment ?? {};
    const top = [...new Map((report.issues ?? []).map((i) => [i.id, `${i.id} ${i.severity} ${i.location?.file}:${i.location?.start_line}`])).values()].slice(0, 3);
    return { verdict: complete ? recommendation : "CAUTION", maxSeverity, detail: `score ${score}${complete ? "" : ", scan incomplete"}${top.length ? `; ${top.join(", ")}` : ""}` };
  } catch {
    return { verdict: "ERROR", maxSeverity: null, detail: res.out.trim().split("\n").pop()?.slice(0, 200) || "no output" };
  }
}

function copyDir(src, dst) {
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true, force: true });
}

/** Rewrites a Cursor subagent file into Claude Code frontmatter (model aliases, readonly -> tool allowlist). */
function toClaudeAgent(text) {
  return text
    .replace(/^model:\s*(.+)$/m, (_, m) => {
      const model = m.trim();
      const mapped = MODEL_MAP_CLAUDE[model] ?? (CLAUDE_MODELS.has(model) || model.startsWith("claude-") ? model : "inherit");
      return `model: ${mapped}`;
    })
    .replace(/^readonly:\s*true\s*$/m, "tools: Read, Grep, Glob, Bash")
    .replace(/^(readonly:\s*false|is_background:.*)\r?\n/gm, "");
}

/** Inserts or replaces the kit's managed block in a markdown file without touching the rest. */
function upsertBlock(file, block) {
  const managed = `${MARK_START}\n${block.trim()}\n${MARK_END}`;
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  mkdirSync(dirname(file), { recursive: true });
  const s = START_RE.exec(current);
  const e = END_RE.exec(current);
  const next = s && e && e.index > s.index
    ? current.slice(0, s.index) + managed + current.slice(e.index + e[0].length)
    : (current.trim() ? `${current.trimEnd()}\n\n` : "") + `${managed}\n`;
  writeFileSync(file, next);
  return current ? "updated" : "created";
}

/** Appends template "## " sections missing from an existing project_context file; never edits or reorders existing text. Returns the added headings. */
function addMissingSections(src, dst) {
  const current = readFileSync(dst, "utf8");
  const heading = (s) => s.match(/^## (.+)$/m)[1].trim();
  const have = new Set([...current.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim().toLowerCase()));
  const missing = readFileSync(src, "utf8").split(/^(?=## )/m).slice(1).filter((s) => !have.has(heading(s).toLowerCase()));
  if (!missing.length) return [];
  writeFileSync(dst, `${current.trimEnd()}\n\n${missing.map((s) => s.trimEnd()).join("\n\n")}\n`);
  return missing.map(heading);
}

/** Collects stack signals (npm deps, Python packages, Prisma provider, Supabase folder) for conditional skills. */
function detectSignals(target) {
  const signals = new Set();
  const pkg = join(target, "package.json");
  if (existsSync(pkg)) {
    try {
      const json = JSON.parse(readFileSync(pkg, "utf8"));
      for (const k of Object.keys({ ...json.dependencies, ...json.devDependencies })) signals.add(k.toLowerCase());
    } catch (e) {
      console.warn(`! package.json is not valid JSON (${e.message}) - stack-specific skills skipped; fix it and re-run, or let skill-scout add them later.`);
    }
  }
  for (const f of ["requirements.txt", "pyproject.toml"]) {
    const p = join(target, f);
    if (!existsSync(p)) continue;
    for (const m of readFileSync(p, "utf8").matchAll(/^\s*"?([A-Za-z0-9_.-]+)/gm)) signals.add(m[1].toLowerCase());
  }
  const prisma = join(target, "prisma", "schema.prisma");
  if (existsSync(prisma)) {
    const m = readFileSync(prisma, "utf8").match(/provider\s*=\s*"(\w+)"/g)?.find((l) => !l.includes("prisma-client"));
    const provider = m?.match(/"(\w+)"/)?.[1];
    if (provider) signals.add(`prisma:${provider}`);
  }
  if (existsSync(join(target, "supabase"))) signals.add("supabase/");
  return signals;
}

/** True when this project has screens: a UI context file, a UI framework dependency, or a UI source file. */
function hasScreens(target, signals) {
  if (existsSync(join(target, "project_context", "ui.md"))) return true;
  const uiDeps = ["react", "next", "vue", "svelte", "nuxt", "astro", "angular", "@angular/core", "solid-js", "preact"];
  if (signals && uiDeps.some((dep) => [...signals].some((t) => matches(t, dep)))) return true;
  const uiExt = new Set([".tsx", ".jsx", ".vue", ".svelte", ".html"]);
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git" || e.name === "dist") continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (walk(p)) return true; }
      else if (uiExt.has(e.name.slice(e.name.lastIndexOf(".")))) return true;
    }
    return false;
  };
  return walk(target);
}

/** True if a detected token matches a manifest signal (exact, or a versioned/variant name like psycopg2-binary). */
function matches(token, signal) {
  if (token === signal) return true;
  if (!token.startsWith(signal)) return false;
  return /^[-\d]/.test(token.slice(signal.length));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const global = args.global === true;
  if (global === (typeof args.target === "string")) {
    console.error("Usage: node bin/install.mjs --target <project folder> | --global  [--tools cursor,claude,codex] [--skip-external]");
    process.exit(1);
  }
  const target = global ? homedir() : resolve(args.target);
  if (!global && (!existsSync(target) || !statSync(target).isDirectory())) throw new Error(`Target folder does not exist: ${target}`);
  if (target === KIT) throw new Error("Target is the kit itself. Pass a project folder.");

  const [major] = process.versions.node.split(".").map(Number);
  if (major < 18) throw new Error(`Node.js 18+ required, found ${process.versions.node}`);
  if (!run("git", ["--version"]).ok) console.warn("! git not found - install it; the kit's git-workflow and review steps need it.");

  const claudeDetected = existsSync(join(target, ".claude")) || existsSync(join(target, "CLAUDE.md")) || run("claude", ["--version"]).ok;
  const tools = new Set(typeof args.tools === "string" ? args.tools.split(/[,\s]+/).filter(Boolean).map((t) => t.toLowerCase()) : ["cursor", "codex", ...(claudeDetected ? ["claude"] : [])]);
  const unknown = [...tools].filter((t) => !["cursor", "claude", "codex"].includes(t));
  if (unknown.length || !tools.size) throw new Error(`Unknown --tools value: ${unknown.join(", ") || "(empty)"}. Use any of: cursor, claude, codex.`);
  const claude = tools.has("claude");
  console.log(`Installing ${global ? `for this user (${target})` : "into the project"} for: ${[...tools].join(", ")}`);

  if (!global && existsSync(join(target, ".cursor", "skills", "GLOBAL.md"))) {
    console.warn("! Found an older kit install in .cursor/skills. Skills now live in .agents/skills; delete the kit folders in .cursor/skills to avoid duplicate skills.");
  }

  const skillDirs = [join(target, ".agents", "skills"), ...(claude ? [join(target, ".claude", "skills")] : [])];
  for (const dst of skillDirs) {
    copyDir(join(KIT, "skills"), dst);
    console.log(`  skills -> ${dst}`);
  }

  const agentFiles = readdirSync(join(KIT, "agents")).filter((f) => f.endsWith(".md"));
  if (tools.has("cursor")) {
    copyDir(join(KIT, "agents"), join(target, ".cursor", "agents"));
    console.log(`  agents -> ${join(target, ".cursor", "agents")}`);
    installCursorHooks(target, global);
  }
  if (claude) {
    const dst = join(target, ".claude", "agents");
    mkdirSync(dst, { recursive: true });
    for (const f of agentFiles) writeFileSync(join(dst, f), toClaudeAgent(readFileSync(join(KIT, "agents", f), "utf8")));
    console.log(`  agents -> ${dst} (Claude Code format)`);
  }

  const block = readFileSync(join(KIT, "templates", "AGENTS.block.md"), "utf8");
  if (global) {
    installGlobalRules(target, tools, block);
  } else {
    installProjectContext(target);
    console.log(`  AGENTS.md ${upsertBlock(join(target, "AGENTS.md"), block)}`);
    if (claude) console.log(`  CLAUDE.md ${upsertBlock(join(target, "CLAUDE.md"), "@AGENTS.md")}`);
  }

  if (args["skip-external"]) {
    console.log("Skipped external skills (--skip-external). The skill-scout skill installs them later.");
  } else {
    installExternal(target, claude, skillDirs, global);
  }

  console.log(global
    ? "\nDone. Open any project and say: 'Kick off a new project' or 'Adopt this project into the kit' - that creates its project_context/ from the bundled templates."
    : "\nDone. Open the project in your agent and say: 'Kick off a new project' or 'Adopt this project into the kit'.");
}

/** Creates the core project_context/ files from the bundled templates; existing files keep their text and only gain missing sections. */
function installProjectContext(target) {
  const ctxDst = join(target, "project_context");
  mkdirSync(join(ctxDst, "learnings-archive"), { recursive: true });
  for (const f of readdirSync(CONTEXT_TEMPLATES)) {
    const src = join(CONTEXT_TEMPLATES, f);
    if (!statSync(src).isFile()) continue;
    const dst = join(ctxDst, f);
    if (existsSync(dst)) {
      const added = f.endsWith(".md") ? addMissingSections(src, dst) : [];
      console.log(added.length ? `  updated: project_context/${f} (added empty sections at the end: ${added.join(", ")}; if you had renamed one, delete the duplicate)` : `  kept existing: project_context/${f}`);
      continue;
    }
    if (PROJECT_SHAPED.has(f)) continue;
    cpSync(src, dst);
    console.log(`  created: project_context/${f}`);
  }
  console.log(`  ${[...PROJECT_SHAPED].join(", ")}: created by kickoff or adopt only if the project has that part`);
}

/** Writes the always-on rules where each tool reads user-level instructions: ~/.claude/CLAUDE.md, ~/.codex/AGENTS.md, ~/.cursor/rules/sturdify.mdc. */
function installGlobalRules(home, tools, block) {
  if (tools.has("claude")) console.log(`  ~/.claude/CLAUDE.md ${upsertBlock(join(home, ".claude", "CLAUDE.md"), block)}`);
  if (tools.has("codex")) console.log(`  ~/.codex/AGENTS.md ${upsertBlock(join(home, ".codex", "AGENTS.md"), block)}`);
  if (tools.has("cursor")) {
    const rule = join(home, ".cursor", "rules", "sturdify.mdc");
    mkdirSync(dirname(rule), { recursive: true });
    writeFileSync(rule, `---\ndescription: Sturdify always-on rules\nalwaysApply: true\n---\n\n${block.trim()}\n`);
    console.log(`  rules -> ${rule} (if Cursor does not show it under Customize -> Rules, paste templates/AGENTS.block.md into a User Rule)`);
  }
}

/** Copies the kit-owned git-guard hook script. Project: adds hooks.json only when absent (it is team-shared). Global: adds the guard entry to ~/.cursor/hooks.json, keeping existing hooks and a .bak copy. */
function installCursorHooks(target, global) {
  copyDir(join(KIT, "templates", "cursor", "hooks"), join(target, ".cursor", "hooks"));
  const dst = join(target, ".cursor", "hooks.json");
  const done = `  hooks -> ${dst} (git guard: asks before commit, push, history rewrites, and git config writes)`;
  if (existsSync(dst) && readFileSync(dst, "utf8").includes("git-guard.mjs")) return;
  if (!global) {
    if (existsSync(dst)) {
      console.warn(`! ${dst} already exists - not changed. To enable the git guard, add to hooks.beforeShellExecution: ${JSON.stringify({ command: "node .cursor/hooks/git-guard.mjs", ...GUARD_ENTRY })}`);
      return;
    }
    cpSync(join(KIT, "templates", "cursor", "hooks.json"), dst);
    console.log(done);
    return;
  }
  const entry = { command: `node "${join(target, ".cursor", "hooks", "git-guard.mjs").replace(/\\/g, "/")}"`, ...GUARD_ENTRY };
  let config = { version: 1, hooks: {} };
  if (existsSync(dst)) {
    const text = readFileSync(dst, "utf8");
    try {
      config = JSON.parse(text);
    } catch (e) {
      console.warn(`! ${dst} is not valid JSON (${e.message}) - not changed. To enable the git guard, add to hooks.beforeShellExecution: ${JSON.stringify(entry)}`);
      return;
    }
    writeFileSync(`${dst}.bak`, text);
  }
  config.hooks ??= {};
  config.hooks.beforeShellExecution = [...(config.hooks.beforeShellExecution ?? []), entry];
  writeFileSync(dst, `${JSON.stringify(config, null, 2)}\n`);
  console.log(done);
}

/** Installs manifest core + stack-matched skills (every stack skill with --global, since one install serves all projects) via the skills CLI, enforcing the audit policy and the optional scanner gate; falls back to bundled copies. */
function installExternal(target, claude, skillDirs, global) {
  const manifest = JSON.parse(readFileSync(join(KIT, "skills", "skill-scout", "manifest.json"), "utf8"));
  const scope = global ? ["-g"] : [];
  const signals = global ? null : detectSignals(target);
  const uiSkills = new Set(["frontend-ui-engineering", "frontend-design", "web-design-guidelines"]);
  const screens = global || hasScreens(target, signals);
  const wanted = [
    ...manifest.core.filter((c) => screens || !uiSkills.has(c.skill)),
    ...manifest.conditional.filter((c) => !signals || c.signals.some((s) => [...signals].some((t) => matches(t, s.toLowerCase())))),
  ];
  if (!screens) console.log("  UI skills skipped: this project has no screens");
  const agents = [...manifest.policy.agent_flags.default, ...(claude ? manifest.policy.agent_flags.claude : [])];
  const blocked = manifest.policy.block_audit_levels.join("|");
  const npxOk = run("npx", ["--version"]).ok;
  if (!npxOk) console.warn("! npx not found - using bundled copies of external skills.");
  const scanner = manifest.policy.scanner;
  const scanOk = run(scanner.tool, ["--version"]).ok;
  console.log(scanOk ? `  security scan: ${scanner.tool} (static, --no-llm)` : `  security scan: ${scanner.tool} not available (not installed or blocked) - skipped (optional second gate; ${scanner.requires})`);

  // Upstream changes reach users only after a maintainer reviews the diff and moves the commit in the kit's skills-lock.json.
  const pins = new Map(Object.values(JSON.parse(readFileSync(join(KIT, "skills-lock.json"), "utf8")).skills).map((s) => [s.source, s.commit]));
  const presentDirs = [...skillDirs];
  if (!global) presentDirs.push(join(homedir(), ".agents", "skills"), join(homedir(), ".claude", "skills"));
  const bySource = wanted.reduce((m, w) => m.set(w.source, [...(m.get(w.source) ?? []), w]), new Map());
  for (const [source, entries] of bySource) {
    const names = [];
    for (const entry of entries) {
      if (presentDirs.some((dir) => existsSync(join(dir, entry.skill, "SKILL.md")))) console.log(`  external skill: ${entry.skill} already installed, skipped`);
      else names.push(entry.skill);
    }
    if (!names.length) continue;
    const pin = pins.get(source);
    if (!pin) console.warn(`! external skills from ${source}: no commit in skills-lock.json - installing latest unreviewed`);
    const res = npxOk
      ? run("npx", ["-y", "skills", "add", pin ? `${source}@${pin}` : source, "--skill", ...names, "-a", ...agents, ...scope, ...manifest.policy.install_flags], target)
      : { ok: false, out: "" };
    for (const name of names) {
      if (res.ok && new RegExp(`${name}\\s*·[^·\\n]*·\\s*(WARN|FAIL)\\s*·\\s*(${blocked})\\b`).test(res.out)) {
        run("npx", ["-y", "skills", "remove", name, ...scope, "-y"], target);
        console.warn(`! external skill: ${name} - removed, security audit flagged ${blocked}`);
        continue;
      }
      const downloaded = res.ok && existsSync(join(target, ".agents", "skills", name));
      const bundled = join(KIT, ".agents", "skills", name);
      if (!downloaded && !existsSync(bundled)) { console.warn(`! external skill: ${name} - download failed and no bundled copy; skill-scout will retry`); continue; }
      const scan = scanOk ? scanSkill(scanner, downloaded ? join(target, ".agents", "skills", name) : bundled) : null;
      if (scan && scanner.block_severity.includes(scan.maxSeverity)) {
        if (downloaded) run("npx", ["-y", "skills", "remove", name, ...scope, "-y"], target);
        console.warn(`! external skill: ${name} - ${downloaded ? "removed" : "not installed"}, ${scanner.tool} found ${scan.maxSeverity} (${scan.detail})`);
        continue;
      }
      if (scan && scan.verdict !== "SAFE") console.warn(`! external skill: ${name} - ${scanner.tool} ${scan.verdict} (${scan.detail}); review it before use, or remove with 'npx skills remove ${name}'`);
      if (downloaded) { console.log(`  external skill: ${name} (${pin ? `pinned ${pin.slice(0, 7)}` : "latest"}${scan?.verdict === "SAFE" ? `, ${scanner.tool} SAFE` : ""})`); continue; }
      for (const dst of skillDirs) copyDir(bundled, join(dst, name));
      console.warn(`! external skill: ${name} - download failed, installed bundled copy (run 'npx skills add ${source} --skill ${name}' later to track updates)`);
    }
  }
}

try {
  main();
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exit(1);
}
