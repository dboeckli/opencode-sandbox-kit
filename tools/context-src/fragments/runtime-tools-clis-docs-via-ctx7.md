## Runtime tools / CLIs (docs via ctx7)

Docs for other installed runtime tools:
- **Node.js** — `/nodejs/node` (runtime, `node`, `npm exec`/`npx`)
- **npm** — `/npm/cli` (package manager)
- **Git** — `/git/htmldocs` (version control)
- **jq** — `/jqlang/jq` (JSON processor)
- **Renovate** — `/renovatebot/renovate` (dependency updates; inkl. `renovate-config-validator` — Config validieren: `renovate-config-validator .github/renovate.json`)

> **`npm_config_bin_links` ist bereits global gesetzt** (`spec.yaml` → `environment.variables`, Wert `false`).
> Kein `export npm_config_bin_links=...` vor npm- oder Build-Kommandos nötig — die Variable steht schon in der
> Umgebung; ein erneutes Exportieren ist redundant.
