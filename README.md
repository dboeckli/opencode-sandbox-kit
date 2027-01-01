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
- **OpenCode v3** — `opencode-v3-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-opencode` (baut auf `docker.io/sbx/shell-docker-image` auf, OpenCode-CLI via npm `opencode-ai` auf 1.x gepinnt).
- **OpenCode 2** — `opencode2-v3-agent/` (**Kit-Spec v3**, `kind: workload`, Issue #266), eigenes Image `docker.io/domboeckli/sbx-opencode2` (baut auf `docker.io/sbx/shell-docker-image` auf, OpenCode-2-CLI via npm `@opencode/cli` auf 2.x gepinnt; V2-Plugin-API + `cli.json`).
- **Claude Code v3** — `claude-v3-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes Image `docker.io/domboeckli/sbx-claude` (baut auf `docker.io/sbx/shell-docker-image` auf, Claude-CLI via npm `@anthropic-ai/claude-code` gepinnt).
- **Pi Coding Agent** — `pi-agent/` (**Kit-Spec v3**, `kind: workload`), eigenes gepinntes Image `docker.io/domboeckli/sbx-pi-agent`, Entrypoint `pi`; identisches Tooling wie die anderen Kits, MCP-Gateway direkt in `~/.pi/agent/mcp.json`, Read-only-Guard als Pi-Extension.

> **Setup-Anleitung:** [`INSTALL.md`](INSTALL.md) — Voraussetzungen, Docker-Desktop-Setup, IntelliJ MCP, Secrets (`sbx secret set`), Verifikation.

> **Troubleshooting & Caveats:** [`docs/operations/troubleshooting.md`](docs/operations/troubleshooting.md) — KVM/WSL2, IntelliJ-MCP, Mistral-Rate-Limits, Kit-Spec v3, Skills.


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
> kein `buildx prune`). Details: [`docs/operations/docker-disk-cleanup.md`](docs/operations/docker-disk-cleanup.md).

> **Clipboard (optional):** Sandbox → Host-Textkopie ist seit sbx v0.51 opt-in — einmalig
> `sbx settings set clipboard.textCopy true` (plus `clipboard.imagePaste true` für Screenshots). Ohne das
> schlägt Copy in Pi/OpenCode fehl (Pi meldet irreführend „Clipboard unavailable …"). Details:
> [`docs/operations/prerequisites.md`](docs/operations/prerequisites.md), [`docs/operations/troubleshooting.md`](docs/operations/troubleshooting.md).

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


## Documentation

- [Architecture (arc42)](docs/architecture/README.md)
- [Installation](docs/operations/installation.md) · [Prerequisites](docs/operations/prerequisites.md) · [Authentication & Secrets](docs/operations/auth-secrets.md)
- [Images & Versions](docs/operations/images.md) · [Testing](docs/operations/testing.md) · [Tooling](docs/operations/tooling.md) · [Skills](docs/operations/skills.md)
- [Agent Kits](docs/operations/kits.md) · [Host MCP Servers](docs/operations/mcp/README.md) · [Startup Checks](docs/operations/startup-checks.md)
- [Git Workflow](docs/operations/git-workflow.md) · [Troubleshooting](docs/operations/troubleshooting.md) · [References](docs/operations/references.md)
- [Glossary](GLOSSARY.md) · [ADR directory](docs/adr/README.md)
