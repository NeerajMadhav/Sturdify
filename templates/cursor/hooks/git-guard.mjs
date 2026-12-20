#!/usr/bin/env node
// Cursor beforeShellExecution hook installed by Sturdify: enforces GLOBAL.md rule 10 for git.
// Asks before commands that commit, push, rewrite history, or write git config; denies other identities,
// Co-authored-by / "Generated with" trailers, and skipped git hooks. Best-effort backstop, not a sandbox.
// Judges only git commands; everything else is allowed. Kit-owned: the installer overwrites it on update.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GLOBAL_OPTS_WITH_VALUE = new Set(["-C", "--git-dir", "--work-tree", "--namespace"]);
const COMMITS = new Set(["commit", "merge", "revert", "cherry-pick", "am", "pull", "rebase", "push"]);
const CONFIG_WRITE_FLAGS = /^(--unset|--unset-all|--replace-all|--add|--rename-section|--remove-section|--edit|-e)$/;
const CONFIG_READ_FLAGS = /^(--get|--get-all|--get-regexp|--get-urlmatch|--list|-l)$/;
const IDENTITY_ENV = /\bGIT_(AUTHOR|COMMITTER)_(NAME|EMAIL)\s*=/i;
const RANK = { allow: 0, ask: 1, deny: 2 };

/** Returns { permission, reason } for one shell command line. */
export function decide(command) {
  // A quoted path to git ("C:\Program Files\Git\cmd\git.exe") counts as git.
  const text = command.replace(/"[^"]*[\\/]git(\.exe)?"/gi, "git");
  // Quoted text (commit messages) is blanked so flags or separators inside it are ignored.
  const bare = text.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, "Q");
  let result = { permission: "allow", reason: "" };
  for (const segment of bare.split(/&&|\|\||[;|&\n]/)) {
    result = worst(result, checkSegment(segment.trim().split(/\s+/)));
  }
  const commits = result.reason.startsWith("git ");
  if (commits && IDENTITY_ENV.test(command)) return deny("GIT_AUTHOR_* / GIT_COMMITTER_* overrides the user's git identity");
  if (result.reason.startsWith("git commit") && /co-authored-by\s*:|generated with/i.test(command)) {
    return deny("an AI `Co-authored-by` / \"Generated with\" trailer was added; commit as the user only (if Cursor adds it, turn off its commit attribution setting)");
  }
  // Git wrapped in another shell (bash -c "git push") is judged too; quotes in a commit are its message.
  if (!result.reason.startsWith("git commit")) {
    for (const [, dq, sq] of text.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'/g)) {
      const inner = dq ?? sq;
      if (/(^|[\s\\/])git(\.exe)?\s/i.test(inner)) result = worst(result, decide(inner));
    }
  }
  return result;
}

function checkSegment(tokens) {
  const g = tokens.findIndex((t) => /(^|[\\/])git(\.exe)?$/i.test(t));
  if (g < 0) return null;
  const args = tokens.slice(g + 1);
  let sub = null;
  let rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const override = a === "-c" ? args[++i] ?? "" : a.startsWith("-c") ? a.slice(2) : null;
    if (override !== null) {
      if (/^user\./i.test(override)) return deny("`git -c user.*` overrides the user's git identity");
      if (/^core\.hookspath/i.test(override)) return deny("a `core.hooksPath` override skips the repo's git hooks");
      continue;
    }
    if (GLOBAL_OPTS_WITH_VALUE.has(a)) { i++; continue; }
    if (a.startsWith("-")) continue;
    sub = a.toLowerCase();
    rest = args.slice(i + 1);
    break;
  }
  if (sub === "config") return checkConfig(rest);
  if (!COMMITS.has(sub)) return null;
  if (rest.includes("--no-verify")) return deny("`--no-verify` skips the repo's git hooks");
  if (sub === "commit") {
    if (rest.some((t) => t === "--author" || t.startsWith("--author="))) return deny("`--author` commits under another identity");
    // shortcut: any short-flag cluster containing n counts as --no-verify; a message glued to -m (e.g. -mnote) is a rare false deny.
    if (rest.some((t) => /^-(?!-)[a-zA-Z]*n/.test(t))) return deny("`-n` (--no-verify) skips the repo's git hooks");
  }
  return ask(sub);
}

/** Reads are allowed; identity and hooksPath writes are denied; any other write asks (rule 10: no git config edits unless asked). */
function checkConfig(rest) {
  const values = rest.filter((t) => !t.startsWith("-"));
  if (rest.some((t) => CONFIG_READ_FLAGS.test(t)) || ["get", "list"].includes(values[0])) return null;
  if (!rest.some((t) => CONFIG_WRITE_FLAGS.test(t)) && values.length < 2) return null;
  if (values.some((t) => /^user\.(name|email)$/i.test(t))) return deny("changing git user.name / user.email is not allowed; commit as the user");
  if (values.some((t) => /^core\.hookspath$/i.test(t))) return deny("changing `core.hooksPath` skips the repo's git hooks");
  return ask("config");
}

const worst = (a, b) => (b && RANK[b.permission] > RANK[a.permission] ? b : a);
const deny = (reason) => ({ permission: "deny", reason });
const ask = (action) => ({ permission: "ask", reason: `git ${action}: approve only if you asked for it (a commit request is not a push request)` });

function main() {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const { permission, reason } = decide(String(input.command ?? ""));
  const out = { permission };
  if (reason) {
    const yours = permission === "deny" ? " If you really want this, run the command yourself." : "";
    out.user_message = `Sturdify git guard — ${reason}.${yours}`;
    out.agent_message = `Blocked or held by the Sturdify git guard (GLOBAL.md rule 10): ${reason}. Do not retry with a workaround; ask the user.`;
  }
  process.stdout.write(JSON.stringify(out));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
