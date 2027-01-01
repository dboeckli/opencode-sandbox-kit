# Troubleshooting & Caveats

Häufige Probleme beim Betrieb der Sandboxes (KVM/WSL2, IntelliJ-MCP, Mistral-Rate-Limits) und
bekannte Einschränkungen (Kit-Spec v2, vorinstallierte Tools, Skills).

## Troubleshooting

> **Debugging, Analyzing & Logging** (Log-Dateien, `sbx exec`-Viewing, Kit-Validierung, Drift-Check,
> Blocked requests, IntelliJ MCP-Debug): [`debugging-analysis-logging.md`](debugging-analysis-logging.md)

### KVM Permission Denied (WSL2)

On WSL2, the sandbox VM (`nerdbox`) needs access to `/dev/kvm`. If you see:
```
failed to create VM: sailor: Hypervisor error: KVM error: Permission denied
```

User zu den Gruppen `kvm`/`sgx` hinzufügen und die `/dev/kvm`-Ownership korrigieren:

```console
sudo usermod -aG kvm $USER
sudo usermod -aG sgx $USER
sudo chgrp kvm /dev/kvm
```

Restart the sandbox daemon to pick up group changes:

```console
sbx daemon stop
```

```console
sbx daemon start --detach
```

### Remove a sandbox

```powershell
sbx rm <sandbox-name> --force
```

### Copy/Paste funktioniert nicht (Pi: „Clipboard unavailable …", OpenCode kopiert nicht)

Es gibt **zwei** verschiedene Ursachen — je nach Agent. Erst prüfen, welcher Fall vorliegt.

#### Fall A — Pi / Claude / Mammouth / Vibe (Shim-Pfad)

**Nicht** das Kit-Image: seit sbx **v0.51** ist die Sandbox → Host-**Textkopie** opt-in. Die von `sbx` injizierten
Clipboard-Shims (`wl-copy`/`xclip`/`xsel` → `sbx-clipboard-write`) antworten sonst mit HTTP 403
(`clipboard text copy is disabled`). Pi zeigt das als irreführende Meldung
`Clipboard unavailable: install 'wl-clipboard' ('wl-copy') or check Wayland access` — es sieht zwar
`WAYLAND_DISPLAY`, emittiert aber kein OSC 52, weil es keine „remote session" (SSH/Mosh/IDE-Daemon) erkennt.

Fix auf dem Host (gilt sofort für laufende Sandboxes, kein Recreate):

```powershell
sbx settings set clipboard.textCopy true
# optional: Bilder/Screenshots per Ctrl+V einfügen
sbx settings set clipboard.imagePaste true
```

- Text-**Paste** (Host → Sandbox) braucht keine Einstellung — das übernimmt das Terminal.
- Verifikation: `sbx settings get clipboard.textCopy` → `true`; in der Sandbox `printf test | wl-copy; echo $?`
  → `0` (vorher `1` mit 403-Meldung).
- Terminals ohne OSC-52-Support (manche IDE-Terminals): dort wirkt nur der native Shim — `clipboard.textCopy`
  ist dann zwingend.

#### Fall B — OpenCode 2 (kein Shim-Pfad, Issue #59664 upstream)

Bei OpenCode 2 hilft `clipboard.textCopy` **nicht**: die TUI ruft die Shim-Binaries nie auf (kein `wl-copy`/
`sbx-clipboard-*` im Binary). Sie nutzt nur zwei Kanäle, von denen in der Sandbox keiner trägt:

| Aktion | Kanal in OpenCode 2 | Warum er hier scheitert |
|---|---|---|
| Copy → Host | OSC 52 / Kitty-Clipboard ans Terminal | Terminal muss OSC 52 können — **JediTerm (IntelliJ-Terminal) und VTE-basierte Terminals können es nicht** |
| Copy → Host (2. Kanal) | Wayland `data-control` | die sbx-Wayland-Brücke stellt nur die Shim-CLIs bereit, nicht das Protokoll („no data-control protocol") |
| Paste per `Ctrl+V` | `clipboard.read()` (OSC-52-Query bzw. `wl-paste`/`xclip` für Bilder) | es gibt **kein** `sbx-clipboard-read`; ohne OSC-52-Read im Terminal → `Clipboard read timed out` |

Der Copy-Fehler ist zusätzlich **still**: OpenTUI wertet `terminal.status === "attempted"` als Erfolg, die TUI
zeigt „Copied to clipboard", obwohl nichts ankommt (upstream [#59664](https://github.com/anomalyco/opencode/issues/59664),
dort als VTE/Sandbox-Fall beschrieben).

