#!/usr/bin/env node
// Maintainer check: what has moved on since the kit was last reviewed? Needs the network and git; changes nothing.
//   npm run updates
// Reports a newer skills CLI or pinned tool, agents that CLI knows and the manifest does not, and external skills whose own folder changed
// since the pinned commit. Pins never move by themselves: read the diff first (SECURITY.md), then update skills-lock.json.
// Exit 0 = nothing new, 1 = something to review, 2 = a check could not run.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadClients } from "./lib/clients.mjs";
import { run } from "./lib/external.mjs";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const json = (...p) => JSON.parse(readFileSync(join(KIT, ...p), "utf8"));
const manifest = json("skills", "skill-scout", "manifest.json");
const { find } = loadClients(manifest);
const news = [];
const failed = [];
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8" });

const [pkg, pinned] = manifest.policy.skills_cli.split("@");
const latest = run("npm", ["view", pkg, "version"]);
if (!latest.ok) failed.push("could not read the latest skills CLI version from npm");
else if (latest.stdout.trim() !== pinned) news.push(`skills CLI ${latest.stdout.trim()} is out (pinned ${pinned}): policy.skills_cli in manifest.json`);

// Tools the skills run with `npx -y name@version`.
const pins = new Set(["skills/frontend/SKILL.md", "agents/ui-reviewer.md"].flatMap((f) => [...readFileSync(join(KIT, f), "utf8").matchAll(/npx -y ([a-z][\w-]*@\d+\.\d+\.\d+)/g)].map((m) => m[1])));
for (const pin of pins) {
  const [name, version] = pin.split("@");
  const now = run("npm", ["view", name, "version"]);
  if (!now.ok) failed.push(`could not read the latest ${name} version from npm`);
  else if (now.stdout.trim() !== version) news.push(`${name} ${now.stdout.trim()} is out (pinned ${version} in the skills): review its changes before moving the pin`);
}

// The CLI has no command that lists its agents, but it names them all when given one it does not know.
const work = mkdtempSync(join(tmpdir(), "sturdify-updates-"));
try {
  const listing = run("npx", ["-y", `${pkg}@latest`, "add", manifest.core[0].source, "-a", "no-such-agent", "-y"], work).out.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  const ids = /Valid agents: ([^\n]+)/.exec(listing)?.[1].split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  if (!ids.length) failed.push("could not read the agent list from the skills CLI");
  const unknown = ids.filter((id) => !find(id));
  if (unknown.length) news.push(`agents the kit does not list: ${unknown.join(", ")} (add a row to other_clients in manifest.json)`);

  const bySource = Map.groupBy(Object.entries(json("skills-lock.json").skills), ([, s]) => s.source);
  for (const [source, skills] of bySource) {
    const dir = join(work, source.replace("/", "_"));
    if (git(work, "clone", "-q", "--filter=blob:none", "--no-checkout", `https://github.com/${source}`, dir).status !== 0) { failed.push(`could not clone ${source}`); continue; }
    const head = git(dir, "rev-parse", "HEAD").stdout.trim();
    for (const [name, { commit, skillPath }] of skills) {
      const diff = git(dir, "diff", "--shortstat", commit, "HEAD", "--", dirname(skillPath));
      if (diff.status !== 0) failed.push(`${name}: pinned commit ${commit.slice(0, 7)} is not in ${source}`);
      else if (diff.stdout.trim()) news.push(`${name}: ${diff.stdout.trim()} - https://github.com/${source}/compare/${commit.slice(0, 12)}...${head.slice(0, 12)}`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}

for (const line of news) console.log(`  review: ${line}`);
for (const line of failed) console.error(`! ${line}`);
if (!news.length && !failed.length) console.log("Nothing new since the last review.");
process.exitCode = failed.length ? 2 : news.length ? 1 : 0;
