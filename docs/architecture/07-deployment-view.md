# 7. Deployment View

## Images and tags

- **Format**: `<IMAGE_PREFIX>/sbx-<name>:<tag>` (`<name>` = `opencode`, `opencode2`, `claude`, `mammouth`, `mistral-vibe`, `pi-agent`).
- **`IMAGE_PREFIX`**: central switch — GitHub Actions repo variable `vars.IMAGE_PREFIX` (default Docker Hub), env `IMAGE_PREFIX` in `local-test-kits.py` and `build-and-publish-*.py`, `args.imagePrefix` in mammouth/vibe descriptors.
- **`<basever>`**: the kit's CLI pin (e.g. `OPENCODE_VERSION` from the Dockerfile `ARG`).
- **`<slug>` / `<ts>`**: branch slug + UTC `YYYYMMDDHHMMSS` (semver prerelease, no `+`).

| Context | Trigger | Published tags |
|---------|---------|----------------|
| Local | IntelliJ run config `build-and-publish-<name>-image` | `<basever>-<slug>.<ts>` + `:local` |
| CI — master | push/merge to `master`, `workflow_dispatch` on master | `<basever>` + `:latest` |
| CI — feature branch (manual) | `workflow_dispatch` of `build-and-publish-<name>-image.yml` | `<basever>-<slug>.<ts>` + `<slug>` (or build-only with `push: false`) |
| CI — feature branch (e2e) | push to branch → `e2e.yml` | none (build-only; scenario runs local kit dir) |
| CI — PR | `pull_request` | no image (only `validate.yml`) |

Properties: tags are not immutable — a master publish overwrites `<basever>` and `:latest`. Feature-branch tags are unique via `<slug>.<ts>`.

Canonical pin locations: CLI versions in kit Dockerfile `ARG`s; base image dated tag + digest in the Dockerfiles (documentation copy: [images.md](../operations/images.md)); Docker/Playwright MCP pins in `docs/operations/mcp/*.md`; sbx CLI pin in workflows + generated `sbx-cli.md`.

## Secrets and credential binding

- Services are registered host-side with `sbx secret set <service>` (`github`, `github-maven`, `anthropic`, `deepseek`, `context7`, `openrouter`, `google`, `mammouth`, `mistral`, `zai`, `stackoverflow`, `sonarcloud`, `sonatype`).
- Kit-declared services require a credential binding (domain allowlist) in `~/.config/sbx/credentials.yaml` (Windows: `%APPDATA%\sbx\credentials.yaml`) or interactive confirmation on first start.
- The descriptor declares `credentials[]` (`name`, `proxyManaged: true`, `inject`); the sandbox only gets the `proxy-managed` sentinel; the proxy injects the real value.
- Details: [Authentication and Secrets](../operations/auth-secrets.md).

## Host prerequisites and MCP registration

- Host: Docker Desktop (Windows native or Ubuntu-WSL runtime), `sbx` CLI, KVM access for WSL2, optional IntelliJ IDEA MCP server on port 64615, host MCP servers for Kubernetes, Host Docker and Browser registered once with `sbx mcp add ...`.
- Sandbox start: `sbx run ./<kit>/ --skills=off --static-mcp idea,k8s,docker,browser` (workspace + optional read-only host Maven cache mount).
- Full procedure: [installation.md](../operations/installation.md), [prerequisites.md](../operations/prerequisites.md), [Host MCP Servers](../operations/mcp/README.md).

## Deployment overview diagrams

```mermaid
flowchart TB
    Dev["👨‍💻 Developer"]

    subgraph Host["Windows Host"]
        SBX["sbx CLI"]
        IDE["IntelliJ IDEA\nMCP Server :64615"]
        WS["📁 Workspace\nC:\\development\\projects\\..."]
        K8SMCP["☸️ Kubernetes MCP Server (full scope)\nhost-side, no sandbox credentials\nWhitelist: read-only allow, write ask"]
        DOCKERMCP["🐳 Docker MCP Server\nhost Docker (read-only allow, write ask)"]
        BROWSERMCP["🌐 Browser MCP Server\nPlaywright · Firefox (host-side, ask/allow)"]
        M2["📦 maven-repo (read-only)\nhost Maven cache"]
        Secrets["🔑 Secrets Store\n(OS Keychain)"]
        Hub["🐳 Docker Hub\ndocker.io/domboeckli/sbx-mistral-vibe"]

        subgraph DD["Docker Desktop (Windows Host)"]
            Proxy["🌐 host-side proxy\n• Network Policies (allow / deny)\n• Credential Injection\n• Credential Proxy (never enters VM)"]

            subgraph VM["Sandbox MicroVM (nerdbox) — hypervisor isolation"]
                Agent["🤖 AI Coding Agent\n(opencode / opencode2 / claude / mammouth / mistral-vibe / pi)"]
                Dockerd["🐳 isolated Docker daemon"]
                FS["📂 filesystem passthrough\n(same path as host)"]
                Kit["🔌 Kit (v3 workload)\n(tools, skills, config)"]

                Agent -->|"docker CLI"| Dockerd
                Agent -->|"reads / writes"| FS
                Agent -->|"MCP Client via sbx MCP Gateway\n(mcp-gateway.docker.internal)"| Proxy
            end

            Proxy -->|"forward"| IDE
            Proxy -->|"MCP (k8s, Whitelist)"| K8SMCP
            Proxy -->|"MCP (Host-Docker)"| DOCKERMCP
            Proxy -->|"MCP (Browser, Playwright)"| BROWSERMCP
        end
    end

    Dev -->|"sbx run / create"| SBX
    SBX -->|"starts"| VM
    SBX -->|"passes workspace"| WS
    SBX -->|"pulls kit + image"| Hub
    WS -.->|"Filesystem Passthrough"| FS
    M2 -.->|"read-only Mount"| FS
    Secrets -.->|"injected via proxy"| Proxy
```

**External targets (via the sandbox proxy):**

```mermaid
flowchart TB
    Proxy["🌐 sandbox proxy\nNetwork Policy + Credential Injection"]
    Proxy -->|"GitHub API / gh CLI"| GH["github.com"]
    Proxy -->|"npm / ctx7 / Maven"| PKG["package registries\n(npm, Maven Central, ctx7)"]
    Proxy -->|"LLM API"| LLM["☁️ LLM Provider API\n(DeepSeek / Anthropic / Mammouth / Mistral / Z.AI / OpenRouter / Google)"]
```

