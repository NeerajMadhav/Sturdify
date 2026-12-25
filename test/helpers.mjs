// Shared by the installer tests: throwaway folders, a fake home, and a fake `npx` so no test touches the real machine or network.

import { execFile } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const INSTALLER = join(KIT, "bin", "install.mjs");

/** A sandbox with { home, project, run(...args) }, deleted when the test ends. */
export function sandbox(t, { env = {}, npx } = {}) {
  const root = mkdtempSync(join(tmpdir(), "sturdify-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const [home, project, bin] = ["home", "project", "bin"].map((d) => { const p = join(root, d); mkdirSync(p); return p; });
  if (npx) {
    writeFileSync(join(bin, "fake-npx.mjs"), npx);
    writeFileSync(join(bin, "npx.cmd"), `@"${process.execPath}" "${join(bin, "fake-npx.mjs")}" %*\r\n`);
    writeFileSync(join(bin, "npx"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "fake-npx.mjs")}" "$@"\n`);
    chmodSync(join(bin, "npx"), 0o755);
  }
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(path|.*_HOME|.*_CONFIG_DIR)$/i.test(k)));
  const run = (...args) => new Promise((done) => {
    execFile(process.execPath, [INSTALLER, ...args], { env: { ...clean, HOME: home, USERPROFILE: home, PATH: bin, ...env }, encoding: "utf8" }, (error, stdout, stderr) => done({ status: error?.code ?? 0, out: stdout + stderr }));
  });
  return { root, home, project, run };
}

export function put(root, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === "string" ? content : JSON.stringify(content));
  }
}
