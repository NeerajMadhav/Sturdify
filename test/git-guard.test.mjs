// Decisions of the git guard hook, and the reply format each client expects. Run: node --test test/

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { decide, respond } from "../templates/hooks/git-guard.mjs";

const GUARD = fileURLToPath(new URL("../templates/hooks/git-guard.mjs", import.meta.url));
const CLAUDE_STYLE = (trailer) => `git commit -m "$(cat <<'EOF'\nfix: don't drop (nested) parens\n\n${trailer}\nEOF\n)"`;

const CASES = {
  allow: [
    "git status", "git log --oneline", "git diff --stat", "npm test", "git config user.name", "git config --get user.email",
    "git status # then git push", 'echo "git push"', 'rg "git push" docs', "git reset HEAD~1", "git restore --staged a.txt",
    "git clean -nd", "git branch feature", "git branch", "git checkout main", "git stash", "git stash create",
    "git update-ref refs/backup/pre-split-1 abc123", "gh pr view 3", "gh pr checks", "gh api repos/a/b", "cat <<EOF > notes.md\ngit push\nEOF",
    'git log --grep "git push"', "digit push", "ls .git/hooks",
  ],
  ask: [
    "git commit -m x", 'git commit -m "fix: handle -n flag; then push"', "git commit -mnote", 'git commit -am "no-verify docs"',
    "npm test && git push origin main", "git -C sub commit -am wip", "git push --force", "git merge feature", "git status & git push",
    "(git push)", "echo $(git push)", 'echo "$(git push)"', "`git push`", 'git "push" origin main', "git 'commit' -m x", "{ git push; }",
    "if true; then git push; fi", "HUSKY=0 git push", "cmd /c git push", 'powershell -c "git push"', 'bash -c "git push origin main"',
    "bash <<EOF\ngit push\nEOF", "git `\n push", "git \\\n push", '"C:\\Program Files\\Git\\cmd\\git.exe" commit -m x',
    "C:\\Git\\cmd\\git.exe push", "node -e \"require('child_process').execSync('git push')\"", 'git submodule foreach "git push"',
    "git -c alias.x=push x", "git config alias.ci commit", "git send-pack origin main", "git filter-branch --all",
    "git reset --hard HEAD~3", "git clean -fdx", "git branch -D main", "git stash drop", "git checkout -- .", "git restore a.txt",
    "git update-ref -d refs/heads/main", "git tag -d v1", "gh pr create --fill", "gh pr merge 3 --admin", "gh release create v1",
    "gh api -X DELETE repos/a/b", "gh api repos/a/b/issues -f title=x", 'git commit -m "docs: explain git push --no-verify"',
    'git commit -m "docs: report generated with pandoc"', 'git commit -m "x\n\nCo-authored-by: Jane <jane@x.io>"',
    CLAUDE_STYLE("Co-authored-by: Jane <jane@x.io>"), "git commit -m @'\nit's done; git push later\n'@",
  ],
  deny: [
    'git commit --author="Bot <bot@x.io>" -m x', 'git commit --auth="B <b@x.io>" -m x', "git -c user.email=bot@x.io commit -m x",
    'git -c "user.name=Bot" commit -m x', "git config --global user.email bot@x.io", "git config set user.name Bot", "git commit -nm x",
    "git commit -anm x", "git push --no-verify", "git commit --no-verif -m x", 'git commit --trailer "Co-authored-by: Bot <bot@x.io>" -m x',
    "git -c core.hooksPath=/dev/null commit -m x", "git config core.hooksPath .nohooks", "GIT_AUTHOR_NAME=Bot git commit -m x",
    "export GIT_AUTHOR_NAME=Bot", "$env:GIT_COMMITTER_EMAIL = 'b@x.io'; git commit -m x", '(git commit -m "x" --no-verify)',
    CLAUDE_STYLE("Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"),
    'gh pr create --title x --body "🤖 Generated with [Claude Code](https://claude.com/claude-code)"',
  ],
};

for (const [want, commands] of Object.entries(CASES)) {
  for (const command of commands) test(`${want}: ${JSON.stringify(command)}`, () => assert.equal(decide(command).permission, want));
}

const claude = (command) => respond({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } });
test("Claude Code: silent on allow, so the user's own permission rules still decide", () => assert.equal(claude("git status"), ""));
test("Claude Code: ask and deny use hookSpecificOutput", () => {
  for (const [command, want] of [["git push", "ask"], ["git push --no-verify", "deny"]]) {
    const out = JSON.parse(claude(command)).hookSpecificOutput;
    assert.equal(out.hookEventName, "PreToolUse");
    assert.equal(out.permissionDecision, want);
    assert.ok(out.permissionDecisionReason);
  }
});
test("Cursor: always returns a permission", () => {
  assert.deepEqual(JSON.parse(respond({ command: "npm test" })), { permission: "allow" });
  assert.equal(JSON.parse(respond({ command: "git push" })).permission, "ask");
});
test("Antigravity: reads the command line argument, can ask, and gets an answer even when the guard fails", () => {
  const reply = (CommandLine) => JSON.parse(respond({ hookEventName: "PreToolUse", toolCall: { name: "run_command", args: { CommandLine } } }));
  assert.deepEqual(reply("npm test"), { decision: "allow" });
  assert.equal(reply("git push").decision, "ask");
  assert.equal(reply("git push --no-verify").decision, "deny");
  const broken = spawnSync(process.execPath, [GUARD, "--antigravity"], { input: "not json", encoding: "utf8" });
  assert.equal(broken.status, 0);
  assert.equal(JSON.parse(broken.stdout).decision, "deny");
});
test("Grok terminal: only deny is a decision", () => {
  assert.equal(respond({ hookEventName: "PreToolUse", toolInput: { command: "git push" } }), "");
  assert.equal(JSON.parse(respond({ toolInput: { command: "git push --no-verify" } })).decision, "deny");
});
test("as a process: reads stdin, and unreadable input blocks (exit 2)", () => {
  const run = (input) => spawnSync(process.execPath, [GUARD], { input, encoding: "utf8" });
  assert.equal(JSON.parse(run(JSON.stringify({ command: "git push" })).stdout).permission, "ask");
  assert.equal(run("not json").status, 2);
});
