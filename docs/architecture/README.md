# Architecture (arc42)

Architecture documentation for `opencode-sandbox-kit` — a Docker Sandbox Kit (Kit-Spec v3) providing six agent workloads. Structure follows [arc42](https://arc42.org/). Kept compact and link-heavy: facts live in their canonical source, this directory explains how the pieces fit.

Entry points: [README](../../README.md) · [INSTALL](../../INSTALL.md) · [AGENTS](../../AGENTS.md) · [Glossary](../../GLOSSARY.md)

## Chapters

| # | Chapter | Content |
|---|---------|---------|
| 1 | [Introduction and Goals](01-introduction-and-goals.md) | Purpose, quality goals, stakeholders |
| 2 | [Constraints](02-constraints.md) | Technical and organisational constraints |
| 3 | [Context and Scope](03-context-and-scope.md) | System boundaries, external actors and systems |
| 4 | [Solution Strategy](04-solution-strategy.md) | Core approach and key choices |
| 5 | [Building Block View](05-building-block-view.md) | Static decomposition: kits, tooling, tooling scripts, tests, docs |
| 6 | [Runtime View](06-runtime-view.md) | Sandbox creation, lifecycle, startup checks, MCP wiring, credential injection |
| 7 | [Deployment View](07-deployment-view.md) | Images, tags, registry, workflows, secrets binding |
| 8 | [Cross-cutting Concepts](08-cross-cutting-concepts.md) | Permission policy, credential injection, network policy, skills, git identity |
| 9 | [Architecture Decisions](09-architecture-decisions.md) | ADRs and where decisions are recorded |
| 10 | [Quality Requirements](10-quality-requirements.md) | Drift prevention and verification |
| 11 | [Risks and Technical Debt](11-risks-and-technical-debt.md) | Known risks, guardrails vs. boundaries, open debt |
| 12 | [Glossary](12-glossary.md) | Link to the canonical glossary |

## Overview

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

Canonical terminology: [GLOSSARY.md](../../GLOSSARY.md).
