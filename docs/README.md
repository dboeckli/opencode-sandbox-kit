# Documentation Map

Overview of all documentation and how the pieces relate. Entry point for navigating the
repository docs; canonical facts live in one doc and are linked from the others.

## Map

```text
                                   ┌──────────────────────────────────────┐
                                   │ Entry points                         │
                                   │  README.md        (quickstart)       │
                                   │  AGENTS.md        (repo/agent rules) │
                                   │  CONTRIBUTING.md  (issue/PR flow)    │
                                   │  GLOSSARY.md      (domain terms)     │
                                   └──────────────────┬───────────────────┘
                                                      │
                  ┌───────────────────────────────────┼───────────────────────────────────┐
                  ▼                                   ▼                                   ▼
      ┌────────────────────────────┐      ┌────────────────────────────┐      ┌────────────────────────┐
      │ docs/architecture/         │◀────▶│ docs/operations/           │◀────▶│ docs/agents/ + docs/adr│
      │ arc42 chapters 01..12      │      │ task runbooks & references │      │ skill setup, triage,   │
      │ "why & how the pieces fit" │      │ "how to install/run/operate"│      │ decisions (ADR-0001)   │
      └─────────────┬──────────────┘      └─────────────┬──────────────┘      └───────────┬────────────┘
                    │                                   │                                 │
                    └─────────────────┬─────────────────┘                                 │
                                      ▼                                                   │
      ┌─────────────────────────────────────────────────────────────────┐                 │
      │ Canonical fact sources (one canonical doc per fact domain)      │◀────────────────┘
      │  kits.md            auth-secrets.md       tooling.md            │
      │  images.md          testing.md            startup-checks.md     │
      │  mcp/*.md + tools/mcp-curator/permissions.yaml                  │
      │  installation.md / prerequisites.md / troubleshooting.md        │
      └───────────────┬─────────────────────────────────────────────────┘
                      │ generators + offline drift checks
                      ▼
      ┌─────────────────────────────────────────────────────────────────┐
      │ Generated artifacts (do not hand-edit)                          │
      │  permissions configs (6 kits) + mcp-policy.json + report        │
      │  network-policy.md (6 bundles) · context.md (6 kits)            │
      │  sbx-cli.md (6 bundles)                                         │
      └─────────────────────────────────────────────────────────────────┘

  Generator / checker wiring:
    tools/mcp-curator/gen-mcp-permissions.py    permissions.yaml → agent configs + report
    tools/gen-network-policy-md.py              kit descriptors  → network-policy.md
    tools/gen-kit-context.py + tools/context-src/  fragments + deltas → context.md
    local-test/regenerate-sbx-doc.py            pinned sbx binary → sbx-cli.md
    local-test/local-test-kits.py               validates + drift-checks everything (offline)
```

## Reading paths

- **First time / setup**: `README.md` → [Installation](operations/installation.md) → [Prerequisites](operations/prerequisites.md) → [Authentication and Secrets](operations/auth-secrets.md) → [Troubleshooting](operations/troubleshooting.md).
- **Using a kit**: [Agent Kits](operations/kits.md) → [Docker Hub images](operations/dockerhub-images.md) (start commands) → [Images and Versions](operations/images.md) → [Host MCP Servers](operations/mcp/README.md).
- **Developing / testing**: [Development](operations/development.md) → [Testing](operations/testing.md) → [Tooling](operations/tooling.md) → [AGENTS.md](../AGENTS.md) / [CONTRIBUTING.md](../CONTRIBUTING.md).
- **Architecture**: [Architecture](architecture/README.md) (arc42) → [ADR directory](adr/README.md) → [GLOSSARY.md](../GLOSSARY.md).
- **Agent skills**: [docs/agents/](agents/) (issue tracker, triage labels, domain docs).

## Canonical sources

| Fact domain | Canonical doc |
|-------------|---------------|
| Kit matrix / config paths | [kits.md](operations/kits.md) |
| Secrets / credential registration | [auth-secrets.md](operations/auth-secrets.md) |
| Tools / install paths / versions | [tooling.md](operations/tooling.md) |
| Images / tags / workflows | [images.md](operations/images.md) |
| Run configs / test commands | [testing.md](operations/testing.md) |
| Startup checks | [startup-checks.md](operations/startup-checks.md) |
| MCP servers / permissions / IntelliJ port | [mcp/README.md](operations/mcp/README.md), [permissions.md](operations/mcp/permissions.md), [intellij-mcp-port.md](operations/mcp/intellij-mcp-port.md), [permissions.yaml](../tools/mcp-curator/permissions.yaml) |

