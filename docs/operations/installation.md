# Installation


Setup für das opencode-sandbox-kit (OpenCode / OpenCode 2 / Claude Code / Mammouth Code / Mistral Vibe / Pi in Docker-Sandboxes).
Related docs: [prerequisites.md](prerequisites.md), [auth-secrets.md](auth-secrets.md), [development.md](development.md), [testing.md](testing.md).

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
(`tools/mcp-curator/gen-mcp-permissions.py`); die effektive `deny`-Liste steht in `docs/operations/mcp/permissions-report.md`.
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

Sandbox start with published release images: [README Quickstart](../../README.md#quickstart).
Local development builds (`:local` tag, directory builds, run configurations): [development.md](development.md).

Host MCP servers must be registered once before starting (`idea`, `k8s`, `docker`, `browser`): [Host MCP Servers](mcp/README.md); pass them via `--static-mcp idea,k8s,docker,browser`.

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

- Local kit development (`sbx run ./<kit>/`, `:local` images, run configurations): [development.md](development.md).
- Validation, local-test automation and IntelliJ run configurations: [testing.md](testing.md).
- Host MCP server registration (`sbx mcp add idea|k8s|docker|browser`): [Host MCP Servers](mcp/README.md).
- `sbx settings set kit.allowedSources --% "[\"docker.io/\",\"github.com/dboeckli/\"]"` — allow registry/GitHub as kit source (required once before registry images; see step 4).
- `--skills=off` belongs in **every** `sbx run`/`sbx create`: the host shared-skills store is not mounted (trust boundary); kit skills come from `dboeckli/ai-agent-skills`, not the host. Only effective at sandbox creation — recreate existing sandboxes. Docs: https://docs.docker.com/sandboxes-cli/workflows/agent-skills/
- ctx7 is baked into the kit image (`npm install -g ctx7` in the Dockerfile); `npx ctx7 setup --opencode` configures ctx7 for OpenCode only (not part of the kit).
- `npx ctx7 docs /docker/docs <query>` — sbx CLI/sandbox documentation (ctx7 library ID `/docker/docs`; covers commands/flags and manuals incl. the generated CLI reference `data/sbx_cli/*.yaml`, but indexes the docs `main` branch instead of our pin; `/docker/sbx-releases` only has installation/releases). Exact `--help` dumps of the pinned version: `~/sbx-cli.md`.

## Image versions and WSL

- Published release images and start commands: [README Quickstart](../../README.md#quickstart).
- Image tags, CLI pins and registry details: [images.md](images.md).

### Ubuntu-WSL

Windows-Pfade im WSL-Format (`/mnt/c/...`) verwenden; ins Projekt wechseln (wird als Workspace gemountet):

```bash
cd /mnt/c/development/projects/spring-6-reactive
```

Use the same six release-image commands as in the [README Quickstart](../../README.md#quickstart), with bash line continuations (`\`) and WSL paths (`/mnt/c/...`):

```bash
cd /mnt/c/development/projects/spring-6-reactive

sbx run docker.io/domboeckli/sbx-opencode:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```
