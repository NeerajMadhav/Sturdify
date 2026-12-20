# Backend

How the server side is built. Owned by **backend** and **api-design**. Only needed if the product has a backend. Tenancy and auth → `architecture.md`; schema → `data.md`; commands and env vars → `ops.md`; secrets and permissions → `security.md`. The exact contract lives in code (OpenAPI, tRPC, or schema package); this file holds the conventions.

## Stack & layers
<!-- Framework, runtime, layer order (e.g. handler → service → repository), where input validation runs. -->

## API conventions
<!-- Base path and versioning, error shape (one example), pagination style, auth header, idempotency key, contract location. -->

## Background jobs

| Job | Trigger | Retry / backoff | Idempotent | Failure goes to |
|-----|---------|-----------------|------------|-----------------|

## Caching

| What | Where | TTL | Invalidated by |
|------|-------|-----|----------------|

## Rate limits

| Endpoint / action | Limit | Scope (IP / user / tenant) |
|-------------------|-------|----------------------------|
