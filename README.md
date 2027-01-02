# opencode-sandbox-kit

[![Validate Kit](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/validate.yml/badge.svg)](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/validate.yml)
[![Kit e2e](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/e2e.yml/badge.svg)](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Canonical repository: [GitHub](https://github.com/dboeckli/opencode-sandbox-kit).** Please use
> GitHub for issues, pull requests and releases.

Docker Sandbox Kit for OpenCode / Mammouth Code / Claude Code / Mistral Vibe / Pi (Kit-Spec v3), tailored to the Spring Boot ecosystem — ctx7 plus IntelliJ/Kubernetes/Host-Docker/Browser MCP via the sbx MCP Gateway, with pre-baked Java/Maven build tooling.

Also includes dedicated agent kits:

- **Mammouth Code** — `mammouth-agent/` (**Kit-Spec v3**, `kind: workload`), dedicated image `docker.io/domboeckli/sbx-mammouth`, entrypoint `mammouth-entrypoint` (seeds the model-picker favorites, then `exec mammouth`).
- **Mistral Vibe** — `mistral-vibe-agent/` (**Kit-Spec v3**, `kind: workload`), dedicated pinned image, entrypoint `vibe --agent auto-approve`.
- **OpenCode v3** — `opencode-v3-agent/` (**Kit-Spec v3**, `kind: workload`), dedicated image `docker.io/domboeckli/sbx-opencode` (built on `docker.io/sbx/shell-docker-image`, OpenCode CLI via npm `opencode-ai` pinned to 1.x).
- **OpenCode 2** — `opencode2-v3-agent/` (**Kit-Spec v3**, `kind: workload`, Issue #266), dedicated image `docker.io/domboeckli/sbx-opencode2` (built on `docker.io/sbx/shell-docker-image`, OpenCode 2 CLI via npm `@opencode/cli` pinned to 2.x; V2 plugin API + `cli.json`).
- **Claude Code v3** — `claude-v3-agent/` (**Kit-Spec v3**, `kind: workload`), dedicated image `docker.io/domboeckli/sbx-claude` (built on `docker.io/sbx/shell-docker-image`, Claude CLI via npm `@anthropic-ai/claude-code` pinned).
- **Pi Coding Agent** — `pi-agent/` (**Kit-Spec v3**, `kind: workload`), dedicated pinned image `docker.io/domboeckli/sbx-pi-agent`, entrypoint `pi`; same tooling as the other kits, MCP gateway directly in `~/.pi/agent/mcp.json`, read-only guard as a Pi extension.

> **Setup guide:** [`INSTALL.md`](INSTALL.md) — prerequisites, Docker Desktop setup, IntelliJ MCP, secrets (`sbx secret set`), verification.

> **Troubleshooting & caveats:** [`docs/operations/troubleshooting.md`](docs/operations/troubleshooting.md) — KVM/WSL2, IntelliJ MCP, Mistral rate limits, Kit-Spec v3, skills.

## Architecture overview

```mermaid
flowchart LR
    subgraph SB["Sandbox (MicroVM)"]
        Agent["🤖 Agent\nOpenCode · OpenCode 2 · Claude\nMammouth · Vibe · Pi"]
        Curator["🧭 MCP Curation Proxy\n127.0.0.1:7337\n• default / lazy / never\n• allow / ask / deny"]
        Policy["📜 mcp-policy.json"]
        Agent -->|"MCP (Streamable HTTP)"| Curator
        Policy -.->|"catalog + policy"| Curator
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
    Src -->|"generates"| Agent
```

Details (curation proxy profiles, policy flow, building blocks): [docs/architecture/README.md](docs/architecture/README.md).

## Quickstart

### Start sandbox (release images)

All six kits are v3 workloads and start directly via image reference (`docker.io/domboeckli/sbx-<name>:<tag>`) — the former `git+…` kit configs are gone. Allow registry images once via `kit.allowedSources` (see [Installation, step 4](docs/operations/installation.md#4-kit-quellen-freigeben-remote-git-kits)). `latest` is the moving master publish — use the pin tag for reproducible runs.

Switch to your project (mounted as the workspace):

```powershell
cd C:\development\projects\mein-projekt
```

**OpenCode v3** (v3 workload, release image):

```powershell
sbx run docker.io/domboeckli/sbx-opencode:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**OpenCode 2** (v3 workload, release image, Issue #266):

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Claude Code v3** (v3 workload, release image):

```powershell
sbx run docker.io/domboeckli/sbx-claude:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mammouth Code** (v3 workload, release image):

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mistral Vibe** (v3 workload, release image):

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Pi Coding Agent** (v3 workload, release image):

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:latest `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

> **Kit development** (testing your own kit changes: `:local` images, directory builds, run configurations): [docs/operations/development.md](docs/operations/development.md).

## Documentation

- [Architecture (arc42)](docs/architecture/README.md)
- [Installation](docs/operations/installation.md) · [Development](docs/operations/development.md) · [Prerequisites](docs/operations/prerequisites.md) · [Authentication & Secrets](docs/operations/auth-secrets.md)
- [Images & Versions](docs/operations/images.md) · [Testing](docs/operations/testing.md) · [Tooling](docs/operations/tooling.md) · [Skills](docs/operations/skills.md)
- [Agent Kits](docs/operations/kits.md) · [Host MCP Servers](docs/operations/mcp/README.md) · [Startup Checks](docs/operations/startup-checks.md)
- [Git Workflow](docs/operations/git-workflow.md) · [Troubleshooting](docs/operations/troubleshooting.md) · [References](docs/operations/references.md)
- [Glossary](GLOSSARY.md) · [ADR directory](docs/adr/README.md)
