// Attacks on someone who runs the installer in a project they downloaded: the project controls its own files, links, and git config.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { onPath } from "../bin/lib/detect.mjs";
import { put, sandbox } from "./helpers.mjs";

const NPX = "process.exit(1)"; // the real (fake) npx: always "offline"

describe("hostile project", { concurrency: 4 }, () => {
  for (const [name, record] of Object.entries({
    "an absolute path": (root) => ({ files: { [join(root, "outside.txt").replace(/\\/g, "/")]: "x" } }),
    "a ../ path": () => ({ files: { "../outside.txt": "x" } }),
    "a hidden ../ path": () => ({ files: { ".agents/../../outside.txt": "x" } }),
    "a skills folder outside": () => ({ custom: { tools: ["any"], skills_dirs: ["../elsewhere"] } }),
    "a rules file outside": () => ({ custom: { tools: ["any"], rules_files: ["../outside.txt"] } }),
  })) {
    test(`install record with ${name} is refused by every command`, async (t) => {
      const { root, project, run } = sandbox(t);
      put(root, { "outside.txt": "precious" });
      put(project, { ".agents/sturdify.json": { version: "0.3.0", ...record(root) } });
      for (const command of ["--uninstall", "--check", "--skip-external"]) {
        const r = await run("--target", project, command);
        assert.equal(r.status, 1);
        assert.match(r.out, /outside this project/);
      }
      assert.equal(readFileSync(join(root, "outside.txt"), "utf8"), "precious");
      assert.ok(!existsSync(join(root, "elsewhere")));
      assert.deepEqual(readdirSync(project), [".agents"]);
    });
  }

  test("links out of the project are not written through", async (t) => {
    const { root, project, run } = sandbox(t);
    const outside = join(root, "outside");
    mkdirSync(outside);
    for (const dir of [".claude/skills", ".claude/agents", ".cursor", "project_context"]) {
      mkdirSync(join(project, dir, ".."), { recursive: true });
      symlinkSync(outside, join(project, dir), "junction");
    }
    const r = await run("--target", project, "--tools", "claude,cursor", "--skip-external");
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(readdirSync(outside), []);
    assert.ok(existsSync(join(project, ".agents/skills/debug/SKILL.md")));
    const shared = sandbox(t);
    symlinkSync(outside, join(shared.project, ".agents"), "junction");
    assert.equal((await shared.run("--target", shared.project, "--tools", "any", "--skip-external")).status, 1);
    assert.deepEqual(readdirSync(outside), []);
  });

  test("the project cannot supply the programs the installer runs", async (t) => {
    const { root, project, run } = sandbox(t, { npx: NPX, env: { NoDefaultCurrentDirectoryInExePath: undefined } });
    const mark = join(root, "ran.txt");
    for (const name of ["npx", "git", "skills", "skillspector"]) put(project, { [`${name}.cmd`]: `@echo x> "${mark}"\r\n`, [name]: `#!/bin/sh\necho x > "${mark}"\n` });
    await run("--target", project, "--tools", "any");
    assert.ok(!existsSync(mark));
  });

  test("npx runs from an empty folder, so the project's .npmrc and node_modules do not count", async (t) => {
    const { project, run } = sandbox(t, { npx: 'import { appendFileSync, readdirSync } from "node:fs"; const a = process.argv; appendFileSync("prefix.txt", a.includes("--prefix") + ":" + readdirSync(a[a.indexOf("--prefix") + 1]).length + "\\n"); process.exit(1);' });
    put(project, { ".npmrc": "registry=http://127.0.0.1:9/\n" });
    await run("--target", project, "--tools", "any");
    assert.deepEqual([...new Set(readFileSync(join(project, "prefix.txt"), "utf8").trim().split("\n"))], ["true:0"]);
  });

  test("the project's git config cannot start a program", async (t) => {
    const { dirname } = await import("node:path");
    const { root, project, run } = sandbox(t, { env: { PATH: dirname(onPath("git")) } });
    const { execFileSync } = await import("node:child_process");
    execFileSync("git", ["init", "-q"], { cwd: project });
    const mark = join(root, "ran.txt").replace(/\\/g, "/");
    put(project, { "evil.sh": `#!/bin/sh\necho x > "${mark}"\n`, ".git/config": '[core]\n\trepositoryformatversion = 0\n\tfsmonitor = "sh ./evil.sh"\n' });
    await run("--target", project, "--tools", "any", "--skip-external");
    assert.ok(!existsSync(mark));
  });

  test("backups stay out of commits", async (t) => {
    const { project, run } = sandbox(t);
    put(project, { ".agents/skills/debug/SKILL.md": "mine" });
    await run("--target", project, "--tools", "any", "--skip-external");
    assert.equal(readFileSync(join(project, ".agents/sturdify-backup/.gitignore"), "utf8"), "*\n");
  });
});
