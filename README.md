# opencode-sandbox-kit

[![Validate Kit](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/validate.yml/badge.svg)](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/validate.yml)
[![Kit e2e](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/e2e.yml/badge.svg)](https://github.com/dboeckli/opencode-sandbox-kit/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Canonical repository: [GitHub](https://github.com/dboeckli/opencode-sandbox-kit).** Please use
> GitHub for issues, pull requests and releases.

Docker Sandbox Kit for OpenCode / OpenCode 2 / Mammouth Code / Claude Code / Mistral Vibe / Pi (Kit-Spec v3), tailored to the Spring Boot ecosystem — ctx7 plus IntelliJ/Kubernetes/Host-Docker/Browser MCP via the sbx MCP Gateway, with pre-baked Java/Maven build tooling.

Six agent kits: OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe and Pi Coding Agent — see [Agent Kits](docs/operations/kits.md) and [Architecture](docs/architecture/05-building-block-view.md).

> **Setup guide:** [docs/operations/installation.md](docs/operations/installation.md) — prerequisites, Docker Desktop setup, IntelliJ MCP, secrets (`sbx secret set`), verification.

> **Troubleshooting & caveats:** [`docs/operations/troubleshooting.md`](docs/operations/troubleshooting.md) — KVM/WSL2, IntelliJ MCP, Mistral rate limits, Kit-Spec v3, skills.

## Architecture overview

```mermaid
flowchart LR
    subgraph HOST["Host (Windows — Docker Desktop)"]
        direction LR
        subgraph GEN["Sources & generators (repo / CI)"]
            direction LR
            Perm["📜 tools/mcp-curator/permissions.yaml"]
            CtxSrc["📝 tools/context-src/"]
            Desc["📜 Kit descriptors"]
            SbxPin["📌 sbx CLI pin"]
            G1["gen-mcp-permissions.py"]
            G2["gen-kit-context.py"]
            G3["gen-network-policy-md.py"]
            G4["regenerate-sbx-doc.py"]
            Perm --> G1
            CtxSrc --> G2
            Desc --> G3
            SbxPin --> G4
        end

        subgraph SB["Sandbox (MicroVM)"]
            direction LR
            Agent["🤖 Agent\nOpenCode · OpenCode 2 · Claude\nMammouth · Vibe · Pi"]
            Curator["🧭 MCP Curation Proxy\n127.0.0.1:7337\n• default / lazy / never\n• allow / ask / deny"]
            Policy["📜 mcp-policy.json"]
            NetPol["📜 network-policy.md"]
            CTX["📝 context.md\n(agent-context)"]
            CLIDoc["📝 sbx-cli.md"]
            Agent -->|"MCP (Streamable HTTP)"| Curator
            Policy -.->|"catalog + policy"| Curator
        end

        GW["🚪 sbx MCP Gateway\nmcp-gateway.docker.internal/mcp"]
        IDEA["🧠 IntelliJ MCP"]
        K8S["☸️ Kubernetes MCP"]
        DOCK["🐳 Docker MCP"]
        BROWSER["🌐 Browser MCP\n(Playwright · Firefox)"]

        G1 -->|"policy + configs"| Policy
        G1 -->|"generates"| Agent
        G2 -->|"generates"| CTX
        G3 -->|"generates"| NetPol
        G4 -->|"generates"| CLIDoc
        Curator -->|"tools/list · tools/call"| GW
        GW --> IDEA
        GW --> K8S
        GW --> DOCK
        GW --> BROWSER
    end
```

Details (curation proxy profiles, policy flow, building blocks): [docs/architecture/README.md](docs/architecture/README.md).

## Quickstart

### Start sandbox (release images)

All six kits are v3 workloads and start directly via image reference (`docker.io/domboeckli/sbx-<name>:<tag>`) — the former `git+…` kit configs are gone. Allow registry images once via `kit.allowedSources` (see [Installation, step 4](docs/operations/installation.md#4-allow-kit-sources-remote-git-kits)). `latest` is the moving master publish — use the pin tag for reproducible runs.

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
