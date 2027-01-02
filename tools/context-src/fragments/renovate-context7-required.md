## Renovate (Context7 required)

This repository manages `.github/renovate.json` — self-hosted Renovate, executed
via `.github/workflows/renovate.yml` on GitHub runners but targeting the
canonical GitHub repo. Dependabot is no longer used.
Whenever you create, edit, or validate this configuration — or change which
tools/ecosystems it covers — ALWAYS fetch the current documentation via
Context7 first (see `context7-tools.md`) and follow it. Do not rely on training
memory; the schema changes.