**Workaround (funktioniert ohne Änderungen):**

- **Paste:** Terminal-Paste statt `Ctrl+V` — im IntelliJ-Terminal `Ctrl+Shift+V`, in Windows Terminal ebenfalls
  `Ctrl+Shift+V` (bzw. Rechtsklick). Das geht am Clipboard-Service vorbei und landet direkt in der TUI.
- **Copy:** nicht die TUI-Copy benutzen, sondern die Terminal-Selektion: mit **`Shift`+Maus** selektieren (umgeht
  das Mouse-Tracking der TUI) und dann `Ctrl+Shift+C`. Alternativ in `cli.json` `"mouse": false` setzen — dann
  funktioniert die normale Selektion, dafür entfällt das TUI-Scrolling per Maus.
- **Host-Terminal:** Windows Terminal beherrscht OSC 52 (JediTerm nicht) — ein Test wert, ob `sbx run` die Sequenz
  durchlässt; verlässlich ist der Terminal-Copy-Weg oben in beiden Terminals.

Ist nur das **Bild**-Paste betroffen (Screenshot → `Ctrl+V`), greift Fall A: `clipboard.imagePaste` plus
`wl-paste`/`xclip` in der Sandbox.

### uv: „No download found for request: cpython-3.12.16…" / „No interpreter found for Python 3.12.16"

Alte Kit-Images erbten **uv 0.13.4** aus dem Base-Image; dessen eingebetteter
python-build-standalone-Index endet bei CPython **3.12.15**. Projekte mit neuerem Patch-Pin
(`.python-version` = `3.12.16`, z. B. `mcp-server-docker`) können dann keinen Interpreter auflösen;
`uv run`/`uv sync` schlagen fehl (Issue #284). `uv self update` hilft nicht (`/usr/local/bin/uv`
gehört root), und `uvx` fehlte ganz.

Seit dem Fix installiert `install-tooling.sh uv` eine gepinnte **uv >= 0.13.8 inkl. `uvx`** nach
`/usr/local/bin`; die Image-Builds verifizieren `uv --version`, `uvx --version` und den CPython-Index.
Prüfen (in der Sandbox):

```bash
uv --version        # erwartet >= 0.13.8
uvx --version
uv python list --all-versions 3.12 | grep 3.12.16   # muss cpython-3.12.16 zeigen
uv python install 3.12.16
```

