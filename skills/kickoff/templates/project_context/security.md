# Security

Roles, permissions, and how secrets and sensitive data are handled. Reviewed with **security-review**.

## Access matrix

Deny by default: an action not listed is not allowed. Role columns are the roles in `product.md`. Kickoff and adopt write those columns. Cell = allow (own | tenant | all) or deny. Each deny cell needs a test. No user accounts → `n/a — no user accounts`.

| Action / resource | roles from product.md | Deny tests |
|-------------------|-----------------------|------------|

## Authentication
<!-- Provider/method, session or token lifetime, password and MFA rules. -->

## Secrets
<!-- Where secrets live per environment; who can read them; rotation. Never paste secret values here. -->

## Threats to watch
<!-- Product-specific risks: e.g. cross-tenant access, payment fraud, file upload abuse. -->

## Review log
<!-- Date — scope — verdict — open findings. -->
