#!/usr/bin/env node
// Shell-command hook installed by Sturdify: enforces GLOBAL.md rule 10 for git and GitHub publishing.
// One script, four hook formats: Cursor (beforeShellExecution), Claude Code, Antigravity, and Grok's terminal (PreToolUse).
// Asks before commands that commit, push, publish, discard work, or write git config; denies other identities,
// AI attribution trailers, and skipped git hooks. Best-effort backstop, not a sandbox: a script file or a git alias
// that already exists can still hide a git call. Kit-owned: the installer replaces it on update.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RANK = { allow: 0, ask: 1, deny: 2 };
const GIT_OPTS_WITH_VALUE = new Set(["-C", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--super-prefix"]);
const ALWAYS_ASK = new Set(["commit", "merge", "revert", "cherry-pick", "am", "pull", "rebase", "push", "commit-tree", "send-pack", "filter-branch", "filter-repo", "fast-import"]);
const MAKES_COMMIT = new Set(["commit", "commit-tree", "merge", "revert", "cherry-pick", "am", "rebase", "pull"]);
// git subcommands that run a command given as text (`submodule foreach "git push"`).
const RUNS_COMMANDS = new Set(["submodule", "bisect", "rebase", "filter-branch"]);
// `git commit` short options whose value may be glued on, so later letters are text and not flags (-mnote is a message).
const COMMIT_SHORT_WITH_VALUE = "mFCctSuU";
// These only print or search their arguments, so "git push" inside them is text.
const TEXT_COMMANDS = new Set(["echo", "printf", "grep", "egrep", "fgrep", "rg", "ag", "findstr", "select-string", "sls", "write-output", "write-host", "man", "which", "where", "type", "get-command", "cat", "head", "tail", "ls"]);
const SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh", "fish", "pwsh", "powershell", "cmd"]);
const GH_PUBLISH = {
  pr: ["create", "merge", "close", "reopen", "edit", "comment", "review", "ready"],
  issue: ["create", "close", "reopen", "edit", "comment", "delete", "transfer"],
  release: ["create", "delete", "edit", "upload"],
  repo: ["create", "delete", "edit", "rename", "archive", "sync"],
  workflow: ["run", "enable", "disable"],
  secret: ["set", "delete", "remove"],
  variable: ["set", "delete", "remove"],
};
const IDENTITY_ENV = /^(\$env:)?GIT_(AUTHOR|COMMITTER)_(NAME|EMAIL)(=|$)/i;
// Names AI tools only: a human co-author ("Co-authored-by: Jane <…>") is legitimate, and so is "generated with pandoc".
const AI = String.raw`(?:@anthropic\.com|claude[ -]?(?:code|opus|sonnet|haiku|fable)|cursor(?:agent)?\b|copilot|codex|openai|chatgpt|gemini|devin-ai|windsurf|codeium|opencode|antigravity|\bgrok\b|\baider\b|\bbot\b)`;
const AI_TRAILER = new RegExp(String.raw`co-authored-by\s*[:=][^\n]*${AI}|generated (?:with|by)[^\n]{0,20}${AI}`, "i");

const allow = { permission: "allow", reason: "" };
const deny = (reason) => ({ permission: "deny", reason });
const ask = (action) => ({ permission: "ask", reason: `${action}: approve only if you asked for it (a commit request is not a push request)` });
const worst = (a, b) => (b && RANK[b.permission] > RANK[a.permission] ? b : a);

/**
 * Splits a command line into simple commands the way a shell would: honours quotes, escapes, comments, subshells,
 * command substitution (also inside double quotes), heredocs, and PowerShell here-strings.
 * Returns [{ words: [{ text, quoted }], stdin }], where stdin is heredoc text.
 */
export function parseShell(src) {
  const commands = [];
  let i = 0;

  function block(end) {
    let words = [];
    let word = null;
    let stdin = "";
    let heredocs = [];
    const add = (text, quoted = false) => { word ??= { text: "", quoted: false }; word.text += text; word.quoted ||= quoted; };
    const endWord = () => { if (word) words.push(word); word = null; };
    const endCommand = () => { endWord(); if (words.length) commands.push({ words, stdin }); words = []; stdin = ""; };

    while (i < src.length) {
      const c = src[i];
      const next = src[i + 1];
      if (c === end) { i++; endCommand(); return; }
      if (c === "@" && (next === "'" || next === '"') && !word && /^\r?\n/.test(src.slice(i + 2))) { // PowerShell here-string
        const close = src.indexOf(`\n${next}@`, i + 2);
        add(src.slice(i + 2, close < 0 ? src.length : close), true);
        i = close < 0 ? src.length : close + 3;
      } else if (c === "'") {
        const close = src.indexOf("'", i + 1);
        add(src.slice(i + 1, close < 0 ? src.length : close), true);
        i = close < 0 ? src.length : close + 1;
      } else if (c === '"') {
        i++;
        add("", true);
        while (i < src.length && src[i] !== '"') {
          if (src[i] === "\\" && /["\\$`]/.test(src[i + 1] ?? "")) { add(src[i + 1]); i += 2; }
          else if (src[i] === "$" && src[i + 1] === "(") { i += 2; block(")"); }
          else if (src[i] === "`" && src.indexOf("`", i + 1) > 0 && !/[\r\n"`$nt]/.test(src[i + 1])) { i++; block("`"); }
          else add(src[i++]);
        }
        i++;
      } else if (c === "\\" || (c === "`" && /[\r\n]/.test(next ?? ""))) {
        // Backslash escapes only shell-special characters here, so a Windows path keeps its separators.
        if (/[\r\n]/.test(next ?? "")) i += next === "\r" && src[i + 2] === "\n" ? 3 : 2;
        else if (/[\s"'`$;&|()<>#\\]/.test(next ?? "")) { add(next); i += 2; }
        else { add(c); i++; }
      } else if (c === "$" && next === "(") { i += 2; add(""); block(")"); }
      else if (c === "`") { i++; block("`"); }
      else if (c === "(") { endCommand(); i++; block(")"); }
      else if (c === "#" && !word) { while (i < src.length && src[i] !== "\n") i++; }
      else if (c === "<" && next === "<" && src[i + 2] !== "<") {
        endWord();
        const m = /^<<(-?)\s*(["']?)([\w.-]+)\2/.exec(src.slice(i));
        if (m) { heredocs.push({ tag: m[3], indented: m[1] === "-" }); i += m[0].length; } else i += 2;
      } else if (c === "\n") {
        i++;
        for (const { tag, indented } of heredocs) {
          const lines = [];
          while (i < src.length) {
            const stop = src.indexOf("\n", i) < 0 ? src.length : src.indexOf("\n", i);
            const line = src.slice(i, stop).replace(/\r$/, "");
            i = stop + 1;
            if ((indented ? line.replace(/^\t+/, "") : line) === tag) break;
            lines.push(line);
          }
          stdin += `${lines.join("\n")}\n`;
        }
        heredocs = [];
        endCommand();
      } else if (/[;&|)]/.test(c)) { endCommand(); i++; }
      else if (/\s/.test(c)) { endWord(); i++; }
      else { add(c); i++; }
    }
    endCommand();
  }

  while (i < src.length) block(null);
  return commands;
}

/** Program name without folder or extension. `g\it` is git to a POSIX shell; to the path rule alone it would read as "it". */
const baseName = (word) => (/^(git|gh)$/i.test(word.replace(/\\/g, "")) ? word.replace(/\\/g, "") : word).replace(/^.*[\\/]/, "").replace(/\.(exe|cmd|bat)$/i, "").toLowerCase();

/** Returns { permission, reason } for one shell command line. */
export function decide(command) {
  let result = allow;
  let attributes = false; // a commit or pull request is written, so AI trailers matter
  for (const { words, stdin } of parseShell(command)) {
    const texts = words.map((w) => w.text);
    // Skip `VAR=value` prefixes and grouping/loop keywords to find the program itself.
    const first = texts.findIndex((t) => !/^\w+=/.test(t) && !/^([{}!]|if|then|else|elif|do|while|until|time)$/.test(t));
    if (first < 0) { if (texts.some((t) => IDENTITY_ENV.test(t))) result = worst(result, identityEnv()); continue; }
    const program = baseName(texts[first]);
    if (TEXT_COMMANDS.has(program)) continue;
    if (words.some((w) => !w.quoted && IDENTITY_ENV.test(w.text))) result = worst(result, identityEnv());

    const g = texts.findIndex((t) => baseName(t) === "git");
    const h = texts.findIndex((t) => baseName(t) === "gh");
    if (g >= 0) {
      const { verdict, sub } = checkGit(texts.slice(g + 1));
      result = worst(result, verdict);
      attributes ||= MAKES_COMMIT.has(sub);
      if (RUNS_COMMANDS.has(sub)) result = worst(result, nested(words.slice(g + 1)));
    } else if (h >= 0) {
      const verdict = checkGh(texts.slice(h + 1));
      result = worst(result, verdict);
      attributes ||= Boolean(verdict);
    } else {
      result = worst(result, nested(words)); // bash -c "git push", node -e "…git push…"
    }
    if (stdin && SHELLS.has(program)) result = worst(result, decide(stdin));
  }
  if (attributes && AI_TRAILER.test(command)) {
    return deny("an AI `Co-authored-by` / \"Generated with\" line was added; write the message as the user only (Cursor: turn off commit attribution; Claude Code: set `attribution` in settings.json)");
  }
  return result;
}

const identityEnv = () => deny("GIT_AUTHOR_* / GIT_COMMITTER_* overrides the user's git identity");

/** Judges quoted arguments that hold a git or gh command line themselves. */
function nested(words) {
  return words
    .filter((w) => w.quoted && /(^|[^\w-])(git|gh)(\.exe)?\s/i.test(w.text))
    .map((w) => worst(decide(w.text), decide(w.text.replace(/^.*?(["'`])(?=(git|gh)\s)/is, "").replace(/["'`]\s*\)?.*$/s, ""))))
    .reduce(worst, allow);
}

/** Git accepts any unambiguous prefix of a long option, so --no-verif is --no-verify. */
const isLong = (arg, option, shortest) => {
  const name = arg.split("=")[0];
  return name.length >= shortest.length && option.startsWith(name);
};
const hasShort = (args, letter) => args.some((a) => /^-[a-zA-Z]/.test(a) && a.includes(letter));

function checkGit(args) {
  let verdict = allow;
  let k = 0;
  for (; k < args.length && args[k].startsWith("-"); k++) {
    const a = args[k];
    if (GIT_OPTS_WITH_VALUE.has(a)) { k++; continue; }
    const override = a === "-c" || a === "--config-env" ? args[++k] ?? "" : /^--config-env=/.test(a) ? a.slice(13) : null;
    if (override === null) continue;
    if (/^user\./i.test(override)) return { verdict: deny("`git -c user.*` overrides the user's git identity") };
    if (/^core\.hookspath/i.test(override)) return { verdict: deny("a `core.hooksPath` override skips the repo's git hooks") };
    if (/^alias\./i.test(override)) verdict = ask("git alias override");
  }
  const sub = (args[k] ?? "").toLowerCase();
  const rest = args.slice(k + 1);
  return { sub, verdict: worst(verdict, checkSubcommand(sub, rest)) };
}

function checkSubcommand(sub, rest) {
  const has = (...flags) => rest.some((t) => flags.includes(t));
  if (sub.startsWith("$")) return ask("git with a subcommand hidden in a variable");
  if (sub === "config") return checkConfig(rest);
  if (ALWAYS_ASK.has(sub)) {
    if (rest.some((t) => isLong(t, "--no-verify", "--no-v"))) return deny("`--no-verify` skips the repo's git hooks");
    if (sub === "commit") {
      if (rest.some((t) => isLong(t, "--author", "--au"))) return deny("`--author` commits under another identity");
      if (rest.some(skipsHooks)) return deny("`-n` (--no-verify) skips the repo's git hooks");
    }
    return ask(`git ${sub}`);
  }
  const discards = {
    reset: () => has("--hard", "--merge", "--keep"),
    clean: () => !has("--dry-run") && !hasShort(rest, "n") && (has("--force") || hasShort(rest, "f")),
    checkout: () => has("--", ".", "--force", "-f"),
    switch: () => has("--force", "-f", "--discard-changes", "-C"),
    restore: () => !has("--staged", "-S") || has("--worktree", "-W"),
    branch: () => has("--delete", "--force") || hasShort(rest, "D") || hasShort(rest, "d") || hasShort(rest, "M"),
    tag: () => has("--delete", "-d", "-f", "--force"),
    stash: () => ["drop", "clear"].includes(rest[0]),
    reflog: () => ["expire", "delete"].includes(rest[0]),
    worktree: () => rest[0] === "remove" && has("--force", "-f"),
    // The kit's own backup refs (git-workflow "Split into PRs") are how work is protected, so creating them never asks.
    "update-ref": () => has("-d", "--delete", "--stdin") || !rest.find((t) => !t.startsWith("-"))?.startsWith("refs/backup/"),
  };
  return Object.hasOwn(discards, sub) && discards[sub]() ? { permission: "ask", reason: `git ${sub}: this can discard work or history; approve only if you meant it` } : null;
}

/** True for a `git commit` short-option cluster that contains -n, stopping at an option that takes a glued value. */
function skipsHooks(arg) {
  if (!/^-[a-zA-Z]/.test(arg)) return false;
  for (const letter of arg.slice(1)) {
    if (letter === "n") return true;
    if (COMMIT_SHORT_WITH_VALUE.includes(letter)) return false;
  }
  return false;
}

/** Reads are allowed; identity and hooksPath writes are denied; any other write asks (rule 10: no git config edits unless asked). */
function checkConfig(rest) {
  const values = rest.filter((t) => !t.startsWith("-"));
  const writes = rest.some((t) => /^(--unset|--unset-all|--replace-all|--add|--rename-section|--remove-section|--edit|-e)$/.test(t));
  if (rest.some((t) => /^(--get|--get-all|--get-regexp|--get-urlmatch|--list|-l)$/.test(t)) || ["get", "list"].includes(values[0])) return null;
  if (!writes && values.length < 2) return null;
  if (values.some((t) => /^user\.(name|email)$/i.test(t))) return deny("changing git user.name / user.email is not allowed; commit as the user");
  if (values.some((t) => /^core\.hookspath$/i.test(t))) return deny("changing `core.hooksPath` skips the repo's git hooks");
  return ask("git config");
}

/** GitHub CLI: anything other people see (PRs, comments, releases) or that changes the remote asks; reads are allowed. */
function checkGh(args) {
  const [group, action] = args.filter((a) => !a.startsWith("-"));
  if (group === "api") {
    const at = args.findIndex((a) => /^(-X|--method)/.test(a));
    const method = at < 0 ? null : (args[at].match(/^(?:-X|--method=?)(.+)$/)?.[1] ?? args[at + 1] ?? "");
    const sendsFields = args.some((a) => /^(-f|-F|--field|--raw-field|--input)/.test(a));
    return (method ? !/^get$/i.test(method) : sendsFields) ? ask("gh api write") : null;
  }
  return Object.hasOwn(GH_PUBLISH, group ?? "") && GH_PUBLISH[group].includes(action) ? ask(`gh ${group} ${action}`) : null;
}

/** Formats the decision for the client that called: Claude Code, Antigravity, Grok terminal, or Cursor. Returns "" for "no opinion". */
export function respond(input) {
  const claude = input.hook_event_name === "PreToolUse" && input.tool_input;
  const antigravity = input.toolCall?.args;
  const grok = !claude && input.toolInput;
  const { permission, reason } = decide(String(antigravity ? antigravity.CommandLine ?? "" : (claude || grok || input).command ?? ""));
  const yours = permission === "deny" ? " If you really want this, run the command yourself." : "";
  const forUser = `Sturdify git guard — ${reason}.${yours}`;
  const forAgent = `Blocked or held by the Sturdify git guard (GLOBAL.md rule 10): ${reason}. Do not retry with a workaround; fix the command or ask the user.`;
  if (claude) {
    if (permission === "allow") return ""; // stay silent so the user's own permission rules still apply
    return JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: permission, permissionDecisionReason: permission === "deny" ? forAgent : forUser } });
  }
  if (antigravity) return JSON.stringify(reason ? { decision: permission, reason: permission === "deny" ? forAgent : forUser } : { decision: "allow" });
  // Grok's terminal only understands "deny"; its own permission prompt covers the rest.
  if (grok) return permission === "deny" ? JSON.stringify({ decision: "deny", reason: forAgent }) : "";
  return JSON.stringify(reason ? { permission, user_message: forUser, agent_message: forAgent } : { permission });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.stdout.write(respond(JSON.parse(readFileSync(0, "utf8"))));
  } catch (e) {
    // A broken guard must not wave a push through. Exit 2 blocks everywhere except Antigravity, which ignores failed hooks and needs an answer.
    if (process.argv.includes("--antigravity")) {
      process.stdout.write(JSON.stringify({ decision: "deny", reason: `Sturdify git guard failed: ${e.message}` }));
      process.exit(0);
    }
    process.stderr.write(`Sturdify git guard failed: ${e.message}`);
    process.exit(2);
  }
}
