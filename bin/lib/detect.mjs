// Reads a project to learn its stack and whether it has screens, so only matching external skills are installed.
// Looks in every workspace of a monorepo, not only the root. What to read (stack_files) and what counts as a screen
// (screens) live in skills/skill-scout/manifest.json, so a new language is a row there, not code here.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { readText } from "./text.mjs";

const MAX_DEPTH = 6;

/**
 * Full path of a command on PATH, or undefined. Looks at the folders instead of running it: no spawn cost, no prompts, no side effects.
 * Always run commands by this path: given a bare name, Windows looks in the current folder first, so a project could supply its own npx.cmd.
 */
export function onPath(cmd) {
  const exts = process.platform === "win32" ? (process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean) : [""];
  for (const dir of (process.env.PATH ?? "").split(delimiter).filter(isAbsolute)) for (const ext of exts) {
    const file = join(dir, cmd + ext);
    if (existsSync(file)) return file;
  }
}

/** Project files as relative paths. Git knows what the project ignores; without it (or with submodules, which it does not list), walk the folders. */
function projectFiles(target, skip) {
  // Hidden folders hold tool config and installed skills (.agents, .claude, .git), never the product.
  const ignored = (name) => name.startsWith(".") || skip.has(name);
  const gitPath = onPath("git");
  if (gitPath && !existsSync(join(target, ".gitmodules"))) {
    // A project's own .git/config can name a program for git to run (core.fsmonitor); a downloaded project must not get that.
    const git = spawnSync(gitPath, ["-c", "core.fsmonitor=false", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: target, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const files = git.status === 0 ? git.stdout.split("\0").filter((f) => f && !f.split("/").slice(0, -1).some(ignored)) : [];
    if (files.length) return files;
  }
  const walk = (prefix, depth) => readdirSync(join(target, prefix), { withFileTypes: true }).flatMap((e) => {
    if (!e.isDirectory()) return [prefix + e.name];
    return ignored(e.name) || depth >= MAX_DEPTH ? [] : walk(`${prefix}${e.name}/`, depth + 1);
  });
  return walk("", 0);
}

/** Returns { signals, screens }. Signals are dependency names, plus every folder name with a trailing slash ("supabase/"). */
export function readProject(target, { screens: ui, stack_files: stack }) {
  const signals = new Set();
  const readers = stack.list.map((r) => ({ ...r, file: new RegExp(r.file, "i"), pattern: r.pattern && new RegExp(r.pattern, "gm") }));
  let screens = existsSync(join(target, "project_context", "ui.md"));
  for (const path of projectFiles(target, new Set(ui.skip_dirs))) {
    const parts = path.split("/");
    const name = parts.pop();
    for (const dir of parts) signals.add(`${dir.toLowerCase()}/`);
    screens ||= ui.extensions.some((ext) => name.endsWith(ext));
    const file = join(target, path);
    for (const reader of readers) if (reader.file.test(name) && existsSync(file)) addDependencies(file, reader, signals);
  }
  screens ||= ui.deps.some((dep) => [...signals].some((token) => matches(token, dep)));
  return { signals, screens };
}

function addDependencies(file, { format, keys, pattern, prefix = "" }, signals) {
  let text;
  try { ({ text } = readText(file)); } catch (e) { console.warn(`! ${e.message}`); return; }
  if (format === "pyproject") return addPyproject(text, signals);
  if (format === "json") {
    try {
      const json = JSON.parse(text);
      for (const key of keys) for (const name of Object.keys(json[key] ?? {})) signals.add(name.toLowerCase());
    } catch (e) {
      console.warn(`! ${file} is not valid JSON (${e.message}) - its dependencies were not read; fix it and re-run, or let skill-scout add skills later.`);
    }
    return;
  }
  for (const m of text.matchAll(pattern)) signals.add(prefix + m.slice(1).find(Boolean).toLowerCase());
}

/** Reads dependency names from PEP 621 / PEP 735 arrays (one line or many) and Poetry-style `name = "^1"` tables. */
function addPyproject(text, signals) {
  let table = "";
  let inArray = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*#.*$/, "");
    const header = /^\s*\[+([^\]]+)\]+\s*$/.exec(line);
    if (header && !inArray) { table = header[1].trim(); continue; }
    const inDepsTable = /(^|\.)(dependencies|dev-dependencies|optional-dependencies|dependency-groups)$/.test(table);
    const key = inArray ? null : /^\s*["']?([\w.-]+)["']?\s*=\s*(.*)$/.exec(line);
    const value = key ? key[2] : line;
    if (key) {
      const isDeps = value.startsWith("[") && (inDepsTable || /^(dependencies|dev-dependencies|requires)$/.test(key[1]));
      if (!isDeps) { if (inDepsTable) signals.add(key[1].toLowerCase()); continue; }
      inArray = true;
    }
    if (!inArray) continue;
    for (const m of value.matchAll(/["']([A-Za-z0-9][\w.-]*)[^"']*["']/g)) signals.add(m[1].toLowerCase());
    // The array ends at a bracket outside quotes; extras such as "psycopg[binary]" sit inside them.
    if (value.replace(/"[^"]*"|'[^']*'/g, "").includes("]")) inArray = false;
  }
}

/** True if a detected token matches a manifest signal: exact, or a versioned/variant name (psycopg2-binary, npgsql.x, pgx/v5). Folder names only match exactly. */
export function matches(token, signal) {
  if (token === signal) return true;
  return !token.endsWith("/") && token.startsWith(signal) && /^([-\d.]|\/v\d)/.test(token.slice(signal.length));
}
