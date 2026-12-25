// Adds, updates, and removes the git guard entry in a client's hook config (Cursor and Antigravity hooks.json, Claude Code settings.json).
// Other hooks and settings in those files are never changed. A project's existing file is shared with the team, so the
// installer prints the entry to add instead of editing it; a user's own home file is merged, with a .bak copy.

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { readText, writeText } from "./text.mjs";

const SCRIPT = "git-guard.mjs";
const isGuard = (entry) => JSON.stringify(entry).includes(SCRIPT);

/** Hook lists kept as config.hooks[event] (Cursor, Claude Code). */
const eventList = (event) => ({
  where: `hooks.${event}`,
  has: (config) => (config.hooks?.[event] ?? []).some(isGuard),
  put(config, entry) {
    const list = config.hooks?.[event] ?? [];
    const at = list.findIndex(isGuard);
    config.hooks = { ...config.hooks, [event]: at < 0 ? [...list, entry] : list.with(at, entry) };
  },
  drop(config) {
    const rest = config.hooks[event].filter((e) => !isGuard(e));
    if (rest.length) config.hooks[event] = rest; else delete config.hooks[event];
  },
});

const NAMED = "sturdify-git-guard";
const FORMATS = {
  cursor: {
    config: "hooks.json", empty: { version: 1, hooks: {} }, ...eventList("beforeShellExecution"),
    projectScript: (dir) => `${dir}/hooks/${SCRIPT}`,
    entry: (script) => ({ command: `node ${script}`, matcher: "\\b[Gg][Ii][Tt]\\b|\\b[Gg][Hh]\\b|GIT_", timeout: 10, failClosed: true }),
  },
  claude: {
    config: "settings.json", empty: { hooks: {} }, ...eventList("PreToolUse"),
    projectScript: (dir) => `"\${CLAUDE_PROJECT_DIR}/${dir}/hooks/${SCRIPT}"`,
    entry: (script) => ({ matcher: "Bash|PowerShell", hooks: [{ type: "command", command: `node ${script}`, timeout: 10 }] }),
  },
  // Antigravity keeps each hook under its own name at the top level.
  antigravity: {
    config: "hooks.json", empty: {}, where: "the top level",
    has: (config) => NAMED in config,
    put: (config, entry) => { Object.assign(config, entry); },
    drop: (config) => { delete config[NAMED]; },
    projectScript: (dir) => `${dir}/hooks/${SCRIPT}`,
    entry: (script) => ({ [NAMED]: { PreToolUse: [{ matcher: "run_command", hooks: [{ type: "command", command: `node ${script} --antigravity`, timeout: 10 }] }] } }),
  },
};
export const HOOK_FORMATS = Object.keys(FORMATS);

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

function readConfig(file, fallback) {
  if (!existsSync(file)) return { config: structuredClone(fallback), text: null };
  const { text, ...stored } = readText(file);
  try { return { config: JSON.parse(text), text, stored }; } catch (e) { return { error: e.message, text }; }
}

/** `dir` is the client's config folder on disk; `projectDir` the same folder relative to a project. */
export function installGuard(format, { kit, dir, projectDir, global, ledger }) {
  const f = FORMATS[format];
  const script = join(dir, "hooks", SCRIPT);
  if (![script, join(dir, f.config)].every((p) => ledger.isInside(p))) { console.warn(`! ${dir} is a link to a folder outside this project - no git guard installed there.`); return; }
  ledger.write(script, readFileSync(join(kit, "templates", "hooks", SCRIPT)));
  const file = join(dir, f.config);
  const entry = f.entry(global ? `"${script.replace(/\\/g, "/")}"` : f.projectScript(projectDir));
  const { config, text, stored, error } = readConfig(file, f.empty);
  const manual = `To enable the git guard, add to ${f.where}: ${JSON.stringify(entry)}`;
  if (error) { console.warn(`! ${file} is not valid JSON (${error}) - not changed. ${manual}`); return; }
  if (!f.has(config) && text !== null && !global) { console.warn(`! ${file} already exists - not changed. ${manual}`); return; }
  const before = JSON.stringify(config);
  f.put(config, entry);
  if (text !== null && JSON.stringify(config) === before) return;
  if (text !== null && global) copyFileSync(file, `${file}.bak`);
  mkdirSync(dirname(file), { recursive: true });
  writeText(file, json(config), stored);
  console.log(`  hooks -> ${file} (git guard: asks before commit, push, publishing, and commands that discard work)`);
}

/** Removes only the guard entry; deletes the file when nothing else is left in it. */
export function removeGuard(format, dir, ledger) {
  const f = FORMATS[format];
  const file = join(dir, f.config);
  if (!ledger.isInside(file)) return;
  const { config, text, stored, error } = readConfig(file, f.empty);
  if (text === null) return;
  if (error) { console.warn(`! ${file} is not valid JSON (${error}) - remove the ${SCRIPT} entry by hand`); return; }
  if (!f.has(config)) return;
  f.drop(config);
  if (JSON.stringify(config) === JSON.stringify(f.empty)) rmSync(file); else writeText(file, json(config), stored);
  console.log(`  removed the git guard from ${file}`);
}
