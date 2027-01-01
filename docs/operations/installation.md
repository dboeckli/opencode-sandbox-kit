# Installation


Setup für das opencode-sandbox-kit (OpenCode / OpenCode 2 / Claude Code / Mammouth Code / Mistral Vibe / Pi in Docker-Sandboxes).
Ausführliche Doku: [`README.md`](../../README.md) (Architektur, Kits, Auth-Details),
[`docs/operations/prerequisites.md`](prerequisites.md) (kompakte Gesamtübersicht), [`AGENTS.md`](../../AGENTS.md) (alle Befehle).

## 1. Voraussetzungen (Windows-Host)

| Voraussetzung | Beschreibung | Benötigt für |
|---------------|--------------|--------------|
| **Docker Desktop** (Windows) | Laufender Docker Daemon — nativ **oder** Ubuntu-WSL-Setup (Laufzeitumgebung: **Ubuntu 26.04**) | Sandbox-Ausführung |
| **`sbx` CLI** | Docker Sandbox CLI, `sbx` im PATH — Installation: <https://docs.docker.com/sandboxes-cli/install/> | Sandbox erstellen / verwalten |
| **KVM-Zugriff (WSL2)** | Zugriff auf `/dev/kvm` für die MicroVM (nerdbox) | Sandbox-VM starten |
| **IntelliJ IDEA** | MCP-Server (2025.2+ integriert) auf `127.0.0.1:64615` (Port 64615 seit IDEA 2026.2.2, davor 64342) + Firewall-Freigabe Port 64615 | IntelliJ MCP (optional) |
| **API-Keys / Secrets** | globale Secrets, vom Proxy verwaltet — liegen nie im Sandbox-Filesystem | je nach Agent (siehe Abschnitt 5) |

> **WSL als Alternative:** Standard ist Windows PowerShell + Docker Desktop. Das Kit läuft aber auch aus einem
> **Ubuntu-WSL-Setup** heraus (Laufzeitumgebung dort: **Ubuntu 26.04**). `sbx run` / `sbx exec`
> und die IntelliJ-MCP-Anbindung über den sbx MCP Gateway funktionieren dort genauso — inkl.
> Secret-Injection (gh/ctx7) und Network-Allow-List.

### `sbx` CLI aktualisieren (winget)

Die sbx-Version ist im Repo gepinnt (`.github/workflows/validate.yml` → `SBX_VERSION`, via Renovate).
Auf dem Windows-Host aktualisieren:

```powershell
winget list Docker.sbx            # installierte Version prüfen
winget upgrade Docker.sbx         # Upgrade auf die neueste Version
winget upgrade -h Docker.sbx      # silent (ohne UI)
```

Falls `winget upgrade` nichts findet (Paket nicht als updatebar gelistet):

```powershell
winget install --id Docker.sbx -e --accept-source-agreements
```

Danach eine neue Shell öffnen und `sbx version` prüfen. `local-test-kits.py --validate-only` warnt, wenn die
installierte sbx älter als der Repo-Pin ist; bei einem Versionssprung zusätzlich `sbx-cli.md` neu erzeugen:
`python local-test/regenerate-sbx-doc.py v<version>`.

### Clipboard (Kopieren/Einfügen)

Sandbox → Host-**Textkopie** ist seit sbx **v0.51** opt-in (`clipboard.textCopy`, Default `false`). Ohne Opt-in
liefert der von `sbx` injizierte `wl-copy`-Shim HTTP 403 — Pi meldet dann irreführend
`Clipboard unavailable: install 'wl-clipboard' ('wl-copy') or check Wayland access`, OpenCode kopiert (ohne
OSC-52-fähiges Terminal) ebenfalls nicht. Text-**Paste** (Host → Sandbox) braucht keine Einstellung.

```powershell
sbx settings set clipboard.textCopy true      # Sandbox → Host-Clipboard
sbx settings set clipboard.imagePaste true    # optional: Bilder/Screenshots per Ctrl+V
```

