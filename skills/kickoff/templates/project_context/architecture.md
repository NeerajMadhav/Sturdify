# Architecture

How the system is shaped and why. Decided in stage 3 with **architecture**. Mark unconfirmed items `Draft — confirm in architecture`.

## Shape
<!-- When the product has a server: modular monolith with clear module boundaries, unless a written reason below says otherwise. No server → describe the shape it actually ships. -->

## Components
<!-- Folder tree (code block) first; new files go where it says. Then each module: what it owns (incl. tables), its public interface, what it must not import. -->

## Extension points
<!-- Adapters for external providers, feature flags / kill switches, shared contract location (OpenAPI, tRPC, schema package). -->

## Scale rung
<!-- Current rung (see architecture skill "Production shape", default 1) and the measured trigger for the next rung. -->

## Data & control flow
<!-- How a typical request moves through the system; sync vs async (queues, jobs). -->

## Tenancy model
<!-- How tenant identity is derived (from auth, never client input) and where it is enforced (data layer). -->

## Auth model
<!-- Authentication method/provider; how authorization decisions are made. -->

## AI features
<!-- Only if the product calls models (see ai-features). Eval thresholds and baselines live in ops.md. If the product needs an agent runtime or a user-facing agent UI, record the chosen harness or protocol here after asking. -->

| Feature | Model / provider | Output schema | Latency / cost budget | Failure behavior | Data sent to provider |
|---------|------------------|---------------|-----------------------|------------------|-----------------------|

Harness / UI protocol: none, unless the product needs a ready agent server or a user-facing agent stream and the user said yes.

## Integrations
<!-- External services, what we send/receive, failure behavior. -->

## Decisions
<!-- Date — decision — reason — alternatives rejected. Newest first. -->

## Open questions
<!-- Tag each: blocking | deferred. -->
