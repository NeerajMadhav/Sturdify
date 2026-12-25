# Security

Sturdify installs agent skills, rules, and a git-guard hook. A bad skill or a broken guard can affect every project that uses the kit, so please report security issues privately.

## Supported versions

The current `main` branch is the supported version. Older copies are not patched separately.

## Report a vulnerability

Use GitHub's private vulnerability reporting on this repository: [Report a vulnerability](https://github.com/NeerajMadhav/Sturdify/security/advisories/new).

Do not open a public issue for a vulnerability, a malicious skill, or a secret found in the repo.

Include what you found, how to reproduce it, and the commit or version you tested. You should get an acknowledgement within 7-10 days.

## What the kit protects against

A project you downloaded may be hostile, so the installer trusts nothing in it (`test/security.test.mjs` attacks each point):

- A project install writes and deletes only inside the project, also through links. An install record that names a path outside it is refused.
- Programs run by their full path from PATH, never from the project folder. `npx` starts from an empty folder, so the project's `.npmrc` and `node_modules` cannot replace the skills CLI. The project's git config cannot start a program.
- External skills come from a pinned commit, pass the audit gate, and must match the content hash in `skills-lock.json`; anything else is removed.
- CI actions are pinned to commits and get read-only access.

Limits: the git guard is a backstop for an agent's mistakes, not a sandbox against someone trying to get past it. Project files such as `AGENTS.md` are instructions your agent reads, so review them before you open an untrusted project. Your home folder is trusted: `--global` follows your own links.

## What belongs here

- The installer writing or deleting outside the paths it documents, or running a command it should not
- The git guard allowing a commit, push, or identity change that the rules say it must block
- A bundled or pinned external skill that is malicious, or a pin that no longer matches `skills-lock.json`
- An external skill installed although its security audit is at a blocked level and no exception is recorded
- A secret committed in this repository

Issues in a user's own project, or in a third-party skill after it was reviewed and installed, are outside this policy unless the kit itself caused them.
