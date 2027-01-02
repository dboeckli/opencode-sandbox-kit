# Architecture (arc42)

Architecture documentation for `opencode-sandbox-kit` — a Docker Sandbox Kit (Kit-Spec v3) providing six agent workloads. Structure follows [arc42](https://arc42.org/). Kept compact and link-heavy: facts live in their canonical source, this directory explains how the pieces fit.

Entry points: [README](../../README.md) · [Installation](../operations/installation.md) · [AGENTS](../../AGENTS.md) · [Glossary](../../GLOSSARY.md)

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

The agent does **not** talk to the sbx MCP Gateway directly; it talks to the **curation proxy** inside the sandbox. The proxy advertises only curated tool schemas, loads groups on demand (`curator_enable_group`) or releases them again (`curator_disable_group`), and enforces `permissions.yaml` (allow/ask/deny). Introspection (`curator_status`, `curator_list_groups`), traceability (`curator_explain_tool`), catalog refresh (`curator_refresh`) and search (`curator_search_tools`) are meta-tools.

| Profile | Tools | Behavior |
|---------|------:|----------|
| **default** (always on) | core/nav ≈ 22, curator | directly in the agent's tool menu |
| **lazy** | debugger, db, inspections, k8s, docker (core/read-only), docker-compose, docker-buildx, docker-write, browser | only after `curator_enable_group(name)` (via `notifications/tools/list_changed`), released again with `curator_disable_group(name)` |
| **never** | notebook, coverage, chrome, profiler, observability, gateway-meta | never offered |

`permissions.yaml` is the single source: `tools/mcp-curator/gen-mcp-permissions.py` generates the agent configs **and** `tools/mcp-curator/mcp-policy.json` (proxy catalog/policy) — one choke point, drift-checked with `--check`. The proxy is an **agent guardrail, not a network/sandbox boundary** (Issue #229): the gateway remains directly reachable.

Diagram: [README — Architecture overview](../../README.md#architecture-overview).

Canonical terminology: [GLOSSARY.md](../../GLOSSARY.md).
