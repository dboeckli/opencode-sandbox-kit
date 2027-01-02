# opencode-sandbox-kit

Sandbox Kit (v3 workloads) for OpenCode / OpenCode 2 / Claude Code / Mammouth Code / Mistral Vibe / Pi with ctx7 and IntelliJ/Kubernetes/Docker/Browser MCP via the sbx MCP Gateway.
Repo: https://github.com/dboeckli/opencode-sandbox-kit (canonical)

Details live in the docs — see the pointers below.

## Hard rules (always follow)

1. **Diff review:** After changes, create **only** the diff as `target/review/changes.patch` (`mkdir -p target/review && git diff <base> > target/review/changes.patch`; `<base>` e.g. `master...HEAD`, otherwise `git diff`/`git diff HEAD`; `target/` is gitignored) and open this file in IntelliJ (`mcp-gateway_open_file_in_editor`) — do not open individual files (the MCP server has no diff tool; the `.patch` provides the diff view).
2. **Feature branch:** Before every change, create a branch `feature/<short-text>` (with issue: `feature/<number>-<max-4-words>`); never commit or push directly to `master`/`main`.
3. **No auto commit/push:** `git commit`, `git push` and PR creation only after explicit user consent; let the user approve the diff before a push.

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
