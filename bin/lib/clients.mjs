// Turns the manifest's two client lists (clients: detailed, other_clients: short rows) into one list with every field filled in,
// and finds a client by id, alias, or the name the skills CLI uses. Also finds skill folders of agents the manifest does not know.
// Used by install.mjs and validate.mjs.

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function loadClients({ shared, clients, other_clients: others }) {
  const all = [...clients, ...others.list].map((c) => ({
    ...c,
    // The skills CLI uses the same ids for the short rows; "any" is ours and means the shared folders only.
    skills_cli: c.skills_cli ?? (c.id === "any" ? null : c.id),
    detect: { project: [], home: [], cli: [], ...c.detect },
    skill_dirs: { project: [], global: [], ...c.skill_dirs },
    rules: { project: [], global: [], ...c.rules },
  }));
  // Folders that belong to a known client: ".claude", or ".config/goose" inside a shared parent.
  const owner = (p) => p.replace(/^\$\{\w+:-([^}]*)\}/, "$1").split("/").slice(0, p.startsWith(".config/") || p.includes(":-.config/") ? 2 : 1).join("/");
  const known = new Set(all.flatMap((c) => [...c.detect.project, ...c.detect.home, ...c.skill_dirs.project, ...c.skill_dirs.global, ...[...c.rules.project, ...c.rules.global].map((r) => r.path), c.subagents?.dir, c.hooks?.dir]).filter(Boolean).map(owner));
  known.add(owner(shared.skills));
  const byName = new Map(all.flatMap((c) => [c.id, c.skills_cli, ...(c.aliases ?? [])].filter(Boolean).map((n) => [n, c])));
  return { clients: all, find: (name) => byName.get(name.toLowerCase()), isKnownFolder: (folder) => known.has(folder) };
}

/** Skill folders of any agent under `base`: hidden folders (and ones in .config) whose skills/ holds at least one SKILL.md. Returns [{ folder, skills }]. */
export function skillFolders(base) {
  const hidden = (parent) => {
    try { return readdirSync(join(base, parent), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => (parent ? `${parent}/${e.name}` : e.name)); } catch { return []; } // no such folder, or not readable
  };
  const hasSkill = (dir) => hidden(dir).some((d) => existsSync(join(base, d, "SKILL.md")));
  return [...hidden("").filter((d) => d.startsWith(".")), ...hidden(".config")].filter((d) => hasSkill(`${d}/skills`)).map((folder) => ({ folder, skills: `${folder}/skills` }));
}
