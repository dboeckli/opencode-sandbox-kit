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
- **OpenCode v3** — `opencode-v3-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-opencode` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, OpenCode-CLI via npm `opencode-ai` auf 1.x gepinnt).
- **OpenCode 2** — `opencode2-v3-agent/` (**Kit-Spec v3**, `kind: workload`, Issue #266), eigenes Image `docker.io/domboeckli/sbx-opencode2` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, OpenCode-2-CLI via npm `@opencode/cli` auf 2.x gepinnt; V2-Plugin-API + `cli.json`).
- **Claude Code v3** — `claude-v3-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-claude` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, Claude-CLI via npm `@anthropic-ai/claude-code` gepinnt).
- **Pi Coding Agent** — `pi-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes gepinntes Image `docker.io/domboeckli/sbx-pi-agent`, Entrypoint `pi`; identisches Tooling wie die anderen Kits, MCP-Gateway direkt in `~/.pi/agent/mcp.json`, Read-only-Guard als Pi-Extension.

> **Setup-Anleitung:** [`INSTALL.md`](INSTALL.md) — Voraussetzungen, Docker-Desktop-Setup, IntelliJ MCP, Secrets (`sbx secret set`), Verifikation.

> **Troubleshooting & Caveats:** [`docs/troubleshooting.md`](docs/troubleshooting.md) — KVM/WSL2, IntelliJ-MCP, Mistral-Rate-Limits, Kit-Spec v3, Skills.

## Architektur (Überblick)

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

## Quickstart

### Lokale Entwicklung (opencode-sandbox-kit)

Zuerst ins geklonte Repo wechseln — die Kit-Pfade (`./opencode-v3-agent/`, `./opencode2-v3-agent/`, `./claude-v3-agent/`, `./mammouth-agent/`, `./mistral-vibe-agent/`, `./pi-agent/`) sind relativ:

```powershell
cd C:\development\projects\opencode-sandbox-kit
```

> **Hinweis (Ressourcen & Cache):** Ohne `-m`/`--cpus` bekommt jede Sandbox per Default **50 % des
> Host-RAM** (bei 32 GB ≈ 15.8 GiB) und alle Host-Cores. Beim `sbx run` explizit begrenzen, z. B.
> `-m 6g --cpus 4` (gilt nur bei der Erzeugung — bestehende Sandbox vorher `sbx rm`). Das erste
> `sbx run ./<kit>/` baut das Kit kalt (mehrere Minuten); Folgeläufe sind schneller, solange der
> gemeinsame Buildx-Builder `sbx-kits` erhalten bleibt (`--stop-active` statt `--remove-active`,
> kein `buildx prune`). Details: [`docs/docker-disk-cleanup.md`](docs/docker-disk-cleanup.md).

> **Clipboard (optional):** Sandbox → Host-Textkopie ist seit sbx v0.51 opt-in — einmalig
> `sbx settings set clipboard.textCopy true` (plus `clipboard.imagePaste true` für Screenshots). Ohne das
> schlägt Copy in Pi/OpenCode fehl (Pi meldet irreführend „Clipboard unavailable …"). Details:
> [`docs/prerequisites.md`](docs/prerequisites.md), [`docs/troubleshooting.md`](docs/troubleshooting.md).

Beispiel lokal mit Ressourcen-Limits (empfohlen):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    -m 6g --cpus 4 `
    . `
    "C:\development\maven-repo:ro"
```

Vor dem lokalen Start einmalig die Run-Config `build-and-publish-<agent>-image` ausführen — sie baut/pusht den Tag `:local`:

- [`build-and-publish-opencode-v3-image`](.run/build-and-publish-opencode-v3-image.run.xml)
- [`build-and-publish-opencode2-image`](.run/build-and-publish-opencode2-image.run.xml)
- [`build-and-publish-claude-v3-image`](.run/build-and-publish-claude-v3-image.run.xml)
- [`build-and-publish-mammouth-image`](.run/build-and-publish-mammouth-image.run.xml)
- [`build-and-publish-mistral-vibe-image`](.run/build-and-publish-mistral-vibe-image.run.xml)
- [`build-and-publish-pi-image`](.run/build-and-publish-pi-image.run.xml)

**OpenCode v3** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-opencode:<basever>`):

```powershell
sbx run docker.io/domboeckli/sbx-opencode:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**OpenCode 2** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-opencode2:<basever>`, Issue #266):

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./opencode2-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Claude Code v3** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-claude:<basever>`):

