// Tracks which files Sturdify wrote, so updates and uninstall touch only those and never lose a user's own file.
// The record lives at <install root>/.agents/sturdify.json. A file the kit did not write, or that someone edited after
// the kit wrote it, is copied to .agents/sturdify-backup/<time>/ before it is replaced or removed.
// In a project the record is part of the repo, so whoever wrote the repo wrote it: `confined` refuses any path that leaves the project.
// Does not decide what to install; see install.mjs and external.mjs.

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

export const LEDGER_FILE = join(".agents", "sturdify.json");

/** Content hash that ignores line endings: git may check a committed install out as CRLF on Windows. */
export const hashOf = (content) => createHash("sha256").update(Buffer.from(content).toString("latin1").replace(/\r\n/g, "\n")).digest("hex");

/** Every file under a folder, as paths relative to it. */
export function filesIn(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(join(dir, e.name), join(prefix, e.name)) : [join(prefix, e.name)]));
}

/** The `computedHash` the skills CLI writes to skills-lock.json, so a bundled copy can be checked against its reviewed version. */
export function skillHash(dir) {
  const files = filesIn(dir).map((f) => f.split(sep).join("/")).filter((f) => f.split("/").pop() !== "metadata.json");
  const hash = createHash("sha256");
  for (const f of files.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))) {
    const raw = readFileSync(join(dir, f));
    const content = raw.includes(0) ? raw : Buffer.from(raw.toString("latin1").replace(/\r\n/g, "\n"), "latin1");
    hash.update(`${f}\0${content.length}\0`).update(content);
  }
  return hash.digest("hex");
}

/** True when two folders hold the same files with the same content. */
export function sameFolder(a, b) {
  const files = filesIn(a).sort();
  const others = filesIn(b).sort();
  return files.length === others.length && files.every((f, i) => f === others[i] && hashOf(readFileSync(join(a, f))) === hashOf(readFileSync(join(b, f))));
}

export class Ledger {
  constructor(root, { confined = false } = {}) {
    this.root = resolve(root);
    this.confined = confined;
    this.path = join(this.root, LEDGER_FILE);
    this.exists = existsSync(this.path);
    // A damaged record must stop the run: treating it as empty would lose track of every file the kit owns.
    let data = {};
    if (this.exists) {
      try { data = JSON.parse(readFileSync(this.path, "utf8")); } catch (e) { throw new Error(`${this.path} is not valid JSON (${e.message}). Restore it from git, or delete it to start a new record.`); }
    }
    this.version = data.version ?? null;
    this.files = data.files ?? {};
    this.external = data.external ?? {};
    // What the user chose with --tools / --skills-dir / --rules-file, so updates and uninstall do not need the options again. tools: null = auto-detect.
    this.custom = { tools: null, skills_dirs: [], rules_files: [], ...data.custom };
    if (confined) {
      const strayed = [...Object.keys(this.files), ...this.custom.skills_dirs, ...this.custom.rules_files].filter((p) => !this.isInside(resolve(this.root, p)));
      if (strayed.length) throw new Error(`${this.path} lists paths outside this project (${JSON.stringify(strayed[0])}). The installer never writes that, so the record may be hostile. Nothing was changed; delete the file if you trust the project otherwise.`);
    }
    this.backups = [];
    this.written = new Set();
    this.backupRoot = join(this.root, ".agents", "sturdify-backup", new Date().toISOString().replace(/[:.]/g, "-"));
  }

  /** False when a path, or a link on the way to it, leads out of a confined root. */
  isInside(path) {
    if (!this.confined) return true;
    const within = (root, p) => { const rel = relative(root, p); return !isAbsolute(rel) && rel.split(sep)[0] !== ".."; };
    let real = resolve(path);
    if (!within(this.root, real)) return false;
    for (;;) {
      try { return within(realpathSync(this.root), realpathSync(real)); } catch {
        // Not there yet: judge its nearest existing parent. A dangling link would be followed on write, so it is refused.
        if (lstatSync(real, { throwIfNoEntry: false })?.isSymbolicLink()) return false;
        real = dirname(real);
      }
    }
  }