Ältere, bereits gebaute Images: Image neu bauen/pullen (Kit-Update). Workaround ohne Rebuild
(aus Issue #284): das gepinnte uv (`UV_VER` in `install-tooling.sh`, ≥ 0.13.8) nach `~/.local/bin` entpacken und `export PATH="$HOME/.local/bin:$PATH"`
setzen.

### Veraltete CA-Zertifikate in bestehenden Sandboxes (Issue #202)

`sbx` v0.49.2 behebt die eMudhra-CA-Kompromittierung; die gepinnten Basis-Images
(`docker.io/sbx/shell-docker-image` für alle Custom-Workload-Kits: OpenCode v3/OpenCode 2/Claude Code v3/Mammouth/Mistral Vibe/Pi) bringen den
aktualisierten Trust-Store mit. **Bestehende** Sandboxes behalten ihren alten Trust-Store —
ein CLI-Update allein genügt nicht. Zwei Wege:

```powershell
# a) laufende Sandbox aktualisieren, danach Apps/Agent in der Sandbox neu starten
sbx exec <sandbox-name> -- sudo apt-get update
sbx exec <sandbox-name> -- sudo apt-get install --only-upgrade -y ca-certificates
```

```powershell
# b) Sandbox mit frischem Image neu erstellen
sbx rm <sandbox-name> --force
sbx run <template> ... --pull always
```

### Mistral Vibe: „Retrying…" / keine Antwort

Vibe-Log in der laufenden Sandbox ansehen (Retry-Grund, z. B. Rate-Limit/Quota):

```powershell
sbx exec <sandbox-name> bash -c 'tail -n 30 ~/.vibe/logs/vibe.log'
```

- `Retrying request category=rate_limited detail=HTTP 429` → **Mistral-Plan/Tier** prüfen, **nicht** das Guthaben:
  die RPS/TPM-Limits hängen am Plan. **Free mode** (Default neuer Accounts) hat sehr niedrige Limits → 429 auch
  bei vorhandenem Guthaben. Limits: https://admin.mistral.ai/plateforme/limits · Plan: https://admin.mistral.ai/subscription
- `403 … tier_not_allowed` (Mistral, Third-Party-Modell wie `zai-glm-5-3`) → Third-Party-Modelle erfordern einen
  **bezahlten Mistral-Plan** (Free mode sperrt sie); das API-Guthaben ($10 Free-Credit) ändert das nicht.
- Z.AI direkt (`api.z.ai`, GLM-5.3-Flash/GLM-5.3): `429` → **Z.AI-Guthaben nicht aktiv/leer** oder Monats-/Rate-Limit
  (Guthaben: https://z.ai/manage-apikey/billing). Nach Aufladung kurz warten, bis das Guthaben aktiv ist.
- `blocked by network policy: domain …` → fehlende Domain in `mistral-vibe-agent/mistral-vibe-agent.yaml`
  (`permissions.network.allow`, siehe auch `~/.vibe/network-policy.md`). Hinweis: Wildcards wie `*.mistral.ai`
  matchen **keine** mehrstufigen Subdomains (`api.eu.mistral.ai`) → explizit listen.

### IntelliJ MCP connection failed (WSL2 / Docker)

Seit Issue #57 läuft der IntelliJ MCP über den **sbx MCP Gateway** (dokumentierter Weg). Der Gateway verbindet sich
vom Windows-Host aus mit dem IntelliJ-MCP-Server (`127.0.0.1:64615`, Endpoint `/stream`; Port 64615 seit
IDEA 2026.2.2, Legacy 64342). Voraussetzungen:

Einmalig registrieren:

```powershell
sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check
```

Sandbox mit dem MCP-Gateway erzeugen:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea
```

- **Registration nötig**: Ohne `sbx mcp add idea …` und ohne `--static-mcp idea` (oder `sbx mcp load idea --sandbox`)
  sind keine IntelliJ-MCP-Tools verfügbar — der Gateway lädt nur registrierte Server.
- **Endpoint `/stream`**: Der JetBrains-Server (2026.2.1) bietet Streamable HTTP unter `/stream`
  (nicht `/sse`); `/sse` ist klassisches SSE und vom Gateway nicht nutzbar (POST `initialize` → 405).
- **`--skip-ssrf-check`**: Die SSRF-Guard blockt Loopback-Hosts; `localhost` ist hier sicher (eigener IntelliJ).
- **Registration lebt auf dem Host**: Der Gateway erreicht IntelliJ über `localhost` (Host-Seite), nicht über
  `host.docker.internal` aus der Sandbox.
- **Port ändert sich nach IDE-Update (2026.2.2 → 64615)**: Der JetBrains-MCP-Server bindet nicht zwingend dauerhaft
  denselben Port. Aktuellen Port in der IDE ablesen (**Settings → Tools → MCP Server** → Client-Config „Copy Config")
  und die Registration anpassen (`sbx mcp rm idea`, dann `sbx mcp add idea --url http://localhost:<port>/stream
  --skip-ssrf-check`). Eine Sandbox-Allowlist-Anpassung ist **nicht** nötig (Issue #163). Symptom bei Port-Drift:
  `mcp-idea:FAIL` im Startup-Report/`mcp-check.sh`, Port ist auf dem Host aber belegt (Listener vorhanden).
- **Port ist dynamisch — Neustart von IDEA/Rechner verliert die Verbindung**: JetBrains bestätigt, dass der
  MCP-Server seinen Port **dynamisch wählt** (YouTrack IJPL-248682). Ein Neustart kann also einen neuen Port
  vergeben → nach jedem Neustart Port prüfen und Registration anpassen (s.o.). Dauerlösung steht aus:
  **IJPL-207839** („Configurable MCP Server Port") ist ein offener Feature-Request — **beobachten**.
  Vollständige Analyse + Issue-Referenzen: [`intellij-mcp-port.md`](mcp/intellij-mcp-port.md).

> **Wichtig (seit Issue #163):** Die Sandbox erreicht den IntelliJ-MCP **ausschließlich über den Gateway**.
> `host.docker.internal:64615`/`:64342` sind bewusst **nicht** allow-listed (Proxy → HTTP 403), damit kein
> Sandbox-Prozess die `mcp-gateway_*`-Whitelist per `curl` umgehen kann. Der frühere
> direkte Health-Check (`intellij-mcp`) ist durch den Gateway-Check (`mcp-idea`) ersetzt.

**Manuelle Verifikation** (sbx CLI auf dem Host; prüft die volle Kette Sandbox → Gateway → IntelliJ):

```bash
sbx exec <sandbox-name> bash -c 'MCP_CHECK_DEEP=1 bash ~/.local/bin/mcp-check.sh'
```

Registration prüfen:

```bash
sbx mcp ls
```

Gateway laden (falls Sandbox ohne `--static-mcp` erzeugt wurde):

```bash
sbx mcp load idea --sandbox <sandbox-name>
```

Erwartet: (1) `mcp-idea:OK` aus `mcp-check.sh`, (2) `sbx mcp ls` zeigt `idea   remote   ✓ ready`.

Falls die Gateway-Verbindung fehlschlägt (Log: `connect to idea: … Method Not Allowed`): prüfen, dass der Endpoint
`/stream` (nicht `/sse`) registriert ist — `sbx mcp inspect idea` muss `URL: http://localhost:64615/stream` zeigen.
Der Gateway verbindet host-seitig über `localhost`; eine Windows-Firewall-Freigabe für Port 64615 ist für die
Sandbox **nicht** mehr nötig (Issue #163).

### IntelliJ MCP: `projectPath` im Windows-Format

Der IntelliJ-MCP-Server läuft auf dem Windows-Host, seine Projekt-IDs sind **Windows-Pfade**. In der Sandbox
erscheint der Workspace dagegen als `/c/development/projects/<projekt>`. Ein Aufruf mit dem Sandbox-Pfad schlägt
fehl:

```text
`projectPath`=`/c/development/projects/<projekt>` doesn't correspond to any open project.
 You may specify the project path via `projectPath` parameter when calling a tool.
 Currently open projects: {"projects":[{"path":"C:/development/projects/<projekt>"}, ...]}
```

Immer den Windows-Pfad übergeben (`C:/development/projects/<projekt>`) — der Fehlertext listet die offenen Projekte,
falls der genaue Pfad unklar ist. Bei mehreren offenen Projekten das passende auswählen, nicht raten. Der Hinweis ist
in allen Kits in den always-loaded Agent-Profilen und in `context.md` verankert (Abschnitt „Pfad-Quirk").

## Caveats

### Kit-Spec v3 und die sbx-Version

Alle Kits sind **v3-Workloads** (`schemaVersion: "3"`, `kind: workload`, Descriptor + Dockerfile) und
brauchen **sbx v0.45+**. v3-Kits sind nicht mit v1/v2-Kits kombinierbar
(`--template`/`--kit` entfallen). Validierung über den Kit-Builder:

```bash
sbx kit validate ./opencode-v3-agent
```

```bash
sbx kit validate ./claude-v3-agent
```

```bash
sbx kit validate ./mammouth-agent
```

```bash
sbx kit validate ./mistral-vibe-agent
```

```bash
sbx kit inspect ./opencode-v3-agent --json | jq '.warnings'
```

Erwartet: `[]` bzw. `null`. (Ohne Kit-Builder-Sandbox meldet `sbx kit validate` bei v3-Quellkits
`no kit builder configured` — der Buildx-Kit-Frontend-Build im Publish/e2e ist die Validierung.)

### Mammouth Code wird ausschließlich über das Agent-Kit betrieben

Mammouth Code wird über das **dedizierte Agent-Kit** (`mammouth-agent/`,
`sbx run --skills=off ./mammouth-agent/`) betrieben; das eigene Image `docker.io/domboeckli/sbx-mammouth`
backt Mammouth beim **Image-Build** (gepinnt auf **v1.18.31.2** via `ARG MAMMOUTH_VERSION` +
Symlink; Pin via Renovate).

### Mistral Vibe wird ausschließlich über das Agent-Kit betrieben

Mistral Vibe wird über das **dedizierte Agent-Kit** (`mistral-vibe-agent/`,
`sbx run --skills=off ./mistral-vibe-agent/`) betrieben. Das Kit nutzt ein eigenes, gepinntes Image
(`docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>`), das Vibe beim Image-Build installiert — es gibt keinen
`setup.install`-Schritt für Vibe. Das Image muss vor dem ersten Start publiziert sein
(`build-and-publish-mistral-vibe-image.yml`, `workflow_dispatch`).

### OpenCode-Version im OpenCode-v3-Image

Das OpenCode-v3-Image basiert auf Dockers `docker.io/sbx/shell-docker-image` (ohne Agent) und
installiert die OpenCode-CLI beim Image-Build per npm (`opencode-ai@OPENCODE_VERSION`, bewusst 1.x). Die
Version ist damit ausschließlich über den `ARG OPENCODE_VERSION` im Kit-Dockerfile gepinnt (Single Source of
Truth, Renovate-managed, Issue #184) — für ein
Update den Pin anheben und das Image neu bauen (`build-and-publish-opencode-v3-image.yml`), nicht in der
Sandbox `npm install -g` ausführen (das würde beim nächsten Start überschrieben/abweichen).

### Skills landen nicht bei `agent`

Falls Skills in der Sandbox nicht sichtbar sind (`ls ~/.agents/skills/` leer), liegt es meist daran,
dass der `skills add`-Befehl als `root` statt als `agent` lief. Im Kit ist `user: "1000"` gesetzt –
beim Test muss die Sandbox neu erstellt werden (`sbx template rm ...` + `sbx run ...`).

## Caveats

- **Docker Socket**: Jede Sandbox hat einen **isolierten Docker Daemon** im eigenen MicroVM (`docker info` zeigt den Sandbox-Namen als Servername) – kein Host-Socket-Mount nötig. Host-Docker-Zugriff (Container des Hosts sehen/steuern) läuft über einen **lokalen Docker-MCP-Server** (PyPI-Wheel `mcp-server-docker-dboeckli` via `uvx`, host-seitig via `sbx mcp add docker …` registriert; siehe `docs/operations/mcp/docker-mcp-server.md`, Issue #165) — **kein offener `2375`-Port** mehr; die Permission-Whitelist gatet die Tools (read-only `allow`, Write `ask`).
- **Pre-installed opencode**: Das Base-Image enthält eine eigene OpenCode CLI. `npm install -g` überschreibt sie, aber bei Abweichungen ist die Base-Image-Version die Ursache.
- **Skills in `~/.agents/skills/`**: Werden via `skills add -g` mit `user: "1000"` installiert (dboeckli-Bundle + Matt-Pocock, siehe „Skills"), damit sie beim `agent`-User landen.
- **Mammouth Code**: Wird vom Agent-Kit (`mammouth-agent/`) automatisch installiert und ausschließlich über das Agent-Kit betrieben (`sbx run --skills=off ./mammouth-agent/`).
- **Claude Code v3**: `claude-v3-agent/` ist ein v3-Workload (Issue #242). v3 braucht sbx >= v0.45, ist nicht mit v1/v2 kombinierbar; Start per Image-Ref (`sbx run <IMAGE_PREFIX>/sbx-claude:<tag>`) oder Verzeichnis. Image-Bootstrap: `build-and-publish-claude-v3-image.yml`.
- **OpenCode 2**: `opencode2-v3-agent/` ist ein eigener v3-Workload (Issue #266, `@opencode/cli` 2.x) parallel zum 1.x-Kit. V2 bricht die V1-Plugin-API (`@opencode/plugin`, `Plugin.define`, `ctx.*`-Hooks), nutzt native Config-Keys (`providers`/`permissions`/`mcp.servers`) und `cli.json` statt `tui.json`; Start per Image-Ref (`sbx run <IMAGE_PREFIX>/sbx-opencode2:<tag>`) oder Verzeichnis. Image-Bootstrap: `build-and-publish-opencode2-image.yml`.
- **OpenCode v3**: `opencode-v3-agent/` ist ein v3-Workload (Issue #242). v3 braucht sbx >= v0.45, ist nicht mit v1/v2 kombinierbar; Start per Image-Ref (`sbx run <IMAGE_PREFIX>/sbx-opencode:<tag>`) oder Verzeichnis. Image-Bootstrap: `build-and-publish-opencode-v3-image.yml`.
- **Pi**: Wird über das Agent-Kit (`pi-agent/`) als v3-Workload betrieben (`sbx run --skills=off ./pi-agent/`); v3 braucht sbx >= v0.45, ist nicht mit v1/v2-Kits kombinierbar, und `--template`/`--kit-arg imageTag` entfallen. Image-Bootstrap: `build-and-publish-pi-image.yml` (workflow_dispatch).
- **Mistral Vibe**: Wird über das Agent-Kit (`mistral-vibe-agent/`) als v3-Workload betrieben (`sbx run --skills=off ./mistral-vibe-agent/`); v3 braucht sbx >= v0.45, ist nicht mit v1/v2-Kits kombinierbar, `--template`/`--kit-arg imageTag` entfallen. Version steckt im Image (`ARG VIBE_VERSION`). Image-Bootstrap: `build-and-publish-mistral-vibe-image.yml` (workflow_dispatch).
- **Kit-spec v3**: Alle Kits sind v3-Workloads (`schemaVersion: "3"`, `kind: workload`, Descriptor + Dockerfile). Validieren via `sbx kit validate ./<kit>/` (ohne `--offline`, Kit-Builder-Sandbox `sbx-kit-builder`) bzw. buildx/e2e und `sbx kit inspect ... --json | jq '.warnings'` (erwartet `[]`). v3-Kits sind nicht mit v1/v2-Kits kombinierbar (`--template`/`--kit` entfallen).
