// Claude Code plugin only: puts the always-on rules (templates/AGENTS.block.md) into the session, because a plugin
// cannot write a CLAUDE.md. Installer users get the same text from their rules file instead.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const rules = readFileSync(at("../templates/AGENTS.block.md"), "utf8").trim();
process.stdout.write(`${rules}\n\nSturdify runs as a plugin here: \`GLOBAL.md\` and \`PLAYBOOK.md\` are in ${at("../skills/")}, and its skills are listed as \`sturdify:<name>\`.\n`);
