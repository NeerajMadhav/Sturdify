# Security

Sturdify installs agent skills, rules, and a git-guard hook. A bad skill or a broken guard can affect every project that uses the kit, so please report security issues privately.

## Supported versions

The current `main` branch is the supported version. Older copies are not patched separately.

## Report a vulnerability

Use GitHub's private vulnerability reporting on this repository: [Report a vulnerability](https://github.com/NeerajMadhav/Sturdify/security/advisories/new).

Do not open a public issue for a vulnerability, a malicious skill, or a secret found in the repo.

Include what you found, how to reproduce it, and the commit or version you tested. You should get an acknowledgement within 7-10 days.

## What belongs here

- The installer writing outside the paths it documents, or running a command it should not
- The git guard allowing a commit, push, or identity change that the rules say it must block
- A bundled or pinned external skill that is malicious, or a pin that no longer matches `skills-lock.json`
- A secret committed in this repository

Issues in a user's own project, or in a third-party skill after it was reviewed and installed, are outside this policy unless the kit itself caused them.
