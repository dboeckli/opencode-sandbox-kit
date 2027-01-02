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

The agent runs inside a **Docker sandbox** (MicroVM). The kit itself is a **Windows setup** — the host
(IntelliJ MCP on its dynamic local port, see [intellij-mcp-port.md](../operations/mcp/intellij-mcp-port.md); reachable in the sandbox **only** via
the sbx MCP Gateway — direct host ports are deliberately not allow-listed, Issue #163) always runs on Windows:

- **Agent sandbox** (here): agent runtime — Linux tools (`ctx7`, `curl`, ...), version checks and doc research. `sbx` is **not** available here (not installed in the sandbox image).
- **Windows/PowerShell** (user, **default**): all sandbox commands (`sbx run`, `sbx exec`, `sbx rm`, `sbx secret set`) are run by the user in PowerShell — Docker Desktop runs natively on Windows.
- **Ubuntu-WSL** (user, alternative): sandbox commands also work from an Ubuntu-WSL setup (runtime there: **Ubuntu 26.04**) — including host MCP access via the sbx MCP Gateway (`host.docker.internal` for Docker) and secret injection. The host remains the same: IntelliJ on Windows.
- Docs (AGENTS.md/README) must use **PowerShell syntax**.