## Doc index

### Entry points (repo root)

- [README.md](../README.md) — quickstart, architecture overview, documentation links
- [AGENTS.md](../AGENTS.md) — repository rules and documentation pointers
- [CONTRIBUTING.md](../CONTRIBUTING.md) — issue-first flow, branches, commits, PRs
- [GLOSSARY.md](../GLOSSARY.md) — canonical domain terms

### Architecture (`docs/architecture/`, arc42)

- [README.md](architecture/README.md) — overview, chapter index, curation proxy summary
- [01 Introduction and Goals](architecture/01-introduction-and-goals.md)
- [02 Constraints](architecture/02-constraints.md)
- [03 Context and Scope](architecture/03-context-and-scope.md)
- [04 Solution Strategy](architecture/04-solution-strategy.md)
- [05 Building Block View](architecture/05-building-block-view.md)
- [06 Runtime View](architecture/06-runtime-view.md)
- [07 Deployment View](architecture/07-deployment-view.md)
- [08 Cross-cutting Concepts](architecture/08-cross-cutting-concepts.md)
- [09 Architecture Decisions](architecture/09-architecture-decisions.md)
- [10 Quality Requirements](architecture/10-quality-requirements.md)
- [11 Risks and Technical Debt](architecture/11-risks-and-technical-debt.md)
- [12 Glossary](architecture/12-glossary.md)

### Decisions (`docs/adr/`)

- [ADR directory](adr/README.md)
- [ADR-0001: Kit context from shared fragments](adr/0001-kit-context-from-shared-fragments.md)

### Operations (`docs/operations/`)

- **Install / run**: [installation.md](operations/installation.md), [prerequisites.md](operations/prerequisites.md), [auth-secrets.md](operations/auth-secrets.md), [dockerhub-images.md](operations/dockerhub-images.md), [troubleshooting.md](operations/troubleshooting.md)
- **Reference**: [kits.md](operations/kits.md), [images.md](operations/images.md), [tooling.md](operations/tooling.md), [startup-checks.md](operations/startup-checks.md), [pi-agent.md](operations/pi-agent.md), [skills.md](operations/skills.md), [references.md](operations/references.md)
- **Develop / test / maintain**: [development.md](operations/development.md), [testing.md](operations/testing.md), [git-workflow.md](operations/git-workflow.md), [debugging-analysis-logging.md](operations/debugging-analysis-logging.md), [docker-disk-cleanup.md](operations/docker-disk-cleanup.md), [session-start-hook-fix.md](operations/session-start-hook-fix.md)
- **MCP** (`docs/operations/mcp/`): [README.md](operations/mcp/README.md) (gateway, registration, permission model), [kubernetes-mcp-server.md](operations/mcp/kubernetes-mcp-server.md), [docker-mcp-server.md](operations/mcp/docker-mcp-server.md), [browser-mcp-server.md](operations/mcp/browser-mcp-server.md), [intellij-mcp-port.md](operations/mcp/intellij-mcp-port.md), [permissions.md](operations/mcp/permissions.md), [mcp-gateway-security.md](operations/mcp/mcp-gateway-security.md), [permissions-report.md](operations/mcp/permissions-report.md) (generated)

### Engineering skills (`docs/agents/`)

- [issue-tracker.md](agents/issue-tracker.md) — GitHub issue conventions (sub-issues, blocking edges)
- [triage-labels.md](agents/triage-labels.md) — canonical triage roles vs repo labels
- [domain.md](agents/domain.md) — glossary/ADR usage for engineering skills

### Generated at runtime (per kit, not hand-edited)

- `*/context.md` — Agent-Context staged via `agent-context@1` (source: `tools/context-src/`, drift check `gen-kit-context.py --check`)
- `*/files/home/**/network-policy.md` — from descriptors (`tools/gen-network-policy-md.py`)
- `*/files/home/sbx-cli.md` — pinned sbx CLI reference (`local-test/regenerate-sbx-doc.py`)
- Generated agent permission configs + `tools/mcp-curator/mcp-policy.json` + [permissions-report.md](operations/mcp/permissions-report.md) (`tools/mcp-curator/gen-mcp-permissions.py`)
