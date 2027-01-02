# opencode-sandbox-kit

Sandbox Kit (v3 workloads) for OpenCode / OpenCode 2 / Claude Code / Mammouth Code / Mistral Vibe / Pi with ctx7 and IntelliJ/Kubernetes/Docker/Browser MCP via the sbx MCP Gateway.
Repo: https://github.com/dboeckli/opencode-sandbox-kit (kanonisch)

Details live in the docs — see the pointers below.

## Harte Regeln (immer befolgen)

1. **Diff-Review:** Nach Änderungen **nur** den Diff als `target/review/changes.patch` erzeugen (`mkdir -p target/review && git diff <base> > target/review/changes.patch`; `<base>` z. B. `master...HEAD`, sonst `git diff`/`git diff HEAD`; `target/` ist gitignored) und diese Datei in IntelliJ öffnen (`mcp-gateway_open_file_in_editor`) — keine Einzeldateien öffnen (der MCP-Server hat kein Diff-Tool; die `.patch` liefert den Diff-View).
2. **Feature Branch:** Vor jeder Änderung einen Branch `feature/<kurzer-text>` anlegen (mit Issue: `feature/<nummer>-<max-4-wörter>`); nie direkt auf `master`/`main` committen oder pushen.
3. **Kein Auto-Commit/-Push:** `git commit`, `git push` und PR-Erstellung nur nach expliziter Zustimmung des Users; vor einem Push den Diff freigeben lassen.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for `dboeckli/opencode-sandbox-kit` and are managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles map to this repo's labels; `needs-triage` maps to `status: needs-assignment` and `ready-for-agent` maps to `status: accepted`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.


## Documentation pointers

- **Architecture**: [docs/architecture/README.md](docs/architecture/README.md) (arc42, Glossary [GLOSSARY.md](GLOSSARY.md), ADRs [docs/adr/README.md](docs/adr/README.md))
- **Operations**: [docs/operations/](docs/operations/) — [Installation](docs/operations/installation.md), [Authentication & Secrets](docs/operations/auth-secrets.md), [Images](docs/operations/images.md), [Testing](docs/operations/testing.md), [Tooling](docs/operations/tooling.md), [Skills](docs/operations/skills.md), [Agent Kits](docs/operations/kits.md), [Host MCP Servers](docs/operations/mcp/README.md), [Git Workflow](docs/operations/git-workflow.md), [Troubleshooting](docs/operations/troubleshooting.md)
- **Stacked kit context**: each kit's `context.md` is staged to `/usr/share/sandbox/kit/<kit>/context.md` (always-loaded profile points there)
