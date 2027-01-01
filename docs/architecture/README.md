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

```mermaid
flowchart LR
    Dev["Developer (Windows host)"] -->|sbx run / create| VM["Sandbox MicroVM"]
    subgraph VM
        Agent["Agent (6 kits)"] -->|"MCP"| Curator["MCP curation proxy"]
        Agent -->|"all outbound traffic"| Proxy["Sandbox proxy"]
    end
    Curator -->|"sbx MCP Gateway"| HostMCP["Host MCP servers (IntelliJ, K8s, Docker, Browser)"]
    Proxy -->|"deny-by-default allowlist"| Ext["LLM APIs, GitHub, package registries"]
    Proxy -->|"credential injection"| Ext
```

Canonical terminology: [GLOSSARY.md](../../GLOSSARY.md).
