// Installs the external skills in skills/skill-scout/manifest.json at the commits pinned in skills-lock.json.
// Three gates: the skills CLI audit (skills.sh), the optional scanner, and the reviewed pin. A skill that is missing from
// only some client folders is copied there; a skill at an older pin is updated; a skill the user edited is left alone.
// Falls back to the bundled copies in .agents/skills when the download is not possible.

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { matches, onPath } from "./detect.mjs";
import { filesIn, sameFolder, skillHash } from "./ledger.mjs";

const LEVELS = ["SAFE", "LOW", "MEDIUM", "HIGH", "CRITICAL"];

/**
 * Runs a command through the shell (needed for npx.cmd on Windows), by its full path. Args come from the kit manifest or kit paths,
 * never user input. The variable stops cmd.exe, here and in child programs, from running a same-named file in the current folder.
 */
export function run(cmd, args, cwd) {
  const path = onPath(cmd);
  if (!path) return { ok: false, stdout: "", out: `${cmd} is not on PATH` };
  const r = spawnSync([`"${path}"`, ...args].join(" "), { cwd, shell: true, env: { ...process.env, NoDefaultCurrentDirectoryInExePath: "1" }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, stdout: r.stdout ?? "", out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

/**
 * Reads the "Security Risk Assessments" table the skills CLI prints and returns Map(skill -> { level, detail }).
 * A skill with no row, or a row with no known rating, is absent from the map: "not audited" must never look like "safe".
 */
export function parseAudit(output) {
  const lines = output.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").split(/\r?\n/).map((l) => l.replace(/^[\s│|]+/, "").trimEnd());
  const audits = new Map();
  const start = lines.findIndex((l) => /^Gen\s{2,}Socket\s{2,}Snyk/i.test(l));
  if (start < 0) return audits;
  const scanners = lines[start].split(/\s{2,}/);
  for (const line of lines.slice(start + 1)) {
    if (!line) break;
    const [name, ...cells] = line.split(/\s{2,}/);
    const ratings = cells.map((cell, i) => {
      const alerts = /^(\d+) alerts?$/i.exec(cell);
      // Socket gives a count, not a level; any alert is held to the same bar as a HIGH rating.
      const level = alerts ? (Number(alerts[1]) ? "HIGH" : "SAFE") : cell.toUpperCase();
      return { level, text: `${scanners[i] ?? "audit"} ${cell}` };
    }).filter((r) => LEVELS.includes(r.level));
    if (!ratings.length) continue;
    const top = ratings.reduce((a, b) => (LEVELS.indexOf(b.level) > LEVELS.indexOf(a.level) ? b : a));
    audits.set(name, { level: top.level, detail: top.text });
  }
  return audits;
}

/** Why a skill may not be installed, or null. Uses the live audit, else the last audit recorded in the manifest. */
export function auditBlock(policy, name, commit, live) {
  const audit = live ?? policy.known_audits?.[name];
  if (!audit || !policy.block_audit_levels.includes(audit.level)) return null;
  const accepted = (policy.audit_exceptions ?? []).some((e) => e.skill === name && e.commit === commit && e.level === audit.level);
  return accepted ? null : `security audit rated it ${audit.level} (${audit.detail})`;
}

/** Scans one skill folder with the manifest's optional scanner (SkillSpector); returns its verdict (CAUTION when incomplete, ERROR when unreadable), the highest severity, and a short detail. */
function scanSkill(scanner, dir) {
  // Runs beside the folder and passes only its name, so a project path never reaches the shell.
  const res = run(scanner.tool, [...scanner.args, basename(dir)], dirname(dir));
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

/** `project` is { signals, screens } for a project install, or null for a global one, which gets every skill because it serves all projects. */
export function installExternal({ kit, manifest, target, global, project, agents, skillDirs, ledger }) {
  const { policy } = manifest;
  const wanted = [
    ...manifest.core.filter((c) => !project || project.screens || c.needs !== "screens"),
    ...manifest.conditional.filter((c) => !project || c.signals.some((s) => [...project.signals].some((t) => matches(t, s.toLowerCase())))),
  ];
  if (project && !project.screens) console.log("  UI skills skipped: this project has no screens");
  const lock = JSON.parse(readFileSync(join(kit, "skills-lock.json"), "utf8")).skills;
  const pins = new Map(Object.values(lock).map((s) => [s.source, s.commit]));

  const downloads = new Map();
  for (const { source, skill } of wanted) {
    const { state, from } = stateOf(skill, pins.get(source));
    if (state === "edited") console.warn(`! external skill: ${skill} - a newer reviewed version exists, but your copy was edited, so it was kept. Delete ${from} and re-run to replace it.`);
    if (state === "foreign") console.log(`  external skill: ${skill} already installed from elsewhere, kept`);
    if (state === "missing" || state === "outdated") downloads.set(source, [...(downloads.get(source) ?? []), skill]);
    else fillFolders(skill, from, state === "current" ? pins.get(source) : null);
  }
  for (const { skill, why } of manifest.retired ?? []) {
    if (skillDirs.some((d) => existsSync(join(d, skill, "SKILL.md")))) console.warn(`! external skill: ${skill} is no longer part of the kit (${why}). Remove it with: npx skills remove ${skill}${global ? " -g" : ""}`);
  }
  if (!downloads.size) return;

  const scope = global ? ["-g"] : [];
  const online = onPath("npx");
  if (!online) console.warn("! npx not found - using bundled copies of external skills.");
  const { scanner } = policy;
  const canScan = run(scanner.tool, ["--version"]).ok;
  console.log(canScan ? `  security scan: ${scanner.tool} (static, --no-llm)` : `  security scan: ${scanner.tool} not available (not installed or blocked) - skipped (optional second gate; ${scanner.requires})`);
  const stash = mkdtempSync(join(tmpdir(), "sturdify-external-"));
  // npx reads .npmrc and node_modules from its prefix. With an empty one, a project cannot swap the registry or the skills CLI itself.
  const prefix = join(stash, "npx");
  mkdirSync(prefix);
  const cli = ["--prefix", `"${prefix}"`, "-y", policy.skills_cli];
  try {
    for (const [source, names] of downloads) fetchSource(source, names);
  } finally {
    rmSync(stash, { recursive: true, force: true });
  }

  /** current | outdated | edited (by the user since we installed it) | foreign (not ours) | missing. */
  function stateOf(name, pin) {
    const from = skillDirs.map((d) => join(d, name)).find((p) => existsSync(join(p, "SKILL.md")));
    if (!from) return { state: "missing" };
    const known = ledger.external[name];
    // Installs from before the record existed: a copy identical to the reviewed bundle is ours at the current pin.
    if (known?.foreign) return { from, state: "foreign" };
    if (!known) return { from, state: sameFolder(from, join(kit, ".agents", "skills", name)) ? "current" : "foreign" };
    if (!pin || known.commit === pin) return { from, state: "current" };
    return { from, state: filesIn(from).every((f) => ledger.untouched(join(from, f))) ? "outdated" : "edited" };
  }

  /** Copies a skill into every client folder that lacks it, and records it when it is the kit's own install. */
  function fillFolders(name, from, commit) {
    const added = [];
    const blocked = auditBlock(policy, name, commit);
    if (blocked && !skillDirs.every((d) => existsSync(join(d, name, "SKILL.md")))) {
      console.warn(`! external skill: ${name} is installed in ${from} but was not copied to the other clients: ${blocked}`);
      return;
    }
    for (const dir of skillDirs) {
      const dst = join(dir, name);
      if (!existsSync(join(dst, "SKILL.md"))) { ledger.copyFolder(from, dst); added.push(dir); }
      else if (commit && !ledger.external[name] && sameFolder(from, dst)) for (const f of filesIn(dst)) ledger.record(join(dst, f));
    }
    // `foreign`: the user's own version; only the copies made here are the kit's, and an update must not take them for leftovers.
    if (commit) ledger.external[name] ??= { commit };
    else if (added.length) ledger.external[name] ??= { foreign: true };
    console.log(added.length ? `  external skill: ${name} copied to ${added.join(", ")}` : `  external skill: ${name} already installed`);
  }

  function fetchSource(source, names) {
    const pin = pins.get(source);
    if (!pin) console.warn(`! external skills from ${source}: no commit in skills-lock.json - only an audited download is accepted`);
    // Keep the old version until the new one passes, so a blocked or failed update never leaves the user with nothing.
    const previous = new Map();
    for (const name of names) for (const [i, dir] of skillDirs.entries()) {
      if (existsSync(join(dir, name))) { const copy = join(stash, String(i), name); cpSync(join(dir, name), copy, { recursive: true }); previous.set(join(dir, name), copy); }
    }
    const res = online ? run("npx", [...cli, "add", pin ? `${source}@${pin}` : source, "--skill", ...names, "-a", ...agents, ...scope, ...policy.install_flags], target) : { ok: false, out: "" };
    const audits = parseAudit(res.out);
    for (const name of names) {
      const folders = skillDirs.map((d) => join(d, name));
      const bundled = join(kit, ".agents", "skills", name);
      const undo = (why) => {
        if (res.ok) run("npx", [...cli, "remove", name, ...scope, "-y"], target);
        for (const f of folders) { rmSync(f, { recursive: true, force: true }); if (previous.has(f)) cpSync(previous.get(f), f, { recursive: true }); }
        console.warn(`! external skill: ${name} - ${previous.size && folders.some((f) => previous.has(f)) ? "kept the earlier version" : "not installed"}: ${why}`);
      };
      const downloaded = res.ok ? folders.find((p) => existsSync(join(p, "SKILL.md"))) : undefined;
      const audit = audits.get(name);
      const blocked = auditBlock(policy, name, pin, audit);
      if (blocked) { undo(`${blocked}. Read the report at https://skills.sh/${source}/${name}; a reviewed exception goes in manifest.json policy.audit_exceptions`); continue; }
      const reviewed = lock[name]?.computedHash;
      if (downloaded && reviewed && skillHash(downloaded) !== reviewed) { undo("the download is not the reviewed version (its content does not match skills-lock.json)"); continue; }
      if (downloaded && !audit && !pin) { undo("the skills CLI showed no audit result and the version is not pinned"); continue; }
      if (!downloaded && !existsSync(bundled)) { undo("download failed and there is no bundled copy; skill-scout will retry"); continue; }
      const copyFrom = downloaded ?? bundled;
      const scan = canScan ? scanSkill(scanner, copyFrom) : null;
      if (scan && scanner.block_severity.includes(scan.maxSeverity)) { undo(`${scanner.tool} found ${scan.maxSeverity} (${scan.detail})`); continue; }
      if (scan && scan.verdict !== "SAFE") console.warn(`! external skill: ${name} - ${scanner.tool} ${scan.verdict} (${scan.detail}); review it before use, or remove with 'npx skills remove ${name}'`);
      if (downloaded && !audit) console.warn(`! external skill: ${name} - the skills CLI showed no audit result (it is skipped when DO_NOT_TRACK is set); relying on the reviewed pin`);
      // Every client folder gets exactly the vetted copy, without files an older version left behind.
      for (const dst of folders) {
        if (dst !== copyFrom) { rmSync(dst, { recursive: true, force: true }); cpSync(copyFrom, dst, { recursive: true }); }
        const prefix = `${ledger.key(dst)}/`;
        for (const k of Object.keys(ledger.files)) if (k.startsWith(prefix)) delete ledger.files[k];
        for (const f of filesIn(dst)) ledger.record(join(dst, f));
      }
      ledger.external[name] = { commit: pin ?? null };
      if (downloaded) console.log(`  external skill: ${name} (${pin ? `pinned ${pin.slice(0, 7)}` : "latest"}${audit ? `, audit ${audit.level}` : ""}${scan?.verdict === "SAFE" ? `, ${scanner.tool} SAFE` : ""})`);
      else console.warn(`! external skill: ${name} - download failed, installed the bundled copy`);
    }
  }
}
