# 3. Context and Scope

## Business context

```mermaid
flowchart LR
    Dev["Developer"] -->|"sbx run / exec / secret set"| Kit["opencode-sandbox-kit workloads"]
    Kit -->|"sandboxes for six agents"| Agent["AI coding agent"]
    Agent -->|"MCP tools"| Host["Host MCP servers"]
    Agent -->|"API calls"| External["LLM providers, GitHub, package registries"]
    Maintainer["Maintainer"] -->|"issues / PRs / CI"| Kit
```

| Actor / system | Relationship |
|----------------|--------------|
| Developer | Creates sandboxes, registers secrets and host MCP servers, reviews diffs |
| Maintainer | Maintains kits, pins, CI, MCP policy and docs |
| AI coding agent | Runs inside the sandbox; consumes staged kit config and context |
| sbx CLI + Docker Desktop | Runtime that builds/starts the MicroVM sandboxes and injects secrets via proxy |
| Host MCP servers | IntelliJ IDEA, Kubernetes, Host Docker, Browser (Playwright) — exposed via the sbx MCP Gateway |
| External services | LLM APIs, GitHub, npm/Maven/PyPI/ctx7 etc. — reachable only per network allowlist |

## Technical context

The repository contains only kit definitions, scripts, configs and documentation. It does not implement the sandbox runtime; that is provided by the sbx CLI, Docker Desktop and the sandbox proxy/gateway. The sandbox MicroVM is isolated by a hypervisor (nerdbox, KVM); the workspace is filesystem-passthrough from the host.

## Scope

**In scope**: six workload kits, shared tooling install scripts and `install-tooling-user.sh`, host MCP server documentation and registration commands, permission policy and generators, image build/publish scripts and workflows, local/CI test automation, documentation.

**Out of scope**: sbx CLI itself, Docker Desktop, host MCP server implementations (except documented registration and pinned versions), LLM provider services, host-shared skills store.

Related: [prerequisites.md](../operations/prerequisites.md), [mcp-gateway-security.md](../operations/mcp/mcp-gateway-security.md), [intellij-mcp-port.md](../operations/mcp/intellij-mcp-port.md).

## Development environment (maintaining this repo)

Der Agent läuft in einer **Docker-Sandbox** (MicroVM). Das Kit ist aber ein **Windows-Setup** — der Host
(IntelliJ MCP auf `localhost:64615`, Port 64615 seit IDEA 2026.2.2, Legacy 64342; in die Sandbox **nur** über den
sbx MCP Gateway, die direkten Host-Ports sind bewusst nicht allow-listed, Issue #163) läuft immer auf Windows:

- **Agent-Sandbox** (hier): Agent-Laufzeit — ich teste Linux-Tools (`ctx7`, `curl`, ...), Versions-Checks und Doku-Recherche. `sbx` ist hier **nicht** verfügbar (nicht im Sandbox-Image installiert).
- **Windows/PowerShell** (User, **Standard**): Alle Sandbox-Befehle (`sbx run`, `sbx exec`, `sbx template rm`, `sbx secret set`) führt der User in PowerShell aus — Docker Desktop läuft nativ auf Windows.
- **Ubuntu-WSL** (User, Alternative): Die Sandbox-Befehle laufen auch aus einem Ubuntu-WSL-Setup heraus (Laufzeitumgebung dort: **Ubuntu 26.04**) — inkl. Host-MCP-Zugriff über den sbx MCP Gateway (`host.docker.internal` für Docker) und der Secret-Injection. Der Host bleibt derselbe: IntelliJ auf Windows.
- Dokus (AGENTS.md/README) müssen **PowerShell-Syntax** verwenden.