```powershell
sbx run docker.io/domboeckli/sbx-claude:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./claude-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mammouth Code** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-mammouth:<mammouth-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Alternativ baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./mammouth-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mistral Vibe** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./mistral-vibe-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Pi Coding Agent** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-pi-agent:<pi-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

### Ohne Clone starten (Release-Images)

Alle sechs Kits sind v3-Workloads und starten direkt per Image-Ref (`docker.io/domboeckli/sbx-<name>:<tag>`) — die früheren Kit-Configs per `git+…` sind entfallen. Einmalig `kit.allowedSources` freigeben, damit die Registry-Images bezogen werden dürfen (siehe [`INSTALL.md`](INSTALL.md) → „Kit-Quellen freigeben"). `latest` ist der bewegliche master-Publish — für reproduzierbare Läufe den Pin-Tag verwenden.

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

### CLI-Versionen & Tooling-Image-Tags (gepinnt, Renovate-managed)

Alle Kits nutzen die von Docker verwaltete `docker.io/sbx/shell-docker-image:latest`-Basis und pinnen ihre jeweilige
CLI — **`OPENCODE_VERSION`** (npm `opencode-ai`, bewusst 1.x), **`OPENCODE2_VERSION`** (npm `@opencode/cli`, bewusst 2.x), **`CLAUDE_VERSION`** (npm `@anthropic-ai/claude-code`),
`MAMMOUTH_VERSION`, `VIBE_VERSION`, `PI_VERSION` — Renovate-managed:

- **OpenCode v3**: `docker.io/domboeckli/sbx-opencode:<tag>` — v3-Workload-Image (Basis `docker.io/sbx/shell-docker-image:latest` + Tooling + Config), `<tag>` = OpenCode-CLI-Version (`OPENCODE_VERSION`)
- **OpenCode 2**: `docker.io/domboeckli/sbx-opencode2:<tag>` — v3-Workload-Image (Basis + Tooling + V2-Config/Plugins), `<tag>` = OpenCode-2-CLI-Version (`OPENCODE2_VERSION`)
- **Claude Code v3**: `docker.io/domboeckli/sbx-claude:<tag>` — v3-Workload-Image (Basis + Tooling + Config), Tag = Claude-CLI-Version (`CLAUDE_VERSION`)
- **Mammouth**: `docker.io/domboeckli/sbx-mammouth:<tag>` — v3-Workload, baut auf `docker.io/sbx/shell-docker-image:latest` auf (Tooling **+ Mammouth-CLI** vorgebacken)
- **Mistral Vibe**: `docker.io/domboeckli/sbx-mistral-vibe:<tag>` — eigenes Image, baut auf `docker.io/sbx/shell-docker-image:latest` auf (`<tag>` = Vibe-Version)
- **Pi**: `docker.io/domboeckli/sbx-pi-agent:<tag>` — v3-Workload (Descriptor + Dockerfile), baut auf `docker.io/sbx/shell-docker-image:latest` auf (schmale Shell-Basis; `<tag>` = Pi-Version)

Die CLI-Pins (`OPENCODE_VERSION`/`OPENCODE2_VERSION`/`CLAUDE_VERSION`) haben ihre **einzige Quelle im jeweiligen Kit-Dockerfile** (`ARG`, Renovate-managed; Issue #184): CI und Tests lesen die Version von dort, Duplikate in den Workflows oder in `local-test-kits.py` gibt es nicht mehr. Die
Basis aller Custom-Workload-Kits (OpenCode v3, OpenCode 2, Claude v3, Mammouth, Mistral Vibe, Pi) ist bewusst die von Docker
empfohlene, nightly neu gebaute `docker.io/sbx/shell-docker-image:latest` (datierter Tag + Digest gepinnt — Renovate aktualisiert beides, wenn das Nightly weiterzieht; der datierte Tag zeigt das Build-Datum im PR).
`python local-test/local-test-kits.py --validate-only` **warnt** (gelb) bei neueren Docker-Hub-/npm-Versionen und
schlägt bei Drift der geteilten Tooling-/Basis-Pins fehl.

**Image-Tags** — Schema für alle Agent-Images; `<version>` = `OPENCODE_VERSION` (OpenCode v3) bzw. `OPENCODE2_VERSION` (OpenCode 2)
bzw. `CLAUDE_VERSION` (Claude v3) bzw. die Agent-Version (Mammouth/Mistral Vibe/Pi), `<branch-slug>` = Branch-Name
(lowercase), `<timestamp>` = UTC `YYYYMMDDHHMMSS`:

| Kontext | Tag(s) / Registry-Push |
|---------|--------|
| Lokal (Run-Config `build-and-publish-<name>-image`) | baut **und pusht**: `<version>-<branch-slug>.<timestamp>` + `:local` |
| master/main (CI) | baut **und pusht**: `<version>` + `:latest` |
| Feature-Branch, **manuell** (`workflow_dispatch` von `build-and-publish-<name>-image`; Input `push`, Default `true`) | baut **und pusht**: `<version>-<branch-slug>.<timestamp>` + `<branch-slug>` (mit `push: false` nur Build) |
| Feature-Branch, **automatisch** (`e2e.yml` bei Push) | **nur Build, kein Push** (`push: false`) — das e2e-Szenario nutzt das lokal gebaute Image |
| Pull Request | **kein Image-Build** — PRs triggern nur `validate.yml` (`e2e.yml` hat keinen `pull_request`-Trigger) |

Die Images müssen vor dem ersten Start **publiziert** sein — CI via `.github/workflows/build-and-publish-<name>-image.yml`
(`workflow_dispatch`/Push auf `master`), lokal via Run-Config `build-and-publish-<name>-image`. Für die **lokale
Entwicklung** daher `:local` verwenden (siehe „Lokale Entwicklung"); für Remote-Bezug `:latest`. Details: `AGENTS.md`
→ "Image-Versionierung (Tooling-/Agent-Images)".

### Ubuntu-WSL

Windows-Pfade im WSL-Format (`/mnt/c/...`) verwenden; ins Projekt wechseln (wird als Workspace gemountet):

```bash
cd /mnt/c/development/projects/spring-6-reactive
```

**OpenCode v3** (v3-Workload, Release-Image):

```bash
sbx run docker.io/domboeckli/sbx-opencode:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```

**OpenCode 2** (v3-Workload, Release-Image, Issue #266):

```bash
sbx run docker.io/domboeckli/sbx-opencode2:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```

**Claude Code v3** (v3-Workload, Release-Image):

```bash
sbx run docker.io/domboeckli/sbx-claude:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```

**Mammouth Code** (v3-Workload, Release-Image):

```bash
sbx run docker.io/domboeckli/sbx-mammouth:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```

**Mistral Vibe** (v3-Workload, Release-Image):

```bash
sbx run docker.io/domboeckli/sbx-mistral-vibe:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```

**Pi Coding Agent** (v3-Workload, Release-Image):

```bash
sbx run docker.io/domboeckli/sbx-pi-agent:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```

Die Sandbox ist eine MicroVM (nerdbox) mit Hypervisor-Isolation, die `sbx` über Docker Desktop orchestriert — kein Container im Host-Daemon. Der IntelliJ-MCP-Server läuft auf dem Host (`localhost:64615`, Port 64615 seit IDEA 2026.2.2) und wird über den **sbx MCP Gateway** (`mcp-gateway.docker.internal`, host-seitig registriert via `sbx mcp add`) in die Sandbox geliefert.

## Architektur

```mermaid
flowchart TB
    Dev["👨‍💻 Developer"]

    subgraph Host["Windows Host"]
        SBX["sbx CLI"]
        IDE["IntelliJ IDEA\nMCP Server :64615"]
        WS["📁 Workspace\nC:\\development\\projects\\..."]
        K8SMCP["☸️ Kubernetes MCP Server (voller Umfang)\nHost-seitig, keine Sandbox-Credentials\nWhitelist: read-only allow, write ask"]
        DOCKERMCP["🐳 Docker MCP Server\nHost-Docker (read-only allow, write ask)"]
        BROWSERMCP["🌐 Browser MCP Server\nPlaywright · Firefox (host-seitig, ask/allow)"]
        M2["📦 maven-repo (read-only)\nHost-Maven-Cache"]
        Secrets["🔑 Secrets Store\n(OS Keychain)"]
        Hub["🐳 Docker Hub\ndocker.io/domboeckli/sbx-mistral-vibe"]

        subgraph DD["Docker Desktop (Windows Host)"]
            Proxy["🌐 Host-seitiger Proxy\n• Network Policies (allow / deny)\n• Credential Injection\n• Credential Proxy (never enters VM)"]

            subgraph VM["Sandbox MicroVM (nerdbox) — Hypervisor-Isolation"]
                Agent["🤖 AI Coding Agent\n(opencode / opencode2 / claude / mammouth / mistral-vibe / pi)"]
                Dockerd["🐳 Isolierter Docker Daemon"]
                FS["📂 Filesystem Passthrough\n(selber Pfad wie Host)"]
                Kit["🔌 Kit (v3-Workload)\n(Tools, Skills, Config)"]

                Agent -->|"docker CLI"| Dockerd
                Agent -->|"liest / schreibt"| FS
                Agent -->|"MCP Client via sbx MCP Gateway\n(mcp-gateway.docker.internal)"| Proxy
            end

            Proxy -->|"forward"| IDE
            Proxy -->|"MCP (k8s, Whitelist)"| K8SMCP
            Proxy -->|"MCP (Host-Docker)"| DOCKERMCP
            Proxy -->|"MCP (Browser, Playwright)"| BROWSERMCP
        end
    end

    Dev -->|"sbx run / create"| SBX
    SBX -->|"startet"| VM
    SBX -->|"übergibt Workspace"| WS
    SBX -->|"zieht Kit + Image"| Hub
    WS -.->|"Filesystem Passthrough"| FS
    M2 -.->|"read-only Mount"| FS
    Secrets -.->|"injiziert via Proxy"| Proxy
```

**Externe Ziele (über den Sandbox-Proxy):**

```mermaid
flowchart TB
    Proxy["🌐 Sandbox-Proxy\nNetwork Policy + Credential Injection"]
    Proxy -->|"GitHub API / gh CLI"| GH["github.com"]
    Proxy -->|"npm / ctx7 / Maven"| PKG["Package Registries\n(npm, Maven Central, ctx7)"]
    Proxy -->|"LLM API"| LLM["☁️ LLM Provider API\n(DeepSeek / Anthropic / Mammouth / Mistral / Z.AI / OpenRouter / Google)"]
