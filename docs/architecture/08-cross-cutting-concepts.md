# 8. Cross-cutting Concepts

## Permission policy (single source)

- Canonical policy: [permissions.yaml](../../permissions.yaml) — agent-neutral tool globs, `default: deny`, last matching rule wins.
- Generator: [tools/gen-mcp-permissions.py](../../tools/gen-mcp-permissions.py) `--generate` writes the six agent configs, [tools/mcp-policy.json](../../tools/mcp-policy.json) and the effective deny report [docs/operations/mcp/permissions-report.md](../operations/mcp/permissions-report.md); `--check` (run by `--validate-only` and CI drift job) fails on drift.
- Tool inventory: [tools/mcp-tools.json](../../tools/mcp-tools.json) (gateway snapshot) feeds expansion and the deny report.
- No per-agent deviation and no run-config restriction; K8s/Docker/IDE write/exec tools are `ask` for prompting agents and `deny` for Vibe/Pi; `configuration_view` is denied.
- Runtime guardrails: OpenCode-family permission rules, OpenCode 2 native permission array, Claude allow/ask/deny, Vibe pre-tool hook, Pi extension guard.

## Credential injection (`proxy-managed`)

Kit-declared `credentials[]` in descriptors set placeholder env vars (`proxy-managed`) and `inject` rules (domain + scheme). The sandbox proxy substitutes the real secret for requests to those domains. Examples: API keys (`ANTHROPIC_API_KEY`, `MISTRAL_API_KEY`, `MAMMOUTH_API_KEY`, `ZAI_API_KEY`, `OPENROUTER_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `CONTEXT7_API_KEY`, `STACKOVERFLOW_API_KEY`, `SONAR_TOKEN`, `SONATYPE_TOKEN`), GitHub Packages Maven (`GITHUB_MAVEN_TOKEN`, bearer injection), `gh`/Git via HTTPS. Details: [Authentication and Secrets](../operations/auth-secrets.md).

## Network policy (deny-by-default)

- Declared per descriptor (`network-policy@1` → `permissions.network.allow`); enforced by the sandbox proxy; non-allowlisted hosts return HTTP 403.
- Generated per-kit `files/home/**/network-policy.md` via [tools/gen-network-policy-md.py](../../tools/gen-network-policy-md.py) (`--check` enforced).
- Host ports (`localhost`, `127.0.0.1`, `host.docker.internal:64615`/`:64342`) are deliberately not allowlisted (Issue #163).

## MCP gateway and curation

- Host MCP servers exposed at `mcp-gateway.docker.internal/mcp`; sbx injects the gateway config for OpenCode/Claude; Mammouth/Vibe/Pi ship own config.
- In-sandbox curation proxy `127.0.0.1:7337`: default/lazy/never visibility, lazy groups enabled on demand, meta-tools, policy from `mcp-policy.json`. Trust boundary discussion: [mcp-gateway-security.md](../operations/mcp/mcp-gateway-security.md).

## Skills bundles

Two bundles installed into `~/.agents/skills/` by `install-tooling-user.sh`: Matt Pocock skills (pinned release tag, update-checked) and `dboeckli/ai-agent-skills`. `--skills=off` prevents host skill-store mounting. Kit rules take precedence on conflict. See [Skills](../operations/skills.md).

## Git identity

Descriptors declare `com.docker.sandbox/git-identity@1` (`optional: true`): sbx copies host `user.name`/`user.email` as global git defaults; repo-local config wins. Repo hooks (`core.hooksPath`) enforce branch names and reject AI-attribution trailers.

## Context staging and agent configuration

`agent-context@1` stages each kit's `context.md` under `/usr/share/sandbox/kit/<kit>/context.md`; the always-loaded agent profile points there. Agent configs (permission whitelist, MCP wiring, model defaults) live in `files/home/**` and are loaded at agent start (no hot reload).

## Maven and proxy integration

Lifecycle startup imports the proxy CA into JDK `cacerts`, writes `~/.m2/settings.xml` with a `<proxies>` block and the `github` server (missing settings are configured for GitHub Packages Maven), and detects an optional read-only host Maven cache mount as a `file://` repository profile. Application builds must route through the proxy for credential injection to apply.

## MCP curation proxy (overview)


Der Agent spricht **nicht** direkt mit dem sbx MCP Gateway, sondern mit dem
**Curation-Proxy** in der Sandbox. Der Proxy bewirbt nur die kuratierten
Tool-Schemas, lädt Gruppen on demand (`curator_enable_group`) bzw. gibt sie wieder
frei (`curator_disable_group`) und erzwingt `permissions.yaml` (allow/ask/deny).
Introspektion (`curator_status`, `curator_list_groups`), Nachvollziehbarkeit
(`curator_explain_tool`), Katalog-Refresh (`curator_refresh`) und Suche
(`curator_search_tools`) sind Meta-Tools. Details: [Architektur](#architektur) weiter unten.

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

| Profil | Tools | Verhalten |
|--------|------:|-----------|
| **default** (immer an) | core/nav ≈ 22, curator | direkt im Tool-Menü des Agenten |
| **lazy** | debugger, db, inspections, k8s, docker (Kern/read-only), docker-compose, docker-buildx, docker-write, browser | erst nach `curator_enable_group(name)` (via `notifications/tools/list_changed`), wieder freigebbar mit `curator_disable_group(name)` |
| **never** | notebook, coverage, chrome, profiler, observability, gateway-meta | werden nie angeboten |

`permissions.yaml` ist die einzige Quelle: `tools/gen-mcp-permissions.py` erzeugt
daraus die Agent-Configs **und** `tools/mcp-policy.json` (Proxy-Katalog/Policy) —
ein Choke-Point, drift-geprüft mit `--check`. Der Proxy ist eine
**Agent-Guardrail, keine Netz-/Sandbox-Grenze** (Issue #229): das Gateway bleibt
direkt erreichbar.

