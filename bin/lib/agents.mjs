// Converts the kit's subagent files (agents/*.md, Claude Code format) to each client's own format.
// No model is ever named: every agent runs on what the user picked, and the main agent chooses per task (PLAYBOOK.md, Choosing a model).
// `tools` without Write/Edit marks an agent that must not change files; clients express that differently.

/** Splits an agent file into its frontmatter fields and prompt body. */
export function parseAgent(text) {
  const [, head, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text) ?? [];
  if (!head) throw new Error("agent file has no frontmatter");
  const fields = Object.fromEntries(head.split(/\r?\n/).map((l) => /^([\w-]+):\s*(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
  return { ...fields, body: body.trim(), readonly: Boolean(fields.tools) && !/\b(Write|Edit)\b/.test(fields.tools) };
}

// For clients where read-only cannot be enforced in the agent file.
const NO_EDITS = "Do not create, edit, or delete project files.";

export const AGENT_FORMATS = {
  claude: { ext: ".md", render: (text) => text },
  // Cursor / Grok Build desktop: `readonly` replaces the tool list; it has no per-agent skill preload.
  cursor: {
    ext: ".md",
    render: (text) => {
      const a = parseAgent(text);
      return `---\nname: ${a.name}\ndescription: ${a.description}\nmodel: ${a.model}\n${a.readonly ? "readonly: true\n" : ""}---\n\n${a.body}\n`;
    },
  },
  // Codex: one TOML file per agent. Its sandbox comes from the parent session, so "read-only" is an instruction here.
  codex: {
    ext: ".toml",
    render: (text) => {
      const a = parseAgent(text);
      const instructions = `${a.body}${a.readonly ? `\n\n${NO_EDITS}` : ""}`;
      return `name = ${JSON.stringify(a.name)}\ndescription = ${JSON.stringify(a.description)}\ndeveloper_instructions = """\n${instructions.replace(/\\/g, "\\\\").replace(/"""/g, '""\\"')}\n"""\n`;
    },
  },
  // GitHub Copilot accepts Claude Code's tool names as aliases, so the list carries over; no model is set, which leaves the choice to Copilot.
  copilot: {
    ext: ".agent.md",
    render: (text) => {
      const a = parseAgent(text);
      return `---\nname: ${a.name}\ndescription: ${a.description}\n${a.tools ? `tools: [${a.tools.split(/,\s*/).map((t) => `"${t}"`).join(", ")}]\n` : ""}---\n\n${a.body}\n`;
    },
  },
  // OpenCode: everything is allowed unless denied. Uses the `permission` key on purpose: released 1.x ignores V2's `permissions`,
  // which would silently drop the read-only limit, while V2 still converts `permission`.
  opencode: {
    ext: ".md",
    render: (text) => {
      const a = parseAgent(text);
      const denied = a.readonly ? ["edit", ...(/\bBash\b/.test(a.tools) ? [] : ["bash"])] : [];
      const rules = denied.map((tool) => `  ${tool}: deny\n`).join("");
      return `---\nname: ${a.name}\ndescription: ${a.description}\nmode: subagent\n${rules ? `permission:\n${rules}` : ""}---\n\n${a.body}\n`;
    },
  },
  gemini: {
    ext: ".md",
    render: (text) => {
      const a = parseAgent(text);
      const names = { Read: ["read_file", "read_many_files"], Grep: ["grep_search"], Glob: ["glob", "list_directory"], Bash: ["run_shell_command"], WebSearch: ["google_web_search"], WebFetch: ["web_fetch"] };
      return `---\nname: ${a.name}\ndescription: ${a.description}\n${a.tools ? `tools: [${a.tools.split(/,\s*/).flatMap((t) => names[t]).join(", ")}]\n` : ""}---\n\n${a.body}\n`;
    },
  },
  // Antigravity warns that a wrong tool name can hang a subagent and does not document its search tools, so no tool list is set.
  antigravity: {
    ext: ".md",
    render: (text) => {
      const a = parseAgent(text);
      return `---\nname: ${a.name}\ndescription: ${a.description}\nmodel: ${a.model}\n---\n\n${a.body}${a.readonly ? `\n\n${NO_EDITS}` : ""}\n`;
    },
  },
};
