# opencode-sandbox-kit

[![Validate Kit](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/validate.yml/badge.svg)](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/validate.yml)
[![Kit e2e](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/e2e.yml/badge.svg)](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Canonical repository: [GitHub](https://github.com/dboeckli/opencode-sandbox-kit).** Please use
> GitHub for issues, pull requests and releases.

Docker Sandbox Kit for OpenCode / Mammouth Code / Claude Code / Mistral Vibe / Pi (Kit-Spec v3), tailored to the Spring Boot ecosystem — ctx7 plus IntelliJ/Kubernetes/Host-Docker/Browser MCP via the sbx MCP Gateway, with pre-baked Java/Maven build tooling.

Enthält zusätzlich dedizierte Agent-Kits:

- **Mammouth Code** — `mammouth-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-mammouth`, Entrypoint `mammouth-entrypoint` (seedet die Model-Picker-Favoriten, dann `exec mammouth`).
- **Mistral Vibe** — `mistral-vibe-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes gepinntes Image, Entrypoint `vibe --agent auto-approve`.
- **OpenCode v3** — `opencode-v3-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-opencode` (baut auf `docker.io/sbx/shell-docker-image` auf, OpenCode-CLI via npm `opencode-ai` auf 1.x gepinnt).
- **OpenCode 2** — `opencode2-v3-agent/` (**Kit-Spec v3**, `kind: workload`, Issue #266), eigenes Image `docker.io/domboeckli/sbx-opencode2` (baut auf `docker.io/sbx/shell-docker-image` auf, OpenCode-2-CLI via npm `@opencode/cli` auf 2.x gepinnt; V2-Plugin-API + `cli.json`).
- **Claude Code v3** — `claude-v3-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-claude` (baut auf `docker.io/sbx/shell-docker-image` auf, Claude-CLI via npm `@anthropic-ai/claude-code` gepinnt).
- **Pi Coding Agent** — `pi-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes gepinntes Image `docker.io/domboeckli/sbx-pi-agent`, Entrypoint `pi`; identisches Tooling wie die anderen Kits, MCP-Gateway direkt in `~/.pi/agent/mcp.json`, Read-only-Guard als Pi-Extension.

> **Setup-Anleitung:** [`INSTALL.md`](INSTALL.md) — Voraussetzungen, Docker-Desktop-Setup, IntelliJ MCP, Secrets (`sbx secret set`), Verifikation.


> **Troubleshooting & Caveats:** [`docs/operations/troubleshooting.md`](docs/operations/troubleshooting.md) — KVM/WSL2, IntelliJ-MCP, Mistral-Rate-Limits, Kit-Spec v3, Skills.


## Architecture overview

Der Agent spricht **nicht** direkt mit dem sbx MCP Gateway, sondern mit dem
**Curation-Proxy** in der Sandbox. Der Proxy bewirbt nur die kuratierten
Tool-Schemas, lädt Gruppen on demand (`curator_enable_group`) bzw. gibt sie wieder
frei (`curator_disable_group`) und erzwingt `permissions.yaml` (allow/ask/deny).
Introspektion (`curator_status`, `curator_list_groups`), Nachvollziehbarkeit
(`curator_explain_tool`), Katalog-Refresh (`curator_refresh`) und Suche
(`curator_search_tools`) sind Meta-Tools. 

```mermaid
flowchart LR
    subgraph SB["Sandbox (MicroVM)"]
        Agent["🤖 Agent\nOpenCode · OpenCode 2 · Claude\nMammouth · Vibe · Pi"]
        Curator["🧭 MCP Curation Proxy\n127.0.0.1:7337\n• default / lazy / never\n• allow / ask / deny"]
        Policy["📜 mcp-policy.json"]
        Agent -->|"MCP (Streamable HTTP)"| Curator
        Policy -.->|"Katalog + Policy"| Curator
    end

    subgraph HW["Host (Windows, via sbx MCP Gateway)"]
        GW["🚪 sbx MCP Gateway\nmcp-gateway.docker.internal/mcp"]
        IDEA["🧠 IntelliJ MCP"]
        K8S["☸️ Kubernetes MCP"]
        DOCK["🐳 Docker MCP"]
        BROWSER["🌐 Browser MCP\n(Playwright · Firefox)"]
        GW --> IDEA
        GW --> K8S
        GW --> DOCK
        GW --> BROWSER
    end

    Curator -->|"tools/list · tools/call"| GW

    Src["📜 permissions.yaml\n(Single Source of Truth)"] -->|"gen-mcp-permissions.py"| Policy
    Src -->|"generiert"| Agent
```

| Profile | Tools | Verhalten |
|--------|------:|-----------|
| **default** (always on) | core/nav ≈ 22, curator | directly in the agent's tool menu |
| **lazy** | debugger, db, inspections, k8s, docker (Kern/read-only), docker-compose, docker-buildx, docker-write, browser | only after `curator_enable_group(name)` (via `notifications/tools/list_changed`), released again with `curator_disable_group(name)` |
| **never** | notebook, coverage, chrome, profiler, observability, gateway-meta | never offered |

`permissions.yaml` ist die einzige Quelle: `tools/gen-mcp-permissions.py` erzeugt
daraus die Agent-Configs **und** `tools/mcp-policy.json` (Proxy-Katalog/Policy) —
ein Choke-Point, drift-geprüft mit `--check`. Der Proxy ist eine
**Agent-Guardrail, keine Netz-/Sandbox-Grenze** (Issue #229): das Gateway bleibt
direkt erreichbar.

## Quickstart

### Sandbox starten (Release-Images)

Alle sechs Kits sind v3-Workloads und starten direkt per Image-Ref (`docker.io/domboeckli/sbx-<name>:<tag>`) — die früheren Kit-Configs per `git+…` sind entfallen. Einmalig `kit.allowedSources` freigeben, damit die Registry-Images bezogen werden dürfen (siehe [Installation, Schritt 4](docs/operations/installation.md#4-kit-quellen-freigeben-remote-git-kits)). `latest` ist der bewegliche master-Publish — für reproduzierbare Läufe den Pin-Tag verwenden.

Ins Projekt wechseln (wird als Workspace gemountet):

```powershell
cd C:\development\projects\mein-projekt
```

**OpenCode v3** (v3-Workload, Release-Image):

```powershell
sbx run docker.io/domboeckli/sbx-opencode:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**OpenCode 2** (v3-Workload, Release-Image, Issue #266):

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Claude Code v3** (v3-Workload, Release-Image):

```powershell
sbx run docker.io/domboeckli/sbx-claude:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mammouth Code** (v3-Workload, Release-Image):

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mistral Vibe** (v3-Workload, Release-Image):

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Pi Coding Agent** (v3-Workload, Release-Image):

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

> **Kit-Entwicklung** (eigene Kit-Änderungen testen: `:local`-Images, Verzeichnis-Builds, Run-Configs): [docs/operations/development.md](docs/operations/development.md).

## Documentation

- [Architecture (arc42)](docs/architecture/README.md)
- [Installation](docs/operations/installation.md) · [Development](docs/operations/development.md) · [Prerequisites](docs/operations/prerequisites.md) · [Authentication & Secrets](docs/operations/auth-secrets.md)
- [Images & Versions](docs/operations/images.md) · [Testing](docs/operations/testing.md) · [Tooling](docs/operations/tooling.md) · [Skills](docs/operations/skills.md)
- [Agent Kits](docs/operations/kits.md) · [Host MCP Servers](docs/operations/mcp/README.md) · [Startup Checks](docs/operations/startup-checks.md)
- [Git Workflow](docs/operations/git-workflow.md) · [Troubleshooting](docs/operations/troubleshooting.md) · [References](docs/operations/references.md)
- [Glossary](GLOSSARY.md) · [ADR directory](docs/adr/README.md)