```

## MCP-Server (Host)

Vier host-seitige MCP-Server werden über den **sbx MCP Gateway** in die Sandbox geliefert. Die Gateway-Client-Verdrahtung
(`mcp-gateway` → `http://mcp-gateway.docker.internal/mcp`) legt `sbx` für seine **unterstützten** Agenten (OpenCode,
Claude Code) automatisch an. **Mammouth** (`mammouth-agent/files/home/.config/mammouth/opencode.jsonc`),
**Mistral Vibe** (`mistral-vibe-agent/files/home/.vibe/config.toml`, Issue #139) und **Pi**
(`pi-agent/files/home/.pi/agent/mcp.json`) bringen sie in ihrer Kit-Config selbst mit.
Einmalig host-seitig registrieren, dann die Sandbox mit `--static-mcp` erzeugen:

| Server | Host | Registrierung (einmalig, PowerShell) |
|--------|------|--------------------------------------|
| **IntelliJ MCP** | IntelliJ IDEA (JetBrains MCP Server, Port `64615` seit IDEA 2026.2.2, Endpoint `/stream`) | `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` |
| **Kubernetes** | `kubernetes-mcp-server` (voller Umfang, Toolsets `core,config,helm`; keine Sandbox-Credentials) | `sbx mcp add k8s --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"` |
| **Docker** | `dboeckli/mcp-server-docker`-Fork als PyPI-Wheel (`mcp-server-docker-dboeckli==0.17.0`: steuert den Host-Docker-Daemon + Docker-/Buildx-Introspektion, **60 Tools** (26 read-only, 44 ohne destruktive), alle mit `docker_`-Präfix, Listen-Tools `format=summary\|full`, Logs auf 20 KiB gekappt, `docker_status`-Health-Probe, seit 0.14.0 `docker_container_exec`/`docker_buildx_build`/Prune-Tools mit Timeouts, seit 0.15.0 read-only Compose-Inspektion (`docker_compose_ps`/`_config`/`_logs`), seit 0.16.0 Compose-Lifecycle (`up`/`down`/`pull`), Netzwerk-/Image-/Container-Tools (`docker_network_*`, `docker_image_tag`, `docker_container_commit`/`_pause`/`_unpause`), Prune-Filter + Redaction + bounded Outputs, seit 0.17.0 Buildx-Lifecycle (`docker_buildx_create`/`_use`/`_rm`), Issue #250/#286/#303) | `sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker"` |
| **Browser** | Playwright MCP (`@playwright/mcp@0.0.88`, Firefox, host-seitig via `npx`; Accessibility-Snapshots statt Screenshots, `--headless --isolated`, `browser_*`-Tools, Issue #217) | `sbx mcp add browser --command (Get-Command npx).Source --args "-y,@playwright/mcp@0.0.88,--browser,firefox,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"` |

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
```

Nachträglich in eine laufende Sandbox laden: `sbx mcp load <name> --sandbox <sandbox-name>`. Die Tools erscheinen als `mcp-gateway_<tool>` (OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe), `mcp__mcp-gateway__<tool>` (Claude Code) bzw. `mcp__mcp_gateway__<tool>` (Pi).

**Permission-Modell:** Deny-by-default — nur lesende MCP-Tools sind `allow` (bei Docker inkl. `docker_list_*`/Inspect/Logs, Compose-Inspektion und Buildx-Inspektion, 26 Tools); K8s-/Docker-Schreib-/Exec-Tools sind bei OpenCode/Mammouth/Claude `ask` (Freigabe pro Aufruf), bei Mistral Vibe hart `deny` (auto-approve-Hook). Die Docker-Tools sind in `permissions.yaml` in die lazy-Gruppen `docker` (18 read-only Kern-Tools), `docker-compose` (6), `docker-buildx` (10) und `docker-write` (26 Write/Destruktive) aufgeteilt — per `curator_enable_group` on demand. `configuration_view` ist gesperrt (würde die Host-`kubeconfig` in die Sandbox liefern). Browser-Aktionen (`browser_*`) sind `ask`, read-only `browser_snapshot`/`browser_find`/… `allow`, `browser_evaluate`/`browser_run_code_unsafe`/`browser_file_upload`/`browser_drop` `deny`.

Details: [Kubernetes-MCP-Server](docs/mcp/kubernetes-mcp-server.md) · [Docker-MCP-Server (Host)](docs/mcp/docker-mcp-server.md) · [Browser-MCP-Server (Playwright, Firefox)](docs/mcp/browser-mcp-server.md) · [IntelliJ MCP Port-Analyse](docs/mcp/intellij-mcp-port.md).

## Dual Agent Support

Das Kit funktioniert mit **OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe und Pi** (alles v3-Workloads) –
der Agent wird vom jeweiligen Kit-Image beim `sbx run` bestimmt:

| Agent | Template | Kit |
|-------|----------|-----|
| OpenCode v3 | `docker.io/domboeckli/sbx-opencode` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, OpenCode-CLI via npm gepinnt) | `opencode-v3-agent/` |
| OpenCode 2 | `docker.io/domboeckli/sbx-opencode2` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, `@opencode/cli` 2.x via npm gepinnt) | `opencode2-v3-agent/` |
| Claude Code v3 | `docker.io/domboeckli/sbx-claude` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, Claude-CLI via npm gepinnt) | `claude-v3-agent/` |
| Mammouth Code | `docker.io/domboeckli/sbx-mammouth` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, Mammouth-CLI gepinnt) | `mammouth-agent/` (v3-Workload, Pin im Descriptor/Dockerfile) |
| Mistral Vibe | `docker.io/domboeckli/sbx-mistral-vibe` (baut auf `docker.io/sbx/shell-docker-image:latest` auf, Vibe via PyPI gepinnt) | `mistral-vibe-agent/` (v3-Workload, eigenes Image) |

Die mehrzeiligen Start-Commands stehen im [Quickstart](#quickstart) oben.

> **Host-MCP-Server via sbx MCP Gateway:** IntelliJ MCP einmalig `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`
> (Host-Loopback, SSRF-Guard umgehen); Kubernetes, Host-Docker und Browser via `sbx mcp add k8s …`/`sbx mcp add docker …`/`sbx mcp add browser …`
> (`docs/mcp/kubernetes-mcp-server.md`, `docs/mcp/docker-mcp-server.md`, `docs/mcp/browser-mcp-server.md`). Dann `--static-mcp idea,k8s,docker,browser` beim Erzeugen
> oder `sbx mcp load <name> --sandbox <sandbox-name>`.
> Die direkten IntelliJ-Host-Ports (`64615`/`64342`) sind bewusst **nicht** in der Sandbox-Allowlist — Zugriff nur
> über den Gateway (sonst wäre die `mcp-gateway_*`-Whitelist per `curl` umgehbar, Issue #163).
> Die Whitelist ist eine Agent-Guardrail, **keine** Netzgrenze: Der Gateway selbst ist aus der
> Sandbox per `curl` erreichbar (Restrisiko, Issue #229). Dasselbe gilt für die mitgelieferte MCP-Inspector-CLI
> (`mcp-inspector --cli`, Issue #231): sie spricht den Gateway direkt an und ist damit ebenfalls ein Weg an der
> Whitelist vorbei — Werkzeug, keine Grenze.
> Alle sechs erhalten dieselben Tools (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, Skills, ctx7) und die
> Host-MCP-Server (IntelliJ/Kubernetes/Docker/Browser) über den Gateway
> (`mcp-gateway_<tool>` in OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe, `mcp__mcp-gateway__<tool>` in Claude Code, `mcp__mcp_gateway__<tool>` in Pi). Die jeweilige
> Konfiguration wird automatisch gelesen:

- **OpenCode v3**: `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — Modell `deepseek/deepseek-flash` (DeepSeek V4.1 Flash); Zusatz-Provider `openrouter`, `google`, `zai` (GLM-5.3-Flash/GLM-5.3 sowie das **gratis** GLM-4.7-Flash via `ZAI_API_KEY`, `sbx secret set zai`) und `mistral` (Mistral-hosted GLM-5.3 `zai-glm-5-3` via `MISTRAL_API_KEY`, `sbx secret set mistral`). Der Model-Picker startet mit einer **Favorites**-Sektion der direkt angebundenen Modelle (DeepSeek V4.1 Flash/V4 Pro, GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash (gratis) via Z.AI, Mistral-hosted GLM-5.3), geseedet im Entrypoint/Build in `~/.local/state/opencode/model.json` (bestehende Favoriten/Reihenfolge bleiben erhalten, fehlende Seed-Modelle werden bei jedem Start ergänzt)
- **OpenCode 2**: `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — Modell `deepseek/deepseek-flash`
- **Claude Code v3**: `~/.claude/settings.json` + `~/.claude/CLAUDE.md` + `~/.claude.json` (MCP-Gateway)
- **Mammouth Code**: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md`
- **Mistral Vibe**: `~/.vibe/config.toml` (MCP-Gateway) + `~/.vibe/hooks.toml` (Read-only-Guard) + `~/.vibe/AGENTS.md`
- **Pi**: `~/.pi/agent/settings.json` (Default-Modell) + `~/.pi/agent/mcp.json` (MCP-Gateway) + `~/.pi/agent/extensions/mcp-guard.ts` (Read-only-Guard) + `~/.pi/agent/AGENTS.md`

### Mammouth Code Agent-Kit

[Mammouth Code](https://info.mammouth.ai/docs/mammouth-code/) ist ein Open-Source-Fork von OpenCode.
Da `sbx` keinen eingebauten `mammouth`-Agenten kennt, liegt unter `mammouth-agent/` ein **eigenes
v3-Workload** (`kind: workload`, Name `mammouth`) – analog zum Pi-Kit:

- **Base-Image**: `docker.io/sbx/shell-docker-image:latest` (Mammouth ist ein OpenCode-Fork;
  Docker-verwaltete Custom-Workload-Basis, kein Semver-Pin — Issue #254)
- **Entrypoint**: `mammouth-entrypoint` (seedet Favoriten, dann `exec mammouth`)
- **Auth**: `credential@1` für `api.mammouth.ai` (`name: MAMMOUTH_API_KEY`, `proxyManaged: true`,
  `inject` als `Authorization: Bearer`) — kit-spec v3
- **Tools**: installiert dieselben Tools wie die anderen Kits (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, ctx7, Skills)
- **Config**: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md`

Die Konfiguration liegt unter `~/.config/mammouth/` (XDG-app `mammouth`):

- **Modell**: `deepseek/deepseek-flash` (DeepSeek V4.1 Flash) als Default; Zusatz-Provider `zai` (GLM-5.3-Flash/GLM-5.3 sowie das **gratis** GLM-4.7-Flash via `ZAI_API_KEY`, `sbx secret set zai`) und `mistral` (Mistral-hosted GLM-5.3 `zai-glm-5-3` via `MISTRAL_API_KEY`, `sbx secret set mistral`). Der Model-Picker startet mit derselben **Favorites**-Sektion wie OpenCode (DeepSeek V4.1 Flash/V4 Pro, GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash (gratis) via Z.AI, Mistral-hosted GLM-5.3), geseedet in `~/.local/state/mammouth/model.json` (Mammouth ist ein OpenCode-Fork, gleiches Schema; bestehende Favoriten/Reihenfolge bleiben erhalten, fehlende Seed-Modelle werden bei jedem Start ergänzt). Der Seed läuft **im Entrypoint** (`mammouth-entrypoint` → `seed-mammouth-model-favorites.py`) und beim Image-Build — nicht über Lifecycle-`startup`, weil dieser erst **nach** dem TUI-Start läuft und Mammouth seinen In-Memory-Stand (ohne Favoriten) zurückschreibt. Änderungen an `model.json` bei laufendem TUI wirken erst nach einem Mammouth-Neustart.
- **IntelliJ/Kubernetes/Docker/Browser MCP**: über den sbx MCP Gateway (`mcp-gateway_<tool>`); da `sbx` Mammouth nicht als
  Agent-Integration kennt, ist der Gateway im Kit **explizit** verdrahtet (`mcp`-Block in `opencode.jsonc` →
  `http://mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`, Issue #139) — keine direkte `mcp.idea`-Config
- **Plugins**: Startup-Checks + Auto-Session (identisch zu OpenCode, da Fork)
- **PATH**: `mammouth`-Binary via Symlink `/usr/local/bin/mammouth` aufgelöst; `JAVA_HOME` via Dockerfile-`ENV` (v3)

**Installation** — das Image `docker.io/domboeckli/sbx-mammouth` backt Mammouth beim **Image-Build**, gepinnt auf
**v1.18.31.2** (`ARG MAMMOUTH_VERSION` im `mammouth-agent/mammouth-agent.dockerfile`, ausgeführt als User `agent`;
Pin via Renovate `mammouth-ai/code`; `local-test-kits.py --validate-only` warnt bei neuerem
GitHub-Release) und legt einen Symlink `/usr/local/bin/mammouth` an, damit der Entrypoint den
Agenten findet. Manuell nur nötig, wenn die Sandbox bereits läuft:

```bash
curl -fsSL https://code.mammouth.ai/install.sh | VERSION=1.18.31.2 bash
```

**Update/Uninstall:** `mammouth upgrade` bzw. `mammouth uninstall`.

> **Auth / Secret / Verifikation:** siehe [`INSTALL.md`](INSTALL.md#5-secrets-registrieren) — API-Key, `sbx secret set mammouth`, Platzhalter-Check.

### Mistral Vibe Agent-Kit

[Mistral Vibe](https://github.com/mistralai/mistral-vibe) ist Mistrals Open-Source-Coding-Agent (Python-CLI,
PyPI `mistral-vibe`). Da `sbx` keinen eingebauten `mistral-vibe`-Agenten kennt und Vibe kein vorgefertigtes
`docker/sandbox-templates`-Image ist, liegt unter `mistral-vibe-agent/` ein **eigenes Sandbox-Kit**
(v3-Workload, Name `mistral-vibe`) — nach dem [Docker-Guide](https://docs.docker.com/guides/mistral-vibe-sandbox/):

- **Base-Image**: eigenes, gepinntes Image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>` — gebaut aus
  `docker.io/sbx/shell-docker-image:latest` + `uv tool install mistral-vibe==<pin>` (siehe `mistral-vibe-agent/mistral-vibe-agent.dockerfile`).
  Publiziert **multi-arch (linux/amd64 + linux/arm64)** via
  `.github/workflows/build-and-publish-mistral-vibe-image.yml`: pro Architektur ein **nativer** Runner
  (`ubuntu-latest` / `ubuntu-24.04-arm`), Per-Arch-Image mit der Architektur im **Repo-Namen**
  (`docker.io/domboeckli/sbx-mistral-vibe-amd64` / `-arm64`), danach Manifest-Merge zum Multi-Arch-Index unter
  `docker.io/domboeckli/sbx-mistral-vibe` (`docker buildx imagetools create`; `uv tool install` läuft nicht unter QEMU-arm64).
- **Launch**: `sandbox.entrypoint: [vibe, "--agent", "auto-approve"]` in der spec (für `kind: sandbox` startet sbx ohne `entrypoint` die Default-Shell); das Dockerfile-`CMD` bleibt für `docker run`.
- **Auth**: Kit-deklarierter Service `mistral` → `MISTRAL_API_KEY` (Built-in-Service `mistral`, Sentinel
  `proxy-managed`, Proxy injiziert `Authorization: Bearer` für `api.mistral.ai`).
- **Start-Modell GLM-5.3-Flash (Z.AI)**: `spec.yaml` pinnt `VIBE_ACTIVE_MODEL=glm-flash` (Env-Layer gewinnt,
  ein persistierter `/model`-Wechsel leakt nicht in den nächsten Start); `~/.vibe/config.toml` setzt
  `active_model = "glm-flash"` und definiert
  Z.AI als OpenAI-kompatiblen Provider (`[[providers]]` `zai` → `https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`;
  `[[models]]` `glm-flash` → `glm-5.3-flash`). **GLM-5.3 (Flagship) ist ebenfalls direkt über Z.AI wählbar**
  (Alias `glm-5.3` → `glm-5.3`, gleicher Provider/Key; ~10x Preis, stärker bei Agent-/Coding-Benchmarks), ebenso
  das **kostenlose GLM-4.7-Flash** (Alias `glm-4.7-flash`, leichtgewichtig, 200K Kontext).
  Alle gibt es **nur direkt bei Z.AI** (nicht über Mistral); Kit-Service `zai`
  (`sbx secret set zai`, Key: https://z.ai/manage-apikey/apikey-list).
- **Alternative ohne Z.AI-Key**: Mistral hostet GLM 5.3 selbst (`zai-glm-5-3`, Alias `glm`, Provider `mistral`,
  gleiche `MISTRAL_API_KEY`) — in der TUI per `/model` wählbar.
- **Config**: `~/.vibe/config.toml` (MCP-Gateway auf `http://mcp-gateway.docker.internal/mcp` + GLM-Provider/-Modelle),
  `~/.vibe/hooks.toml` + `~/.config/sandbox-kit/vibe-mcp-guard.py` (Read-only-Guard für die IntelliJ-MCP-Tools,
  da `auto-approve` das Permission-System umgeht) und `~/.vibe/AGENTS.md`.
- **Tools**: dieselben wie die anderen Kits (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, ctx7, Skills).

> **Modell-Verfügbarkeit (wichtig):** **GLM-5.3-Flash** (`glm-5.3-flash`), **GLM-5.3** (`glm-5.3`) und
> **GLM-4.7-Flash** (`glm-4.7-flash`, gratis) sind direkt bei Z.AI verfügbar (`api.z.ai`, Provider `zai`, `ZAI_API_KEY`, `sbx secret set zai`) — **nicht über
> Mistral**. Über Mistral (la Plateforme) sind nur **`zai-glm-5-3`** und **`zai-glm-5-2`** verfügbar (Provider
> `mistral`, `MISTRAL_API_KEY`). Default ist GLM-5.3-Flash über den Z.AI-Provider; `glm` (Mistral-hosted
> `zai-glm-5-3`) ist die key-freie Alternative.

> **Image-Publish:** Das Image wird in CI gebaut (multi-arch amd64+arm64; native Runner + `imagetools create`). Der e2e-Workflow
> ruft den (auch manuell per `workflow_dispatch` startbaren) `build-and-publish-mistral-vibe-image.yml` als
> `publish-image`-Job **vor** der Szenario-Matrix auf. Über `e2e` wird nur bei **Push auf `master`/`main`** gepusht (`push: true`);
> auf Branches, `schedule`/Nightly und `workflow_dispatch` läuft der Build nur (`push: false`) — das `e2e`-Szenario baut
> dann das **lokale Kit-Verzeichnis**. Ein **manueller** `workflow_dispatch` von `build-and-publish-mistral-vibe-image`
> kann mit `push: true` (Default) auch Branch-Tags pushen. Das **frisch gebaute Branch-Image** prüft der Build-Job selbst:
> er lädt es (`load`) und vergleicht `vibe --version` im Image mit `ARG VIBE_VERSION`
> (`docker run --entrypoint vibe <img> --version`). Manuell: Workflow `Publish Mistral Vibe image` → *Run workflow*.
>
> **Tags:** `master`/`main` → `<pin>` (= `ARG VIBE_VERSION`) **und** `latest`. Branch-Tags (nur bei manuellem `workflow_dispatch`
> mit `push: true`) sind `<pin>-<branch-slug>.<YYYYMMDDHHMMSS>` + beweglicher Tag `<branch-slug>`; der `e2e`-Build auf
> Branches/PRs pusht nichts. Das `e2e`-Szenario nutzt auf `master`-Push den Release-Tag `<pin>` (Image-Ref
> `<IMAGE_PREFIX>/sbx-mistral-vibe:<pin>`), sonst (`schedule`, Branches, PRs) das lokale Kit-Verzeichnis. Der Pin steht in
> `mistral-vibe-agent/mistral-vibe-agent.yaml` (`args.version.default`) und im Dockerfile (`ARG VIBE_VERSION`).
>
> **Lokal (Windows-Host):** IntelliJ-Run-Config **`build-and-publish-mistral-vibe-image`** (baut + pusht) — Tag wie beim
> Feature-Branch-Build (`<pin>-<branch-slug>.<timestamp>`, semver) **plus** beweglicher Tag `local`.
>
> Build + push + lokal laden:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py
> ```
> Nur pushen:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py --no-load
> ```
> Nur bauen:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py --build-only
> ```
> Neben dem Push in die Registry wird das Image in den **lokalen Docker-Daemon** geladen (zweiter,
> gecachter Build).
> Voraussetzung: `docker` (Docker Desktop) mit `docker login` (Push nach Docker Hub). Der Vibe-Pin und
> `args.version.default` im Descriptor werden per Renovate (PyPI `mistral-vibe`) gemeinsam aktualisiert.

> **Auth / Secret / Verifikation:** siehe [`INSTALL.md`](INSTALL.md#mistral-authentication) — `sbx secret set mistral`, Platzhalter-Check.

### Pi Coding Agent-Kit (Kit-Spec v3)

[Pi](https://pi.dev) (`@earendil-works/pi-coding-agent`) ist ein minimaler, erweiterbarer Coding-Agent.
Das Kit liegt unter `pi-agent/` und ist bewusst als **Kit-Spec v3** umgesetzt (`# syntax=docker/sandbox-kit:3`,
`schemaVersion: "3"`, `kind: workload`) — Descriptor `pi-agent/pi-agent.yaml` + `pi-agent/pi-agent.dockerfile`.
v3 benötigt `sbx` ≥ v0.45. **v3-Kits lassen sich nicht mit v1/v2-Kits kombinieren**
(`--template` entfällt); das Pi-Kit ist ein eigenständiger Workload.

- **Image**: `docker.io/domboeckli/sbx-pi-agent:<pi-version>` — baut auf `docker.io/sbx/shell-docker-image:latest`
  auf (schmale Shell-Basis) und backt **dasselbe Tooling wie die anderen Kits** (Node 26, JDK, Maven, uv, Docker CLI/Compose, kubectl, Helm, Kafka,
  shfmt, ctx7, skills, prettier, renovate, Bruno CLI, MCP-Inspector) plus Pi (Pin im Descriptor,
  `buildArg: PI_VERSION`). Die Tooling-Skripte sind identische Kopien (`local-test-kits.py --validate-only` prüft Drift).
- **Launch**: `ENTRYPOINT ["pi"]` im Dockerfile; Entrypoint/Config kommen aus dem Image, nicht aus einem `sandbox:`-Block.
- **Config**: `~/.pi/agent/settings.json` (`defaultProvider: deepseek`, `defaultModel: deepseek-flash`),
  `~/.pi/agent/mcp.json` (eingebautes MCP, Gateway `http://mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`),
  `~/.pi/agent/extensions/mcp-guard.ts` + `lib/mcp-guard-policy.ts` (Read-only-Guard, generierte Allow-Liste)
  und `~/.pi/agent/AGENTS.md` (Sandbox-Regeln via `agent-context`-Capability).
- **Auth**: `credential@1`-Capabilities für `deepseek`, `zai`, `mistral`, `openrouter`, `google` (`GEMINI_API_KEY`),
  (Sentinel `proxy-managed`). Secret-Registrierung: `sbx secret set deepseek` (Default-Modell), optional
  `sbx secret set zai`/`mistral`/`openrouter`/`google`.
- **Startup**: Lifecycle-Capability importiert die Proxy-CA in die JDK-`cacerts` und schreibt `~/.m2/settings.xml`
  (Proxy-Routing, `github-maven`, Host-Cache) — identisch zum OpenCode-Kit.
- **Publish**: `.github/workflows/build-and-publish-pi-image.yml` (multi-arch amd64+arm64, native Runner +
  `imagetools create`; Build mit `-f pi-agent/pi-agent.yaml`). Lokal: Run-Config `build-and-publish-pi-image`
  bzw. `python local-test\build-and-publish-pi-image.py` (Tag `<pi-version>-<branch-slug>.<timestamp>` + `local`).
- **Tags**: master `<pi-version>` + `latest`; Branch (nur bei manuellem `workflow_dispatch` mit `push: true`)
  `<pi-version>-<slug>.<ts>` + `<slug>`; lokal (Run-Config) semver + `local`. PRs bauen kein Image (nur `validate.yml`);
  `e2e` auf Branches ist build-only.
  Der e2e-Workflow zieht auf master/schedule das Release-Image, auf Branches/PRs baut `sbx` das lokale Kit-Verzeichnis.

> **Auth / Secret / Verifikation:** siehe [`INSTALL.md`](INSTALL.md) — `sbx secret set deepseek` (Default), weitere
> Provider optional; Platzhalter-Check via `sbx exec <sandbox> env`.

### Claude Code Konfiguration

`~/.claude/settings.json` enthält:

- **Modell**: `claude-sonnet-4-6` als Default (`"model"`). Zusätzlich per Env-Variablen abgesichert
  (`ANTHROPIC_DEFAULT_SONNET_MODEL` + `ANTHROPIC_MODEL` via Kit-`environment.variables`), damit das Template
  die settings.json nicht mit einem Default-Modell (Opus 5) überschreiben kann.
- **IntelliJ MCP**: über den sbx MCP Gateway (`mcp__mcp-gateway__<tool>`), keine direkte `mcpServers.idea`-Config
- **StatusLine**: `bash ~/.claude/statusline.sh` – zeigt Modell, Kontext-Tokens, Kosten, geänderte Zeilen und Session-Dauer
- **SessionStart-Hook**: führt die Sandbox-Checks aus und übergibt den Report als System-Message
  (StatusLine + Hooks liegen in `managed-settings.json` unter `/etc/claude-code/` – höchste Precedence,
  Template-sicher, kein Settings-Race beim Start, siehe [session-start-hook-fix.md](docs/session-start-hook-fix.md))
- **Permission-Whitelist (kanonisch: `permissions.yaml`)**: siehe Abschnitt "IntelliJ MCP Zugriff einschränken"

> **Hinweis:** Der Entrypoint `claude-entrypoint` merged die Kit-Felder aus `settings.kit.json` (und das
> MCP-Gateway in `~/.claude.json`) **vor** dem CLI-Start — u.a. `defaultMode: default` (damit `permissions.ask`
> für die K8s-Schreib-/Exec-Tools greift) und die Permission-Listen. Das Modell wird zusätzlich fest über die
> Env-Variablen erzwungen. Nach Änderungen am Kit das Image neu bauen (`build-and-publish-claude-v3-image`).

Die StatusLine (`~/.claude/statusline.sh`) wird beim Sandbox-Build aus
[dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills) installiert.

## Automatisierter Kit-Test

Die 6 Agent-Szenarien (OpenCode v3, OpenCode 2, Claude v3, Mammouth, Mistral Vibe, Pi) lassen sich lokal automatisiert testen —
`local-test-kits.py` (cross-platform, Windows + Linux/macOS) validiert alle Kits, prüft die
Secrets, baut pro Szenario eine Sandbox, prüft Tools/Config/Startup-Checks und räumt danach auf.

Als **Workspace** mounten die Szenarien den **Repo-Root** (`--workspace <pfad>` bzw. `$WORKSPACE_DIR`
übersteuert; Default ist nicht das Aufrufverzeichnis). Der Test startet den Agenten nicht und schreibt
nichts ins Workspace.

Alle 6 Szenarien (ohne `--keep`: Sandboxes werden wieder entfernt):

```bash
python local-test/local-test-kits.py
```

Sandboxes nach dem Test behalten:

```bash
python local-test/local-test-kits.py --keep
```

Nur Kit-Validierung, keine Sandboxes:

```bash
python local-test/local-test-kits.py --validate-only
```

Lokales Testen in **Windows PowerShell** (Docker Desktop nativ):

Alle 6 Szenarien (ohne `--keep`: Sandboxes werden wieder entfernt):

```powershell
python .\local-test\local-test-kits.py
```

Sandboxes nach dem Test behalten:

```powershell
python .\local-test\local-test-kits.py --keep
```

Nur Kit-Validierung, keine Sandboxes:

```powershell
python .\local-test\local-test-kits.py --validate-only
```

Voraussetzungen: Docker läuft (auf Windows nativ oder im Ubuntu-WSL-Setup), `sbx` im PATH,
globale Secrets gesetzt (`github`, `github-maven`, `anthropic`, `mammouth`, `mistral`, `context7`).
Das Mistral-Vibe-Szenario nutzt lokal den zuletzt **lokal** gebauten Stand (`<IMAGE_PREFIX>/sbx-mistral-vibe:local`, Default Docker Hub, gesetzt von der Run-Config `build-and-publish-mistral-vibe-image`) — also vorher einmal `python local-test\build-and-publish-mistral-vibe-image.py` ausführen. CI/e2e nutzt dagegen `VIBE_IMAGE_TAG`: auf `master`/Nightly den Release-Tag `<pin>`, auf Branches/PRs das publizierte Master-`:latest` (das Branch-Image wird stattdessen im Build-Job auf den Pin geprüft).

### GitHub Actions (CI)

Die Tests laufen zusätzlich automatisiert in GitHub Actions (`.github/workflows/`):

- **`validate.yml`** — bei jedem Push/PR + alle 2 Tage (gerade Tage, 18:00 UTC): installiert eine **gepinnte `sbx`-Version**
  (`SBX_VERSION` aus `.github/workflows/validate.yml`), meldet sich via `sbx login` an Docker an (`DOCKER_USERNAME`/`DOCKER_PAT`,
  mit Secret-Service-Setup — sbx >= v0.47.0 verlangt eine Docker-Session für `sbx kit validate`; bei Fork-PRs
  übersprungen, da keine Secrets), validiert die v3-Kits über den Kit-Builder (`sbx kit validate` ohne
  `--offline`; `./opencode-v3-agent/`, `./opencode2-v3-agent/`, `./claude-v3-agent/`, `./mammouth-agent/`, `./mistral-vibe-agent/`,
  `./pi-agent/`) und prüft, dass die Install-Skript-Kopien
  (`files/home/.local/bin/`) in allen Kits identisch sind, sowie dass der Vibe-Image-Tag in
  `args.version.default` im Descriptor zum `ARG VIBE_VERSION` im Dockerfile passt.
- **`e2e.yml`** — bei jedem Push/PR + wöchentlich Montag (00:00 UTC): baut echte Sandboxes für
  alle 6 Szenarien (`local-test-kits.py opencode-v3|opencode2|claude-v3|mammouth|mistral-vibe|pi --ci --skip-v3-builder`) mit KVM-Zugriff,
  Fork-PRs laufen nicht (keine Secrets-Exposition).
- **`build-and-publish-mistral-vibe-image.yml`** — baut/publiziert das gepinnte Vibe-Image (multi-arch amd64+arm64 über native Runner + `imagetools create`)
  unter `<IMAGE_PREFIX>` (Repo-Variable `IMAGE_PREFIX`, Default `docker.io/domboeckli`). Wird vom `e2e`-Workflow als `publish-image`-Job vor der Matrix aufgerufen; zusätzlich manuell
  via `workflow_dispatch` (Build-only möglich über den `push`-Input). Bei `push: false` (Branches, `schedule`) lädt der Build das Image (`load`) und ein Verify-Step prüft die eingebackene Vibe-Version gegen `ARG VIBE_VERSION`
  (`docker run --entrypoint vibe <img> --version`); analog prüft `build-and-publish-mammouth-image.yml` die Mammouth-CLI-Version gegen `ARG MAMMOUTH_VERSION`.
  (Tag-Muster `<basever>-<branch-slug>.<YYYYMMDDHHMMSS>` + Moving-Tag `<slug>`; Master-Images
  `<basever>`/`latest` bleiben). Auslöser: **push auf `master`** (Feature-Images nach dem Merge
  obsolet → alle löschen), **nightly 04:25 UTC** (verwaiste Snapshots älter als `max-age-days`) und
  `workflow_dispatch` mit `dry-run` (Default an). Skript:
  Zusätzlich werden **untagged Kind-Manifeste** (Plattform/Attestation) gelöscht, die von **keinem**
  verbleibenden Index mehr referenziert werden (echte Orphans); Live-Images (`<basever>`/`latest`)
  bleiben unangetastet (Referenz-Check via Registry-API, fail-safe).
  In den Image-Builds ist `provenance`/`sbom` **deaktiviert** (keine Attestation-Manifeste → weniger
  Package-Bloat).
  soft-gelöschte Packages zählen 7 Tage weiter gegen das Storage-Kontingent; endgültiges Löschen gibt
  Speicher sofort frei (via `purge-recycle-bin` steuerbar, Default an).

> Die **gepinnte `sbx`-Version** (`SBX_VERSION`) wird von Renovate aktualisiert
> (`customManager` für `docker/sbx-releases`, `github-releases`-Datasource).
>
> Die Offline-Referenz `opencode-v3-agent/files/home/sbx-cli.md` (→ `~/sbx-cli.md` in der Sandbox) wird per
> `python local-test/regenerate-sbx-doc.py [<version>]` aus der Release-Binary neu erzeugt
> (Default: `SBX_VERSION` aus `validate.yml`). `local-test-kits.py --validate-only` vergleicht die
> dokumentierte Version mit dem gepinnten `SBX_VERSION` und schlägt fehl bei Abweichung
> (inkl. Hinweis aufs Regen-Skript).
>
> `--validate-only` prüft zusätzlich die **CLI-Pins**: `OPENCODE_VERSION` (npm `opencode-ai`, 1.x), `OPENCODE2_VERSION` (npm `@opencode/cli`, 2.x) und
> `CLAUDE_VERSION` (npm `@anthropic-ai/claude-code`) direkt am jeweiligen Dockerfile-`ARG` (Single Source of Truth, Issue #184; keine Konstanten/Workflow-Variablen mehr); die gemeinsame Basis der
> Custom-Workload-Kits (`docker.io/sbx/shell-docker-image:latest`) wird gegen die erwartete Docker-verwaltete Basis
> geprüft (Konstante `SHELL_BASE_IMAGE_EXPECTED` und die Doku-Digests werden per Renovate-Custom-Manager im selben
> gruppierten PR wie die Dockerfiles mitgezogen), die **Mammouth-CLI-Pin** (`VERSION=` im spec-install) gegen das latest GitHub-Release (`mammouth-ai/code`)
> und die **Mistral-Vibe-Pin** (`ARG VIBE_VERSION` im Dockerfile, Image-Tag in der spec, gemeinsame Custom-Workload-Basis)
> gegen die latest PyPI-Version (`mistral-vibe`) — alle **warnen** (gelb), sobald eine neuere Version
> existiert (Renovate-Tracking, s. o.). Die **Bruno-CLI-Pin** (`@usebruno/cli@<v>` in allen drei Specs +
> Tooling-Dockerfiles) wird auf Drift geprüft (fail) und gegen die latest npm-Version verglichen (warn).
> Dasselbe gilt für die **MCP-Inspector-Pin** (`@modelcontextprotocol/inspector@<v>`, Issue #231).

## Startup Checks

Beim Start jeder Session prüft das Kit automatisch die Tooling-Verfügbarkeit
(Context7, gh, Java/Maven, Docker, kubectl, Helm, Kafka, Bruno, MCP-Inspector, Skills, SonarCloud) und zeigt den
Report als `[startup-checks] ...` an. MCP-/Curator-Status steht live in der **MCP & Host Systems**-Box (nicht im Report, Issue #234):

```
[startup-checks] ctx7:OK gh:OK java/maven:OK docker:OK kubectl:OK helm:OK kafka:OK bruno:OK mcp-inspector:OK skills:OK sonar:OK
```

- **OpenCode**: Ein Server-Plugin führt die Checks sofort beim Start aus, injiziert den Report in den
  System-Prompt und schreibt ihn nach `~/.config/sandbox-kit/startup-checks.report`. Ein TUI-Plugin
  (Auto-Session) startet direkt im Session-View, sodass die Sidebar mit den Blöcken **Startup checks**,
  **Skills** und **MCP & Host Systems** sofort sichtbar ist – ohne ersten Prompt. Der
  **MCP & Host Systems**-Block zeigt live (alle 10s, via `~/.config/sandbox-kit/check-infra.sh`) die
  **MCP-Server** über den sbx-Gateway (`~/.local/bin/mcp-check.sh`: ein MCP-Handshake → `mcp-gateway`, `mcp-idea`,
  `mcp-k8s`, `mcp-docker` (Docker-MCP + Host-Daemon-Health via `docker_status`, 0.13.0+; ältere Host-Registrierungen: Tool-Presence), `mcp-browser` (Playwright-MCP-Tools vorhanden, erkannt über `browser_snapshot`; host-seitig, Firefox), `mcp-client` (Agent-Config deklariert Gateway/Curator), `mcp-curator` (lokaler Curation-Proxy `127.0.0.1:7337`; Live-Durchlass `mcp-curator: OK <advertised>` bzw. `OK 43 (+21 enabled)`, `OFF` ohne Curator) und `mcp-tools` (deep, nur e2e/manuell via `MCP_CHECK_DEEP=1`; nicht in der 10s-Box); die Sandbox hält **keine** kubeconfig (Issue #40) und **keinen** Host-Docker-Port
  (Issue #165)). MCP-Server stehen in einer Zeile. Zusätzlich zeigt der Block je MCP-Server `allow/ask/Total` (z. B. `mcp-gateway: OK allow:<a>, ask:<b>, Total:<t>`), berechnet aus dem generierten Permission-Block + Gateway-`tools/list`; `ask` ist bei Vibe/Pi faktisch `deny`. Diese per-Server-Zähler sind statisch (Policy-Baseline aus `mcp-policy.json`); nur die `mcp-curator`-Zeile ist live. Gebounded per `timeout`.
- **Claude Code**: Ein `SessionStart`-Hook übergibt den Report als System-Message (registriert in `managed-settings.json` unter `/etc/claude-code/`).
- **Mammouth Code** (Agent-Kit): Da Fork von OpenCode, werden dieselben Server-/TUI-Plugins aus `~/.config/mammouth/plugins/` geladen.
- **Mistral Vibe** (Agent-Kit): Kein Auto-Hook (Vibe hat keinen Session-Hook für den Report) — die Checks laufen manuell; `check-infra.sh` ist nur der Parity wegen enthalten.
- **Pi** (Agent-Kit): Kein Auto-Hook (Pi hat keinen Session-Hook für den Report) — die Checks laufen manuell via `run-checks.sh`; `check-infra.sh` ist für Parität enthalten.
- **Manuell**: `bash ~/.config/sandbox-kit/run-checks.sh`
- **Referenz**: `~/.config/sandbox-kit/startup-checks.md`

Der Agent bestätigt den Status in der ersten Antwort und schlägt bei einem `FAIL` einen Fix vor.

## Installierte Tools

| Tool | Installiert in |
|------|---------------|
| Node.js | `/opt/node` → Symlinks in `/usr/local/bin` (npm-CLIs wie renovate ≥43) |
| Liberica JDK | `/usr/local/java` (vollständige JDK-Binaries via Symlink) |
| Apache Maven | `/opt/maven` |
| uv (inkl. `uvx`) | `/usr/local/bin/{uv,uvx}` (Kit-Tooling; ersetzt Base-uv — Issue #284) |
| shfmt | `/usr/local/bin/shfmt` |
| Docker CLI | `/usr/local/bin/docker` (aus dem Base-Image, alle Kits) |
| Docker Compose (Plugin, Renovate) | `/usr/local/lib/docker/cli-plugins/docker-compose` |
| kubectl | `/usr/local/bin/kubectl` |
| Helm | `/usr/local/bin/helm` (+ `helm4` Symlink) |
| Apache Kafka CLI (Scala 2.13) | `/opt/kafka` + `kafka-*.sh`-Wrapper in `/usr/local/bin` |
| ctx7 | npm global |
| skills | npm global (vercel-labs) |
| prettier | npm global |
| renovate | npm global |
| Bruno CLI (`bru`) | npm global (`@usebruno/cli`, gepinnt; Renovate) |
| MCP Inspector CLI (`mcp-inspector`) | npm global (`@modelcontextprotocol/inspector`, gepinnt; Renovate) |
| MCP-Verbindungs-CLI (`mcpdo`, gleiches npm-Paket; Subcommands `connect`/`tools/list`/`tools/call`) | npm global (`@modelcontextprotocol/inspector`, gepinnt; Renovate) |
| jq | apt (StatusLine-Abhängigkeit) |
| python3 / pip | apt (System-Python) |

> **Konkrete Versionen** sind hier bewusst **nicht** dupliziert (keine Drift) — Single Source of Truth: `*_VER` in `*/files/home/.local/bin/install-tooling.sh` bzw. die `ARG`-Pins in den Kit-Dockerfiles (Renovate-gepflegt).

> **Alle sechs v3-Kits (Issue #254):** Alle basieren auf `docker.io/sbx/shell-docker-image:latest` —
> Docker CLI, Compose und Buildx kommen aus dem Base-Image; Node (der Installer überspringt den Download, wenn das
> Base-Image schon Node >= 24 mitbringt), Liberica JDK, Maven, uv (inkl. `uvx`, Issue #284) usw. installiert
> weiterhin `install-tooling.sh` (wie in allen Kits).

`JAVA_HOME` wird via Kit-`environment.variables` in jeder Shell verfügbar gemacht (Java/Maven liegen über
Symlinks bereits in `/usr/local/bin` und damit auf dem PATH).

## Skills

Das Kit installiert zwei Skill-Bundles nach `~/.agents/skills/` (als `user: "1000"`, via `skills add -g`).

### Matt Pocock ([mattpocock/skills](https://github.com/mattpocock/skills), „grill skills")

Komplettes Repo, **gepinnt auf Release-Tag `v1.3.2`** (`skills add -g -y --all '…#v1.3.2'`; Update-/Pin-Check
`check_mattpocock_skills_update` in `local-test-kits.py`). 38 Skills, u. a.:

- **grilling** — Interview-Runden (Design-Tree) zum Schärfen von Plänen/Entscheidungen
- **grill-me** — Wrapper auf `grilling` (ohne Repo-Kontext)
- **grill-with-docs** — `grilling` + `domain-modeling`, legt ADR/Glossar an
- **domain-modeling** — Domänenmodell/`GLOSSARY.md`/ADR
- **tdd**, **diagnosing-bugs**, **code-review**, **pr**, **research**, **retro**
- **to-spec**/**to-tickets**, **implement**/**implement-spec**, **prototype**, **triage**, **wayfinder**
- **ask-matt** (Router), **writing-for-agents**, **setup-matt-pocock-skills**
- plus `in-progress/`- und `misc/`-Skills (komplettes Repo; teils kurs-/TS-spezifisch)

### Meine Skills ([dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills))

- **camel-matrix** — Camel Spring Boot Kompatibilitätsmatrix
- **cc-best-practices** — Claude Code Best Practices
- **cron-schedule-planner** — GitHub-Actions-Cron-Zeitpläne: Übersicht, Kollisionen, Umverteilung
- **project-references** — Referenzprojekt-Suche
- **skill-best-practices** — SKILL.md Schreib-Guide

> **Skills statt Plugin:** Es wird kein Agent-Plugin/Hook aktiviert — es gibt also keine automatische
> Methodik-Injektion/Auto-Trigger beim Session-Start; Skills werden bei Bedarf über das `skill`-Tool
> geladen. So bleiben die Kit-Regeln (Feature-Branch, kein Auto-Commit, `target/review`-Diff,
> MCP-Permission-Policy aus `permissions.yaml`) maßgeblich. Der Pocock-Pin (`v1.3.2`) wird nicht per
> `skills update` bewegt, sondern über den Tag im Install-Skript (Validate-Check warnt bei neuerem Release).

Skills landen in `~/.agents/skills/` (werden als `user: "1000"` installiert).

> **API-Keys & Secrets:** [`INSTALL.md`](INSTALL.md#5-secrets-registrieren) — alle Services (`sbx secret set`), Konsolen-URLs, Proxy/Platzhalter-Details, Verifikation.

## References

- [Debugging, Analyzing & Logging](docs/debugging-analysis-logging.md)
- [Kubernetes-MCP-Server](docs/mcp/kubernetes-mcp-server.md)
- [Docker-MCP-Server (Host)](docs/mcp/docker-mcp-server.md)
- [Browser-MCP-Server (Playwright, Firefox)](docs/mcp/browser-mcp-server.md)
- [MCP-Gateway: Trust-Boundary & lokale Mitigationen](docs/mcp/mcp-gateway-security.md)
- [IntelliJ MCP Port-Analyse](docs/mcp/intellij-mcp-port.md)
- [Session-Start-Hook-Fix (Claude)](docs/session-start-hook-fix.md)
- [sbx CLI Offline-Referenz](opencode-v3-agent/files/home/sbx-cli.md) (`~/sbx-cli.md` in der Sandbox — generiert aus der Release-Binary; Version siehe Header)
- [Contributing](CONTRIBUTING.md) — issue-first, AI-contribution policy, conventions
- [GitHub Repo](https://github.com/dboeckli/opencode-sandbox-kit) (kanonisch)
- [Docker Sandbox Kits](https://docs.docker.com/ai/sandboxes/customize/kits/)
- [Kit Spec Reference](https://docs.docker.com/ai/sandboxes/customize/kit-reference/)
- [Docker Blog — AI Coding Agent Horror Stories: Security Risks](https://www.docker.com/blog/ai-coding-agent-horror-stories-security-risks/)
