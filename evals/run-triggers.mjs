#!/usr/bin/env node
// Checks that the skill descriptions make a model pick the right skill, using evals/triggers.json.
// One model call covers every prompt: it sees only names and descriptions, which is all a client shows before loading a skill.
// Uses the CLI you are signed in to, so it spends a little of your own usage. It does not test how a client ranks or cuts the list.
// Usage: node evals/run-triggers.mjs [--model <id>] [--cli <path>] 
//        node evals/run-triggers.mjs --print > prompt.txt      any other model: give it this prompt, save its reply,
//        node evals/run-triggers.mjs --reply reply.txt         then score the saved reply

import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const option = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : process.argv[i + 1]; };
const { cases, min_accuracy: minimum } = JSON.parse(readFileSync(join(KIT, "evals", "triggers.json"), "utf8"));

const skills = readdirSync(join(KIT, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap(({ name }) => {
  const head = readFileSync(join(KIT, "skills", name, "SKILL.md"), "utf8").replace(/\r\n/g, "\n").split("\n---\n")[0];
  if (/^disable-model-invocation: true$/m.test(head)) return []; // clients never show these to the model
  return [`- ${name}: ${head.match(/description: >\n((?: {2}.*(?:\n|$))+)/)[1].replace(/\s+/g, " ").trim()}`];
});
const prompt = `You are a coding agent. These skills are available:\n${skills.join("\n")}\n\nFor each user message below, name the one skill you would load first, or "none" if no skill fits.\nReply with only a JSON object that maps each number to a name, for example {"1":"debug"}.\n\n${cases.map((c, i) => `${i + 1}. ${c.prompt}`).join("\n")}`;
if (process.argv.includes("--print")) { console.log(prompt); process.exit(0); }

// Run outside any project, so its rules files cannot influence the choice.
function askCli() {
  const r = spawnSync(option("--cli", "claude"), ["-p", "--model", option("--model", "haiku")], { input: prompt, encoding: "utf8", cwd: tmpdir() });
  if (r.error || r.status !== 0) { console.error(`Could not run the CLI: ${r.error?.message ?? (r.stderr || r.stdout).trim()}`); process.exit(2); }
  return r.stdout;
}
const saved = option("--reply", null);
const text = saved ? readFileSync(saved, "utf8") : askCli();
const reply = text.match(/\{[\s\S]*\}/)?.[0];
if (!reply) { console.error(`No JSON in the reply: ${text.slice(0, 300)}`); process.exit(2); }
const picked = JSON.parse(reply);
const missed = cases.map((c, i) => ({ ...c, got: picked[i + 1] ?? "(no answer)" })).filter((c) => !c.expect.includes(c.got));
for (const m of missed) console.log(`  MISS: "${m.prompt}" -> ${m.got}, expected ${m.expect.join(" or ")}`);
const accuracy = 1 - missed.length / cases.length;
console.log(`${cases.length - missed.length}/${cases.length} prompts picked the right skill (${(accuracy * 100).toFixed(0)}%, minimum ${minimum * 100}%)`);
process.exit(accuracy >= minimum ? 0 : 1);
