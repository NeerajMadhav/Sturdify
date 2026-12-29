// Installer behaviour a user would notice: their files survive, updates clean up, uninstall restores, hooks merge.

import assert from "node:assert/strict";
import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { put, sandbox } from "./helpers.mjs";

const read = (...p) => readFileSync(join(...p), "utf8");
const json = (...p) => JSON.parse(read(...p));

describe("installer", { concurrency: 4 }, () => {
  test("backs up a user's own skill and agent with the same name", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { ".claude/skills/debug/SKILL.md": "MY DEBUG", ".claude/agents/reviewer.md": "MY REVIEWER" });
    const r = await run("--target", project, "--tools", "claude", "--skip-external");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /2 file\(s\) you wrote or edited/);
    const backup = join(project, ".agents", "sturdify-backup");
    const stamp = readdirSync(backup).find((d) => d !== ".gitignore");
    assert.equal(read(backup, stamp, ".claude/skills/debug/SKILL.md"), "MY DEBUG");
    assert.equal(read(backup, stamp, ".claude/agents/reviewer.md"), "MY REVIEWER");
    assert.notEqual(read(project, ".claude/skills/debug/SKILL.md"), "MY DEBUG");
    const again = await run("--target", project, "--tools", "claude", "--skip-external");
    assert.doesNotMatch(again.out, /you wrote or edited/, "a second run has nothing to back up");
  });

  test("an install from before the record is backed up once and described as such", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { ".agents/skills/GLOBAL.md": "old kit", ".agents/skills/debug/SKILL.md": "old kit" });
    const args = ["--target", project, "--tools", "codex", "--skip-external"];
    assert.match((await run(...args)).out, /older than the install record, so 2 file\(s\)/);
    assert.doesNotMatch((await run(...args)).out, /backed up|you wrote/);
  });

  test("removes files an earlier version shipped, keeps the user's own, ignores CRLF", async (t) => {
    const { project, run } = sandbox(t);
    const args = ["--target", project, "--tools", "claude", "--skip-external"];
    await run(...args);
    const file = join(project, ".agents", "sturdify.json");
    const ledger = json(file);
    const old = ".claude/skills/old-skill/SKILL.md";
    put(project, { [old]: "old", ".claude/skills/mine/SKILL.md": "mine" });
    // sha256("old"): what the earlier version would have recorded.
    ledger.files[old] = "cba06b5736faf67e54b07b561eae94395e774c517a7d910a54369e1263ccfbd4";
    writeFileSync(file, JSON.stringify(ledger));
    const skill = join(project, ".claude/skills/debug/SKILL.md");
    writeFileSync(skill, readFileSync(skill, "utf8").replace(/\r?\n/g, "\r\n"));
    const r = await run(...args);
    assert.match(r.out, /removed 1 file/);
    assert.doesNotMatch(r.out, /you wrote or edited/);
    assert.ok(!existsSync(join(project, ".claude/skills/old-skill")));
    assert.ok(existsSync(join(project, ".claude/skills/mine/SKILL.md")));
  });

  test("a run for one client leaves another client's files", async (t) => {
    const { project, run } = sandbox(t);
    await run("--target", project, "--tools", "claude", "--skip-external");
    await run("--target", project, "--tools", "codex", "--skip-external");
    assert.ok(existsSync(join(project, ".claude/skills/debug/SKILL.md")));
    assert.match(read(project, ".codex/agents/reviewer.toml"), /^name = "reviewer"\n/);
  });

  test("uninstall restores a project, keeping project_context and user text", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { "AGENTS.md": "# Mine\n", ".claude/settings.json": { model: "opus" }, "src/a.js": "1" });
    await run("--target", project, "--tools", "cursor,claude,codex,kiro,grok", "--skip-external");
    const r = await run("--target", project, "--uninstall");
    assert.equal(r.status, 0, r.out);
    assert.equal(read(project, "AGENTS.md"), "# Mine\n");
    assert.deepEqual(json(project, ".claude/settings.json"), { model: "opus" });
    assert.deepEqual(readdirSync(project).sort(), [".agents", ".claude", "AGENTS.md", "project_context", "src"].filter((f) => f !== ".agents" || existsSync(join(project, ".agents"))));
    assert.ok(!existsSync(join(project, ".claude/skills")) && !existsSync(join(project, ".cursor")) && !existsSync(join(project, "CLAUDE.md")));
  });

  test("project hooks: created when absent, upgraded when ours, never merged into a team file", async (t) => {
    const { project, run } = sandbox(t);
    const args = ["--target", project, "--tools", "cursor,claude", "--skip-external"];
    const oldEntry = { command: "node .cursor/hooks/git-guard.mjs", matcher: "[Gg][Ii][Tt]", timeout: 10, failClosed: true };
    put(project, { ".cursor/hooks.json": { version: 1, hooks: { beforeShellExecution: [{ command: "x" }, oldEntry] } }, ".claude/settings.json": { model: "opus" } });
    const r = await run(...args);
    const shell = json(project, ".cursor/hooks.json").hooks.beforeShellExecution;
    assert.equal(shell.length, 2);
    assert.match(shell[1].matcher, /Gg\]\[Hh/);
    assert.deepEqual(json(project, ".claude/settings.json"), { model: "opus" });
    assert.match(r.out, /To enable the git guard, add to hooks\.PreToolUse/);
  });

  test("global hooks: merged into the user's Claude settings with a backup, once", async (t) => {
    const { home, run } = sandbox(t);
    const mine = { matcher: "Bash", hooks: [{ type: "command", command: "mine" }] };
    put(home, { ".claude/settings.json": { model: "opus", hooks: { PreToolUse: [mine] } } });
    for (let i = 0; i < 2; i++) { const r = await run("--global", "--tools", "claude", "--skip-external"); assert.equal(r.status, 0, r.out); }
    const s = json(home, ".claude/settings.json");
    assert.equal(s.model, "opus");
    assert.deepEqual(s.hooks.PreToolUse[0], mine);
    assert.equal(s.hooks.PreToolUse.length, 2);
    assert.equal(json(home, ".claude/settings.json.bak").hooks.PreToolUse.length, 1);
    await run("--global", "--uninstall");
    assert.deepEqual(json(home, ".claude/settings.json").hooks.PreToolUse, [mine]);
  });

  test("a damaged settings file or record stops nothing silently", async (t) => {
    const { project, home, run } = sandbox(t);
    put(home, { ".claude/settings.json": "{ broken" });
    const r = await run("--global", "--tools", "claude", "--skip-external");
    assert.match(r.out, /not valid JSON/);
    assert.equal(read(home, ".claude/settings.json"), "{ broken");
    put(project, { ".agents/sturdify.json": "{ broken" });
    const p = await run("--target", project, "--tools", "claude", "--skip-external");
    assert.equal(p.status, 1);
    assert.ok(!existsSync(join(project, ".claude")));
  });

  test("no known agent: shared folders only, nothing for one vendor", async (t) => {
    const { project, run } = sandbox(t);
    const r = await run("--target", project, "--skip-external");
    assert.match(r.out, /for: any \(no known agent found/);
    assert.deepEqual(readdirSync(project).sort(), [".agents", "AGENTS.md", "project_context"]);
  });

  test("an agent nobody listed is found by the skills it already has; its own skill stays", async (t) => {
    const { home, project, run } = sandbox(t);
    put(project, { ".brandnew/skills/mine/SKILL.md": "mine", ".cachey/data.txt": "x", ".cursor/x": "" });
    const r = await run("--target", project, "--skip-external");
    assert.match(r.out, /does not know by name: \.brandnew\/skills - included/);
    assert.ok(existsSync(join(project, ".brandnew/skills/debug/SKILL.md")) && !existsSync(join(project, ".cachey/skills")));
    await run("--target", project, "--uninstall");
    assert.deepEqual(readdirSync(join(project, ".brandnew/skills")), ["mine"]);
    put(home, { ".config/brandnew/skills/mine/SKILL.md": "mine" });
    assert.match((await run("--global", "--skip-external")).out, /included[\s\S]*No user-level rules file is known for: .*\.config\/brandnew\/skills/);
  });

  test("the agents you chose are remembered; --tools auto goes back to detection", async (t) => {
    const { project, run } = sandbox(t);
    await run("--target", project, "--tools", "codex", "--skip-external");
    put(project, { ".kiro/x": "" });
    const again = await run("--target", project, "--skip-external");
    assert.match(again.out, /for: codex\n/);
    assert.match(again.out, /Also found here: .*kiro/);
    assert.match((await run("--target", project, "--tools", "kiro", "--skip-external")).out, /for: codex, kiro\n/);
    assert.match((await run("--target", project, "--tools", "auto", "--skip-external")).out, /for: .*kiro/);
  });

  test("--check: current, damaged, and absent installs", async (t) => {
    const { project, run } = sandbox(t);
    assert.equal((await run("--target", project, "--check")).status, 1);
    assert.deepEqual(readdirSync(project), [], "--check writes nothing");
    await run("--target", project, "--tools", "codex", "--skip-external");
    assert.equal((await run("--target", project, "--check")).status, 0);
    rmSync(join(project, ".agents/skills/debug/SKILL.md"));
    const r = await run("--target", project, "--check");
    assert.equal(r.status, 1);
    assert.match(r.out, /missing files: 1/);
  });

  test("CLAUDE.md linked to AGENTS.md keeps the rules; a git text link is left alone", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { "AGENTS.md": "# Mine\n" });
    linkSync(join(project, "AGENTS.md"), join(project, "CLAUDE.md"));
    const args = ["--target", project, "--tools", "claude", "--skip-external"];
    assert.match((await run(...args)).out, /is linked to AGENTS\.md/);
    await run(...args);
    assert.match(read(project, "AGENTS.md"), /# Mine[\s\S]*Sturdify is installed/);
    const other = sandbox(t);
    put(other.project, { "CLAUDE.md": "AGENTS.md", ".claude/skills": "../.agents/skills" });
    const r = await other.run("--target", other.project, "--tools", "claude", "--skip-external");
    assert.equal(r.status, 0, r.out);
    assert.equal(read(other.project, "CLAUDE.md"), "AGENTS.md");
    assert.match(r.out, /is a file, not a folder/);
  });

  test("Windows encodings: UTF-16 and a byte-order mark survive install and uninstall", async (t) => {
    const { home, project, run } = sandbox(t);
    const utf16 = Buffer.from("\uFEFF# Mine é\n", "utf16le");
    writeFileSync(join(project, "AGENTS.md"), utf16);
    await run("--target", project, "--tools", "codex", "--skip-external");
    assert.match(readFileSync(join(project, "AGENTS.md"), "utf16le"), /# Mine é[\s\S]*Sturdify is installed/);
    await run("--target", project, "--uninstall");
    assert.deepEqual(readFileSync(join(project, "AGENTS.md")), utf16);
    put(home, { ".claude/settings.json": '\uFEFF{"theme":"x"}' });
    await run("--global", "--tools", "claude", "--skip-external");
    const settings = read(home, ".claude/settings.json");
    assert.equal(settings[0], "\uFEFF");
    assert.ok(JSON.parse(settings.slice(1)).theme === "x" && settings.includes("git-guard"));
  });

  test("a file it cannot read as text stops the install, unchanged; what was written is recorded", async (t) => {
    const { project, run } = sandbox(t);
    const bytes = Buffer.from([0x23, 0x20, 0xe9, 0x0a]);
    writeFileSync(join(project, "AGENTS.md"), bytes);
    const r = await run("--target", project, "--tools", "codex", "--skip-external");
    assert.equal(r.status, 1);
    assert.match(r.out, /not UTF-8 or UTF-16[\s\S]*stopped part way/);
    assert.deepEqual(readFileSync(join(project, "AGENTS.md")), bytes);
    writeFileSync(join(project, "AGENTS.md"), "# Fixed\n");
    assert.equal((await run("--target", project, "--skip-external")).status, 0);
    assert.equal((await run("--target", project, "--check")).status, 0);
  });

  test("an unlisted agent: own folder and rules file, remembered by updates and uninstall", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { ".newtool/rules.md": "# Mine\n" });
    const first = await run("--target", project, "--tools", "any", "--skills-dir", ".newtool/skills", "--rules-file", ".newtool/rules.md", "--skip-external");
    assert.equal(first.status, 0, first.out);
    assert.match(read(project, ".newtool/rules.md"), /# Mine[\s\S]*sturdify:start/);
    put(project, { ".newtool/skills/debug/SKILL.md": "changed" });
    await run("--target", project, "--tools", "any", "--skip-external");
    assert.notEqual(read(project, ".newtool/skills/debug/SKILL.md"), "changed", "an update without the options still covers the folder");
    await run("--target", project, "--uninstall");
    assert.equal(read(project, ".newtool/rules.md"), "# Mine\n");
    assert.ok(!existsSync(join(project, ".newtool/skills")));
  });

  test("custom paths cannot leave the project; unknown agents say what to do", async (t) => {
    const { project, run } = sandbox(t);
    for (const p of ["../out", "..", process.platform === "win32" ? "C:/out" : "/out"]) assert.equal((await run("--target", project, "--tools", "any", "--skills-dir", p, "--skip-external")).status, 1, p);
    assert.match((await run("--target", project, "--tools", "nosuch")).out, /--tools any/);
    assert.deepEqual(readdirSync(project), []);
  });

  test("names from the skills CLI work, and each agent gets its own formats", async (t) => {
    const { project, run } = sandbox(t);
    const r = await run("--target", project, "--tools", "github-copilot,opencode,gemini,antigravity-cli,trae,continue", "--skip-external");
    assert.equal(r.status, 0, r.out);
    assert.match(read(project, ".github/agents/reviewer.agent.md"), /tools: \["Read", "Grep", "Glob", "Bash"/);
    assert.match(read(project, ".opencode/agents/planner.md"), /mode: subagent\npermission:\n {2}edit: deny\n {2}bash: deny\n---/);
    assert.match(read(project, ".gemini/agents/explorer.md"), /tools: \[read_file, read_many_files, grep_search, glob, list_directory\]/);
    assert.match(read(project, ".agents/agents/explorer.md"), /model: inherit/);
    assert.match(read(project, "GEMINI.md"), /@AGENTS\.md/);
    assert.ok(json(project, ".agents/hooks.json")["sturdify-git-guard"].PreToolUse);
    for (const d of [".trae", ".continue"]) assert.ok(existsSync(join(project, d, "skills/debug/SKILL.md")));
    await run("--target", project, "--uninstall");
    assert.deepEqual(readdirSync(project), ["project_context"]);
  });

  test("global: says when an agent's own rules file is not known; honours CLAUDE_CONFIG_DIR", async (t) => {
    const elsewhere = sandbox(t).project;
    const { home, run } = sandbox(t, { env: { CLAUDE_CONFIG_DIR: elsewhere } });
    const r = await run("--global", "--tools", "claude,goose", "--skip-external");
    assert.match(r.out, /No user-level rules file is known for: Goose/);
    assert.ok(existsSync(join(elsewhere, "skills/debug/SKILL.md")) && json(elsewhere, "settings.json").hooks.PreToolUse.length === 1);
    assert.ok(!existsSync(join(home, ".claude")));
  });

  test("reports readiness checks an older project lacks", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { "project_context/maturity.yml": "checks:\n  prototype:\n    - id: PR-1\n" });
    assert.match((await run("--target", project, "--tools", "codex", "--skip-external")).out, /new readiness checks not in this project yet: PR-2/);
  });

  test("arguments: version, unknown flag, missing folder", async (t) => {
    const { project, run } = sandbox(t);
    assert.match((await run("--version")).out, /^\d+\.\d+\.\d+\n$/);
    assert.equal((await run("--target", project, "--tols", "claude")).status, 1);
    assert.equal((await run("--target", join(project, "nope"))).status, 1);
    assert.equal((await run("--target", project, "--uninstall")).status, 1);
    mkdirSync(join(project, "a b"));
    assert.equal((await run("-Target", join(project, "a b"), "-Tools", "codex", "-SkipExternal")).status, 0);
  });
});
