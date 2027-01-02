## Runtime tools / CLIs (docs via ctx7)

Docs for other installed runtime tools:
- **Node.js** — `/nodejs/node` (runtime, `node`, `npm exec`/`npx`)
- **npm** — `/npm/cli` (package manager)
- **Git** — `/git/htmldocs` (version control)
- **jq** — `/jqlang/jq` (JSON processor)
- **Renovate** — `/renovatebot/renovate` (dependency updates; incl. `renovate-config-validator` — validate config: `renovate-config-validator .github/renovate.json`)

> **`npm_config_bin_links` is already set globally** (`spec.yaml` → `environment.variables`, value `false`).
> No `export npm_config_bin_links=...` needed before npm or build commands — the variable is already in the
> environment; exporting it again is redundant.