Gilt sofort für laufende Sandboxes (kein Recreate). Verifikation: `sbx settings get clipboard.textCopy` → `true`,
in der Sandbox `printf test | wl-copy` → Exit 0. Details: [`docs/operations/troubleshooting.md`](troubleshooting.md).

## 2. Docker Desktop konfigurieren

> **Docker CLI in der Sandbox:** Das Kit installiert die Docker CLI (statisches Binary). Jede Sandbox hat einen
> **isolierten Docker Daemon** im eigenen MicroVM (nerdbox) — kein Host-Socket-Mount nötig, Docker-Befehle
> funktionieren direkt. Der Docker Socket kann nur beim **Erstellen** der Sandbox gemountet werden, nicht nachträglich.

1. **Host-Docker-Zugriff** (optional) über einen **lokalen Docker-MCP-Server** — kein offener `2375`-Port:
   `uvx` installieren und den Server host-seitig registrieren
   (`sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==<pin>,mcp-server-docker"`), dann Sandbox mit `--static-mcp idea,k8s,docker`.
   Details: [`docs/operations/mcp/docker-mcp-server.md`](mcp/docker-mcp-server.md) (Issue
   #165). Ohne diesen Schritt hat die Sandbox nur
   ihren **isolierten Docker-Daemon** (eigene MicroVM) — Host-Container sind dann nicht sichtbar.
2. **Kubernetes** (optional): Docker Desktop → **Settings → Kubernetes → "Enable Kubernetes"**. Zugriff aus der
   Sandbox über den host-seitigen Kubernetes-MCP-Server (`docs/operations/mcp/kubernetes-mcp-server.md`, Issue
   #40) — `sbx mcp add k8s …`, dann
   `--static-mcp idea,k8s,docker`. **Kein** kubeconfig-Mount und **kein** offener `2375`-Port mehr nötig.

## 3. IntelliJ MCP Server aktivieren und Gateway-Registrierung

Damit der Agent die IntelliJ-MCP-Tools nutzen kann, muss auf dem Windows-Host die IDE als
MCP-Server laufen:

1. **IntelliJ IDEA 2025.2 oder neuer** installieren — seit 2025.2 ist ein MCP-Server in der IDE integriert
   (Version 2026.2.1 bietet Streamable HTTP unter `/stream` und klassisches SSE unter `/sse`).
2. **MCP Server Plugin aktivieren**: Das Plugin ist gebündelt und standardmäßig aktiviert. Falls
   die IntelliJ-MCP-Tools nicht verfügbar sind, den Plugin-Status unter **Settings → Plugins** prüfen
   (`MCP Server` muss aktiviert sein).
3. **Aktuellen MCP-Port ermitteln** — der Port ist **nicht fest** und kann sich bei jedem Start/Update
   ändern (jetzt beobachtet: `64615`, davor `64342`). Den tatsächlich verwendeten Port zeigt die IDE unter
   **Settings → Tools → MCP Server** → Client-Config „Copy Config" (Stream-URL
   `http://127.0.0.1:<port>/stream`). Optional auf dem Host gegenprüfen, welcher Port wirklich lauscht:
   ```powershell
   Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -ge 64000 } | Select-Object LocalPort,OwningProcess | Sort-Object LocalPort
   ```
   Erwartet: `64615` mit `OwningProcess` = PID der laufenden `idea64`. Kommt nach einem Neustart von
   IDEA/Rechner ein anderer Port, `<port>` unten entsprechend anpassen.
4. **Port `<port>` (aktuell 64615) in der Windows-Firewall freigeben** (nötig für den Zugriff vom Host-Gateway aus).
5. **Router-only Mode für nicht-ACP-Clients deaktivieren** (Issue #95): Der IntelliJ-MCP-Server kann Tools
    unter **Settings → Tools → MCP Server** als *Router-only* markieren. Ist der **Router-only Mode** auf
    **„All agents"** gestellt, versteckt der Server alle markierten Tools vor dem sbx MCP Gateway — der Agent
    sieht dann **keine** `mcp-gateway_*`-Tools (nur die Gateway-Meta-Tools `code-mode`/`execute_tool`/`mcp-exec`).
    Fix: Die Auswahl auf **„ACP agents only"** stellen (Router-only gilt dann nur für ACP-native Agenten, der
    sbx-Gateway-Client erhält die Tools direkt). Nach der Umstellung die Sandbox **neu erzeugen**, damit der
    Gateway eine frische Verbindung aufbaut (siehe Schritt 3 unten). Verifikation: `tools/list` in der Sandbox
    enthält dann `git_status`, `search_symbol`, `get_symbol_info`, … direkt.

**Gateway-Registrierung (Issue #57, dokumentierter Weg):** Das Kit konfiguriert IntelliJ MCP **nicht** mehr
direkt in den Agent-Configs. Stattdessen wird der Server einmalig auf dem Host registriert und über den
**sbx MCP Gateway** in die Sandbox geliefert:

```powershell
# 0. Vorher Schritt 3 ausführen: aktuellen Port ermitteln (Settings → Tools → MCP Server).
# 1. Registrieren (Endpoint /stream = Streamable HTTP; --skip-ssrf-check, da Loopback-Host; <port> = ermittelter Port)
sbx mcp add idea --url http://localhost:<port>/stream --skip-ssrf-check   # aktuell: http://localhost:64615/stream

# 2. Verifikation (Port muss dem in Schritt 3 ermittelten entsprechen)
sbx mcp ls          # erwartet: idea   remote   ✓ ready
sbx mcp inspect idea # erwartet: URL http://localhost:<port>/stream, Transport: streamable-http

# 3. Sandbox mit --static-mcp idea erzeugen (oder nachträglich sbx mcp load idea --sandbox <name>)
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea
```

> Für **OpenCode 2** analog `sbx run ./opencode2-v3-agent/ ...` bzw.
> `sbx run docker.io/domboeckli/sbx-opencode2:latest ...` (eigene Image-Linie, Issue #266).

> **Warum nicht `/sse`?** Der sbx MCP Gateway spricht bei Remote-Servern Streamable HTTP (POST `initialize`).
> `/sse` ist klassisches SSE → `Method Not Allowed` (405). Der IntelliJ-Server bietet beide Transporte;
> für den Gateway ist `/stream` der richtige Endpoint.

> Optional (z. B. für weitere MCP-Server im Kit): unter **Settings → Tools → MCP Server** die SSE-URL
> `http://127.0.0.1:64615/sse` als Server registrieren. Für die Kit-Nutzung ist das nicht nötig.

> **Port ist dynamisch — kann sich bei JEDEM Start ändern (IDEA 2026.2.x):** Der MCP-Server wählt seinen Port
> beim Start **dynamisch** (JetBrains-Statement in YouTrack IJPL-248682). D. h. nach einem Update **oder einem
> Neustart von IDEA/Rechner** kann ein anderer Port aktiv sein — die Verbindung bricht dann (wieder) ab. Vor jeder
> Nutzung gilt deshalb: **Schritt 3 ausführen** (Port in *Settings → Tools → MCP Server* verifizieren), dann
> Registration (`<port>`) und ggf. Sandbox-Allowlist anpassen. `64342` (davor) und `64615` (2026.2.2) sind nur
> beobachtete Werte. Dauerlösung = offener Feature-Request **IJPL-207839** (konfigurierbarer Port) — beobachten.
> Details + Analyse: `docs/operations/mcp/intellij-mcp-port.md`.

### IntelliJ MCP Zugriff einschränken (kanonisch: `permissions.yaml`)

Die Rechte **aller sechs Kits** werden aus der kanonischen **`permissions.yaml`** generiert
(`tools/gen-mcp-permissions.py`); die effektive `deny`-Liste steht in `docs/operations/mcp/permissions-report.md`.
**Keine** Duplizierung der Tool-Listen hier. Deny-by-default, letzte passende Regel gewinnt:
Read-only-Tools = `allow`, K8s-/Docker-/IDE-Schreib-/Exec-Tools = `ask` (Vibe/Pi: `deny`, kein Prompt),
`configuration_view` = `deny`. `execute_run_configuration` ist überall `ask` (keine Run-Config-Einschränkung).
Die Agent-Configs werden daraus erzeugt: OpenCode/Mammouth `permission`, OpenCode 2 `permissions[]`,
Claude `settings.json`/`settings.kit.json`, Vibe/Pi Guard-Hooks (fail-closed). Drift prüft
`local-test-kits.py --validate-only`.

> Config und Plugins/Hooks werden beim Start geladen (kein Hot-Reload) — nach Änderungen opencode/mammouth/claude/vibe neu starten.

## 4. Kit-Quellen freigeben (Remote-Git-Kits)

Einmalig nötig, bevor Kits direkt aus GitHub (kanonisch) bezogen werden
(z. B. `sbx run docker.io/domboeckli/sbx-opencode:latest` bzw. `…/sbx-opencode2:latest` — die v3-Workloads kommen aus der Registry):

```powershell
sbx settings set kit.allowedSources --% "[\"docker.io/\",\"github.com/dboeckli/\"]"
```

## 5. Secrets registrieren

See [Authentication and Secrets](auth-secrets.md) — secret registration, API key consoles, bindings and verification.

## 6. Sandbox starten

> **Host-MCP-Server vorab registrieren** (einmalig): IntelliJ (Abschnitt 3) `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`,
> Kubernetes (`docs/operations/mcp/kubernetes-mcp-server.md`) und Host-Docker (`docs/operations/mcp/docker-mcp-server.md`) via `sbx mcp add k8s …`/`sbx mcp add docker …`.
> — dann `--static-mcp idea,k8s,docker` in den `sbx run`-Kommandos verwenden (bzw. `sbx mcp load <name> --sandbox <name>`
> für bereits laufende Sandboxes; die `--static-mcp`-Menge ist beim Erstellen fixiert).

```powershell
# Alle Kits sind v3-Workloads mit eigenen Images (Template + Tooling + Config), lokal gebauter
# Tag :local (vorher Run-Config build-and-publish-<name>-v3-image bzw. build-and-publish-mammouth-image /
# build-and-publish-mistral-vibe-image / build-and-publish-pi-image ausfuehren; der Release-Tag
# :<version>/:latest entsteht erst beim Master-Publish).

# OpenCode v3 (v3-Workload): lokaler Build-Tag :local
# (vorher Run-Config build-and-publish-opencode-v3-image); Release-Image via Workflow build-and-publish-opencode-v3-image.yml
# OpenCode 2 analog: Run-Config build-and-publish-opencode2-image / Workflow build-and-publish-opencode2-image.yml
sbx run docker.io/domboeckli/sbx-opencode:local `
    --skills=off `
    --static-mcp idea,k8s,docker

# Claude Code v3 (v3-Workload): lokaler Build-Tag :local
# (vorher Run-Config build-and-publish-claude-v3-image); Release-Image via Workflow build-and-publish-claude-v3-image.yml
sbx run docker.io/domboeckli/sbx-claude:local `
    --skills=off `
    --static-mcp idea,k8s,docker

# Mammouth Code (v3-Workload): lokaler Build-Tag :local
# (vorher Run-Config build-and-publish-mammouth-image); Release-Image via Workflow build-and-publish-mammouth-image.yml
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker

# Mistral Vibe (v3-Workload): lokaler Build-Tag :local
# (vorher Run-Config build-and-publish-mistral-vibe-image); Release-Image via Workflow build-and-publish-mistral-vibe-image.yml
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker

# Pi Coding Agent (v3-Workload): sbx baut das Kit-Verzeichnis (oder publiziertes Image
# docker.io/domboeckli/sbx-pi-agent:local verwenden, vorher Run-Config build-and-publish-pi-image)
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker
```

Projekt einbinden + Kubernetes-/Host-Docker-Support:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    "C:\development\projects\dein-projekt" `
    "C:\development\maven-repo:ro"
```

Weitere Varianten (Remote-Git-Kit/Registry-Image, Ubuntu-WSL-Pfade): [Commands](#commands) und
[README Quickstart](../../README.md#quickstart).

## 7. Verifikation

```powershell
python local-test\local-test-kits.py --validate-only   # Kit-Validierung (alle Kits) + Drift-Checks
python local-test\local-test-kits.py                   # Volltest (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi)
```

IntelliJ Run-Configs (alternativ): `local-test-kits-validate-only`, `local-test-kits-full` (siehe `.run/`).

**IntelliJ-MCP-Tools prüfen** (nach Schritt 3.5 Router-only-Umstellung): Die Sandbox-Session muss die
`mcp-gateway_*`-Tools exponiert haben. Schnelltest auf dem Host (frische Gateway-Session):

```powershell
sbx exec <sandbox> bash -c "curl -s -m 10 http://mcp-gateway.docker.internal/mcp -X POST -H 'Content-Type: application/json' -H 'Authorization: Bearer proxy-managed' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}' | grep -c git_status"
# erwartet: 1 (Tool ist exponiert) — bei 0 ist der Router-only Mode noch auf "All agents"
```

Alternativ in der Agent-Session prüfen, ob Tools wie `mcp-gateway_git_status` / `mcp-gateway_search_symbol`
verfügbar sind. Sind nur `code-mode`/`execute_tool`/`mcp-exec` sichtbar → Router-only Mode wiederholen
(Settings → Tools → MCP Server → **„ACP agents only"**) und Sandbox neu erzeugen.

## Commands


- `python local-test/local-test-kits.py --validate-only` — validate all kits (v3 via kit builder); run it after every change and report the output as evidence before committing
- `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` — einmalig (IntelliJ MCP auf dem Host registrieren; Voraussetzung für `--static-mcp idea`, siehe Abschnitt "IntelliJ MCP")
- `sbx mcp add k8s …` / `sbx mcp add docker …` / `sbx mcp add browser …` — einmalig (host-seitigen Kubernetes-, lokalen Docker- bzw. Browser-MCP-Server (Playwright, Firefox) am sbx MCP Gateway registrieren; Voraussetzung für `--static-mcp …k8s…`/`…docker…`/`…browser…`, siehe `docs/operations/mcp/kubernetes-mcp-server.md`, `docs/operations/mcp/docker-mcp-server.md` bzw. `docs/operations/mcp/browser-mcp-server.md`)
- Test the OpenCode v3 workload (Kit-Spec v3, eigenes Image `docker.io/domboeckli/sbx-opencode`): Image bauen (Run-Config `build-and-publish-opencode-v3-image`, Tag `:local`) oder direkt aus dem Verzeichnis starten:
  ```powershell
  sbx run ./opencode-v3-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Test the OpenCode 2 workload (Kit-Spec v3, eigenes Image `docker.io/domboeckli/sbx-opencode2`, Issue #266): Image bauen (Run-Config `build-and-publish-opencode2-image`, Tag `:local`) oder direkt aus dem Verzeichnis starten:
  ```powershell
  sbx run ./opencode2-v3-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Test the Claude Code v3 workload (Kit-Spec v3, eigenes Image `docker.io/domboeckli/sbx-claude`): Image bauen (Run-Config `build-and-publish-claude-v3-image`, Tag `:local`) oder direkt aus dem Verzeichnis starten:
  ```powershell
  sbx run ./claude-v3-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Run the dedicated Mammouth agent kit (v3 workload, entrypoint `mammouth-entrypoint` — seedet die Model-Picker-Favoriten vor dem TUI-Start, dann `exec mammouth`; eigenes Image `docker.io/domboeckli/sbx-mammouth`, Tooling + CLI vorgebacken — kein `--template`). Für die lokale Entwicklung `:local` verwenden (vorher Run-Config `build-and-publish-mammouth-image`); Release via `build-and-publish-mammouth-image.yml` (`workflow_dispatch`/Push auf `master`):
  ```powershell
  sbx run docker.io/domboeckli/sbx-mammouth:local `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Run the dedicated Mistral Vibe agent kit (v3 workload; eigenes gepinntes Image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>`, Descriptor + Dockerfile — kein `--template` nötig). Für die lokale Entwicklung `:local` verwenden (vorher Run-Config `build-and-publish-mistral-vibe-image`); Release-Image via `build-and-publish-mistral-vibe-image.yml` (`workflow_dispatch`/Push auf `master`):
  ```powershell
  sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Run the dedicated Pi agent kit (Kit-Spec v3, `kind: workload`; eigenes Image `docker.io/domboeckli/sbx-pi-agent:<pi-version>`, Descriptor + Dockerfile, Entrypoint `pi` — kein `--template`, kein `--kit-arg`). Für die lokale Entwicklung `:local` verwenden (vorher Run-Config `build-and-publish-pi-image`); Release-Image via `build-and-publish-pi-image.yml` (`workflow_dispatch`/Push auf `master`). Alternativ baut `sbx` direkt aus dem Verzeichnis:
  ```powershell
  sbx run ./pi-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Run the OpenCode v3 workload from a published registry image:
  ```powershell
  sbx run docker.io/domboeckli/sbx-opencode:latest `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Run the OpenCode 2 workload from a published registry image:
  ```powershell
  sbx run docker.io/domboeckli/sbx-opencode2:latest `
      --skills=off `
      --static-mcp idea,k8s,docker,browser
  ```
- Use the kit with another project:
  ```powershell
  sbx run ./opencode-v3-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser `
      "C:\development\projects\spring-6-reactive"
  ```
- Kubernetes- + Host-Docker-Support + Maven-Host-Cache: Kubernetes über den host-seitigen Kubernetes-MCP-Server und Host-Docker über den lokalen Docker-MCP-Server (`--static-mcp idea,k8s,docker,browser`, kein kubeconfig-Mount, kein offener `2375`-Port) und Host-Maven-Repo (read-only) mounten (kubectl/helm im Sandbox-Cluster; Maven nutzt den lokalen Cache, Issue #87):
  ```powershell
  sbx run ./opencode-v3-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser `
      . `
      "C:\development\maven-repo:ro"
  ```
- Kubernetes- + Host-Docker-Support (Claude Code v3):
  ```powershell
  sbx run ./claude-v3-agent/ `
      --skills=off `
      --static-mcp idea,k8s,docker,browser `
      . `
      "C:\development\maven-repo:ro"
  ```
- Kubernetes- + Host-Docker-Support (Mammouth Code):
  ```powershell
  sbx run docker.io/domboeckli/sbx-mammouth:local `
      --skills=off `
      --static-mcp idea,k8s,docker,browser `
      . `
      "C:\development\maven-repo:ro"
  ```
- Kubernetes- + Host-Docker-Support (Mistral Vibe):
  ```powershell
  sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
      --skills=off `
      --static-mcp idea,k8s,docker,browser `
      . `
      "C:\development\maven-repo:ro"
  ```
- `sbx settings set kit.allowedSources --% "[\"docker.io/\",\"github.com/dboeckli/\"]"` — allow GitHub as kit source (required once before remote Git)
- `--skills=off` gehört in **jedes** `sbx run`/`sbx create`: der Host-Shared-Skills-Store wird nicht gemountet (Trust Boundary); die Kit-Skills kommen aus `dboeckli/ai-agent-skills`, nicht vom Host. Nur bei Sandbox-Erstellung wirksam — bestehende Sandbox neu erstellen. Doku: https://docs.docker.com/sandboxes-cli/workflows/agent-skills/
- ctx7 ist im Kit-Image eingebacken (`npm install -g ctx7` im Dockerfile); `npx ctx7 setup --opencode` konfiguriert nur ctx7 für OpenCode (nicht Teil des Kits)
- `npx ctx7 docs /docker/docs <query>` — sbx CLI / sandbox documentation (ctx7 library ID: `/docker/docs`; deckt Commands/Flags + Manuels ab — inkl. generierter CLI-Referenz `data/sbx_cli/*.yaml` —, indexiert aber den Docs-`main`-Branch statt unseres Pins; `/docker/sbx-releases` liefert nur Installation/Releases. Exakte `--help`-Dumps der gepinnten Version: `~/sbx-cli.md`)
- `python local-test/local-test-kits.py` — automate the 6 scenarios (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi): validate kits, check secrets, create sandboxes, run startup checks (**inkl. MCP-Client-Verdrahtung pro Sandbox**: `mcp-client` + `mcp-tools` via `MCP_CHECK_DEEP=1`), remove sandboxes (`--keep` to keep them)
- `python local-test/local-test-kits.py --ci` — CI mode (used by GitHub Actions `.github/workflows/e2e.yml`): fake API keys, no real mammouth/mistral API call (only proxy env wiring)
- `python local-test/local-test-kits.py --validate-only` — only `sbx kit validate` (all kits), no secrets check; v3 kits are always validated through the kit builder (also in full runs; `--skip-v3-builder` falls back to the offline probe for CI scenario runs) (`sbx kit validate ./<kit>/` without `--offline`, builder sandbox `sbx-kit-builder`; falls back to the offline probe with a warning when Docker/KVM is unavailable). No sandbox start (default is starting the sandboxes); includes the Stack Exchange + sbx CLI offline-doc update checks, the install-script sync check, die **Pin-Checks** (`OPENCODE_VERSION` [OpenCode-CLI, npm `opencode-ai`, 1.x], `OPENCODE2_VERSION` [npm `@opencode/cli`, 2.x] und `CLAUDE_VERSION` [Claude-CLI, npm `@anthropic-ai/claude-code`] direkt am Kit-Dockerfile-`ARG` — Single Source of Truth, Issue #184, keine Duplikate in Workflows/`local-test-kits.py`; Basis aller Custom-Workload-Kits = Docker-verwaltete `docker.io/sbx/shell-docker-image`, Issue #254), den **OpenCode-v3/Mammouth Plugin-Dependency-Checks** (exakte Pins + Lockfile + `npm ci`-Preinstall, Issues #290/#306; OpenCode 2: kein `package.json`/`node_modules` als Bootstrap-Guard, Issue #306), den **Mammouth-CLI-Versions-Check** (Pin vs. latest GitHub-Release `mammouth-ai/code`), den **Mistral-Vibe-Versions-Check** (Dockerfile-Pin + spec-Image-Tag + gemeinsame Custom-Workload-Basis vs. latest PyPI `mistral-vibe`), den **Docker-MCP-Server-Versions-Check** (Pin PyPI `mcp-server-docker-dboeckli==<v>` in `docs/operations/mcp/docker-mcp-server.md` vs. latest PyPI-Version, Issue #250/#286), den **Bruno-CLI-Versions-Check** (Pin `@usebruno/cli@<v>` in allen Kit-Dockerfiles, Drift-Check + latest npm), den **MCP-Inspector-Versions-Check** (`@modelcontextprotocol/inspector@<v>`, Issue #231, gleiches Muster), den **Pi-Versions-Check** (Descriptor/Dockerfile-Pin + gemeinsame Custom-Workload-Basis vs. latest npm `@earendil-works/pi-coding-agent`) und den **Node-Baseline-Check** (Issue #138: prüft per Docker best-effort die Node-Version der Basis `docker.io/sbx/shell-docker-image`; warnt, sobald sie ≥ 24 sind → dann `install-tooling.sh node` + `nodejs.org`-Allowlist entfernen)
- `python local-test/regenerate-sbx-doc.py [<version>]` — regenerate `opencode-v3-agent/files/home/sbx-cli.md` (all `--help` outputs) from the pinned `docker/sbx-releases` release binary and sync all six kit copies (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi) (default: `SBX_VERSION` from `.github/workflows/validate.yml`; pass an explicit release tag to override). `local-test-kits.py --validate-only` fails when the documented version diverges from the (Renovate-managed) pin and tells you to run this script



## Release images, CLI versions and WSL


Alle sechs Kits sind v3-Workloads und starten direkt per Image-Ref (`docker.io/domboeckli/sbx-<name>:<tag>`) — die früheren Kit-Configs per `git+…` sind entfallen. Einmalig `kit.allowedSources` freigeben, damit die Registry-Images bezogen werden dürfen (siehe [Schritt 4](#4-kit-quellen-freigeben-remote-git-kits)). `latest` ist der bewegliche master-Publish — für reproduzierbare Läufe den Pin-Tag verwenden.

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

Alle Kits nutzen die von Docker verwaltete `docker.io/sbx/shell-docker-image`-Basis und pinnen ihre jeweilige
CLI — **`OPENCODE_VERSION`** (npm `opencode-ai`, bewusst 1.x), **`OPENCODE2_VERSION`** (npm `@opencode/cli`, bewusst 2.x), **`CLAUDE_VERSION`** (npm `@anthropic-ai/claude-code`),
`MAMMOUTH_VERSION`, `VIBE_VERSION`, `PI_VERSION` — Renovate-managed:

- **OpenCode v3**: `docker.io/domboeckli/sbx-opencode:<tag>` — v3-Workload-Image (Basis `docker.io/sbx/shell-docker-image` + Tooling + Config), `<tag>` = OpenCode-CLI-Version (`OPENCODE_VERSION`)
- **OpenCode 2**: `docker.io/domboeckli/sbx-opencode2:<tag>` — v3-Workload-Image (Basis + Tooling + V2-Config/Plugins), `<tag>` = OpenCode-2-CLI-Version (`OPENCODE2_VERSION`)
- **Claude Code v3**: `docker.io/domboeckli/sbx-claude:<tag>` — v3-Workload-Image (Basis + Tooling + Config), Tag = Claude-CLI-Version (`CLAUDE_VERSION`)
- **Mammouth**: `docker.io/domboeckli/sbx-mammouth:<tag>` — v3-Workload, baut auf `docker.io/sbx/shell-docker-image` auf (Tooling **+ Mammouth-CLI** vorgebacken)
- **Mistral Vibe**: `docker.io/domboeckli/sbx-mistral-vibe:<tag>` — eigenes Image, baut auf `docker.io/sbx/shell-docker-image` auf (`<tag>` = Vibe-Version)
- **Pi**: `docker.io/domboeckli/sbx-pi-agent:<tag>` — v3-Workload (Descriptor + Dockerfile), baut auf `docker.io/sbx/shell-docker-image` auf (schmale Shell-Basis; `<tag>` = Pi-Version)

Die CLI-Pins (`OPENCODE_VERSION`/`OPENCODE2_VERSION`/`CLAUDE_VERSION`) haben ihre **einzige Quelle im jeweiligen Kit-Dockerfile** (`ARG`, Renovate-managed; Issue #184): CI und Tests lesen die Version von dort, Duplikate in den Workflows oder in `local-test-kits.py` gibt es nicht mehr. Die
Basis aller Custom-Workload-Kits (OpenCode v3, OpenCode 2, Claude v3, Mammouth, Mistral Vibe, Pi) ist bewusst die von Docker
empfohlene, nightly neu gebaute `docker.io/sbx/shell-docker-image` (datierter Tag + Digest gepinnt — Renovate aktualisiert beides, wenn das Nightly weiterzieht; der datierte Tag zeigt das Build-Datum im PR).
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
