// Stack detection in single projects and monorepos.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { matches, readProject } from "../bin/lib/detect.mjs";
import { KIT, put, sandbox } from "./helpers.mjs";

const MANIFEST = JSON.parse(readFileSync(join(KIT, "skills", "skill-scout", "manifest.json"), "utf8"));
const read = (t, files) => { const { project } = sandbox(t); put(project, files); return readProject(project, MANIFEST); };

test("monorepo: dependencies of nested packages count", (t) => {
  const { signals, screens } = read(t, { "package.json": { workspaces: ["apps/*"] }, "apps/web/package.json": { dependencies: { next: "15" } }, "services/api/requirements-dev.txt": "psycopg[binary]==3.1\n# react\n" });
  assert.ok(signals.has("next") && signals.has("psycopg") && !signals.has("react"));
  assert.equal(screens, true);
});
test("pyproject: inline and multi-line arrays, groups, Poetry; keywords ignored", (t) => {
  const { signals } = read(t, {
    "a/pyproject.toml": '[project]\nname = "x"\nkeywords = ["supabase"]\nclassifiers = ["react"]\ndependencies = ["asyncpg>=0.29", "uvicorn[standard]"]\n',
    "b/pyproject.toml": '[project]\ndependencies = [\n  # "redis",\n  "psycopg2-binary",\n]\n[project.optional-dependencies]\ndev = ["pytest"]\n',
    "c/pyproject.toml": '[tool.poetry.dependencies]\npython = "^3.12"\nfastapi = "^0.110"\nsqlalchemy = { version = "2", extras = ["asyncio"] }\n',
  });
  for (const s of ["asyncpg", "uvicorn", "psycopg2-binary", "pytest", "fastapi", "sqlalchemy"]) assert.ok(signals.has(s), s);
  for (const s of ["supabase", "react", "redis"]) assert.ok(!signals.has(s), s);
});
test("installed tools and packages are not the product", (t) => {
  const { signals, screens } = read(t, { "node_modules/react/package.json": { dependencies: { react: "1" } }, ".agents/skills/x/a.tsx": "x", "main.go": "x" });
  assert.ok(!signals.has("react"));
  assert.equal(screens, false);
});
test("every language in stack_files: Postgres is found, a lookalike is not", (t) => {
  const { conditional } = MANIFEST;
  const postgres = conditional.find((c) => c.skill === "supabase-postgres-best-practices").signals;
  const files = {
    "composer.json": { require: { "ext-json": "*", postgres: "1" } }, "go.mod": "module x\n\nrequire (\n\tgithub.com/jackc/pgx/v5 v5.5.0\n)\n", "Cargo.toml": '[package]\nname = "x"\n[dependencies]\ntokio-postgres = "0.7"\n',
    Gemfile: 'source "x"\ngem "pg", "~> 1"\n', "pom.xml": "<dependency><groupId>org.postgresql</groupId><artifactId>postgresql</artifactId></dependency>", "build.gradle.kts": 'implementation("org.postgresql:postgresql:42.7")',
    "App.csproj": '<PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="8" />', "mix.exs": 'defp deps, do: [{:postgrex, ">= 0.0.0"}]', "compose.yaml": "services:\n  db:\n    image: docker.io/library/postgres:16\n", Pipfile: '[packages]\npsycopg2 = "*"\n',
  };
  for (const [name, content] of Object.entries(files)) {
    const { signals } = read(t, { [`svc/${name}`]: content });
    assert.ok(postgres.some((s) => [...signals].some((x) => matches(x, s))), `${name}: ${[...signals]}`);
  }
  // ReactPHP, a folder called react-app, and a module path are not React.
  const { signals, screens } = read(t, { "composer.json": { require: { "react/http": "1" } }, "react-app/main.go": "x", "go.mod": "module example.com/react\n" });
  assert.ok(!screens, [...signals].join());
});
test("what the project's .gitignore excludes is not the product", (t) => {
  const { project } = sandbox(t);
  put(project, { ".gitignore": "generated/\n", "generated/index.html": "x", "main.go": "x" });
  assert.equal(readProject(project, MANIFEST).screens, true, "not a repo: the ignore file does not apply");
  execFileSync("git", ["init", "-q"], { cwd: project });
  assert.equal(readProject(project, MANIFEST).screens, false);
  put(project, { "views/home.blade.php": "x" });
  assert.equal(readProject(project, MANIFEST).screens, true, "untracked files count");
});
test("reads files saved by Windows PowerShell (UTF-16, byte-order mark)", (t) => {
  const { project } = sandbox(t);
  put(project, { "web/package.json": '\uFEFF{"dependencies":{"react":"1"}}' });
  writeFileSync(join(project, "requirements.txt"), Buffer.from("\uFEFFfastapi==1\r\npsycopg==3\r\n", "utf16le"));
  const { signals } = readProject(project, MANIFEST);
  for (const s of ["react", "fastapi", "psycopg"]) assert.ok(signals.has(s), s);
});
test("matches variants but not lookalikes", () => {
  assert.ok(matches("psycopg2-binary", "psycopg"));
  assert.ok(!matches("reactor", "react"));
});