  assertInside(path) {
    if (!this.isInside(path)) throw new Error(`${path} leads outside this project through a link. Remove the link and run this again.`);
  }

  /** Portable key: relative inside the install root, absolute for relocated config folders (CODEX_HOME). */
  key(path) {
    const rel = relative(this.root, resolve(path));
    return (rel.startsWith("..") || isAbsolute(rel) ? resolve(path) : rel).split(sep).join("/");
  }

  pathOf(key) { return isAbsolute(key) ? key : join(this.root, key); }

  /** True if the file on disk is exactly what the kit last wrote there. */
  untouched(path) {
    const known = this.files[this.key(path)];
    return Boolean(known) && existsSync(path) && hashOf(readFileSync(path)) === known;
  }

  backup(path) {
    this.assertInside(this.backupRoot);
    // Backups are private copies of the user's text; they do not belong in a commit.
    if (!this.backups.length) { mkdirSync(dirname(this.backupRoot), { recursive: true }); writeFileSync(join(dirname(this.backupRoot), ".gitignore"), "*\n"); }
    const key = this.key(path);
    const dst = join(this.backupRoot, key.replace(/^([A-Za-z]):/, "$1").replace(/^\/+/, ""));
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(path, dst);
    this.backups.push(key);
  }

  /** Records a file as the kit's without writing it (another tool, such as the skills CLI, just did). */
  record(path, hash = hashOf(readFileSync(path))) {
    const key = this.key(path);
    this.files[key] = hash;
    this.written.add(key);
  }

  write(path, content, hash = hashOf(content)) {
    this.assertInside(path);
    if (existsSync(path)) {
      const current = hashOf(readFileSync(path));
      if (current === hash) return this.record(path, hash);
      if (current !== this.files[this.key(path)]) this.backup(path);
    } else mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    this.record(path, hash);
  }

  /** Copies a folder into one or more others, reading each source file once. */
  copyFolder(src, ...destinations) {
    for (const f of filesIn(src)) {
      const content = readFileSync(join(src, f));
      const hash = hashOf(content);
      for (const dst of destinations) this.write(join(dst, f), content, hash);
    }
  }

  /** Deletes one file the kit wrote, backing up edits, then its empty parent folders. */
  remove(key) {
    const path = this.pathOf(key);
    this.assertInside(path);
    if (existsSync(path)) {
      if (!this.untouched(path)) this.backup(path);
      rmSync(path);
      for (let dir = dirname(path); dir !== this.root && dir !== dirname(dir) && existsSync(dir) && !readdirSync(dir).length; dir = dirname(dir)) rmdirSync(dir);
    }
    delete this.files[key];
  }

  /** Removes files an earlier kit version wrote under these folders and this run did not. `keep` protects entries another step owns. */
  removeStale(folders, keep) {
    const roots = folders.map((f) => `${this.key(f)}/`);
    const stale = Object.keys(this.files).filter((k) => !this.written.has(k) && roots.some((r) => k.startsWith(r)) && !keep(k));
    for (const key of stale) this.remove(key);
    return stale;
  }

  save(version) {
    this.assertInside(this.path);
    const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path, `${JSON.stringify({ about: "Files written by the Sturdify installer. Keep this file: updates and --uninstall rely on it.", version, custom: this.custom, external: sorted(this.external), files: sorted(this.files) }, null, 2)}\n`);
  }

  /** `unrecorded`: the folder already held a kit from before this record existed, so an old kit file and a user's edit look alike. */
  reportBackups(unrecorded = false) {
    if (!this.backups.length) return;
    console.warn(unrecorded
      ? `! This install is older than the install record, so ${this.backups.length} file(s) that differ from this version were backed up in case you had edited them. This happens once. If you changed none, delete ${this.backupRoot}:`
      : `! ${this.backups.length} file(s) you wrote or edited had the same path as a kit file. Your copies are in ${this.backupRoot}:`);
    for (const key of this.backups.slice(0, 10)) console.warn(`    ${key}`);
    if (this.backups.length > 10) console.warn(`    … and ${this.backups.length - 10} more`);
  }
}
