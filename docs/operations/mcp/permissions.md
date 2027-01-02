# IntelliJ MCP: Permission Whitelist


Der IntelliJ-MCP-Server läuft auf dem Windows-Host und wird über den **sbx MCP Gateway** in die Sandbox geliefert
(dokumentierter Weg, Issue #57): einmalig `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`
registrieren (SSRF-Guard blockt Loopback; `/stream` = Streamable HTTP, nicht `/sse`), dann beim Erzeugen
`--static-mcp idea` setzen (oder `sbx mcp load idea --sandbox` in laufende Sandbox). Die Agent-Configs enthalten
**keine** direkte `mcp.idea`-Konfiguration — die Gateway-Verbindung (`mcp-gateway`) legt `sbx` automatisch nur für
seine **unterstützten Agenten** an (OpenCode: `~/.config/opencode/opencode.json`, Claude Code: `~/.claude.json`).
**Mammouth** ist keine sbx-Integration und bringt den `mcp`-Block selbst mit
(`mammouth-agent/files/home/.config/mammouth/opencode.jsonc`, Issue #139), **Mistral Vibe** analog in
`~/.vibe/config.toml`. Tool-Präfixe:
`mcp-gateway_<tool>` (OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe) bzw. `mcp__mcp-gateway__<tool>` (Claude Code)
und `mcp__mcp_gateway__<tool>` (Pi) — der frühere direkte
`idea_`/`mcp__idea__`-Prefix existiert nicht mehr.

**Pfad-Quirk:** `projectPath`/Projektparameter immer im **Windows-Format** übergeben
(`C:/development/projects/<projekt>`) — der IntelliJ MCP lehnt Sandbox-Pfade wie `/c/development/...` ab
(der Workspace heißt in der Sandbox `/c/...`, in der IDE aber `C:/...`). Der Fehlertext nennt die offenen Projekte;
den Pfad von dort übernehmen. Gilt für alle Kits (identisch in den always-loaded Profilen und `context.md` verankert).

**Kein direkter Host-Port in der Sandbox:** `host.docker.internal:64615`/`:64342` (und `localhost`/`127.0.0.1`)
stehen bewusst **nicht** in `permissions.network.allow` — der Proxy blockt sie mit HTTP 403. Sonst könnte jeder
Sandbox-Prozess per `curl` die `mcp-gateway_*`-Whitelist umgehen (Issue #163). Der
Startup-Check prüft IntelliJ deshalb ausschließlich über den Gateway (`mcp-idea`), nicht per Direkt-Probe.

> **Restrisiko (Issue #229):** Der `mcp-gateway` selbst ist aus der Sandbox per `curl` erreichbar
> (`Authorization: Bearer proxy-managed`) und aggregiert die Tools aller Server. Die Whitelist
> wirkt nur bei **Agenten-Tool-Aufrufen**, nicht bei direktem JSON-RPC — sie ist
> Guardrails, keine Sandbox-Grenze. K8s läuft mit `read_only=false`, Docker-MCP ist host-root-äquivalent.
> Die mitgelieferte MCP-Inspector-CLI (`mcp-inspector --cli`, Issue #231) ist genau so ein direkter
> JSON-RPC-Client — nützlich zum Debuggen, aber ebenfalls ein Weg an der Whitelist vorbei.

Der Zugriff auf die IntelliJ-MCP-Tools ist für **OpenCode v3, OpenCode 2, Claude Code v3,
Mammouth Code, Mistral Vibe und Pi (Agent-Kits)** per **Whitelist** eingeschränkt — Deny-by-Default, standardmäßig
nur lesende Operationen erlaubt (K8s-Schreib-/Exec-Tools bei OpenCode v3/OpenCode 2/Mammouth/Claude v3 per `ask` freigebbar, siehe unten).
Die Config liegt je Agent-Location vor:

- **OpenCode v3 / Mammouth** (OpenCode-Fork, nutzt dieselben `permission`-Regeln und Plugin-Hooks):
  `permission`-Block in `opencode-v3-agent/files/home/.config/opencode/opencode.jsonc` und
  `mammouth-agent/files/home/.config/mammouth/opencode.jsonc`: breites `"mcp-gateway_*": "deny"` zuerst, danach
  **K8s-`ask`-Gruppen** (Toolset-Präfixe `pods_*`/`resources_*`/`helm_*`/`kiali_*`/`vm_*`/`tekton_*`/`netobserv_*`/`kcp_*`)
  und schließlich gezielte `allow`-Regeln. **Reihenfolge zählt** — opencode wertet die letzte passende Rule aus
  (`findLast`), deshalb Deny → Ask → Allow: ein nicht explizit erlaubtes K8s-Schreib-/Exec-Tool (z. B.
  `pods_delete`, `helm_install`) löst einen interaktiven Prompt aus (On-the-fly-Freigabe pro Aufruf), die
  dokumentierten Read-only-Tools bleiben `allow`.
- **OpenCode 2**: `permissions`-**Array** in `opencode2-v3-agent/files/home/.config/opencode/opencode.jsonc`
  (native V2-Form: `{ action, resource, effect }`, last match wins; Default bei keinem Treffer = `ask`). Der
  `mcp.servers.mcp-gateway`-Block setzt `codemode: false`, damit die Gateway-Tools auf der nativen Tool-Liste
  bleiben und die Per-Tool-Regeln greifen (Code Mode ist der V2-Default).
- **Claude Code v3**: `permissions`-Block in `claude-v3-agent/files/home/.claude/settings.json` (+ `settings.kit.json`).
  Kein Deny-by-Default wie bei OpenCode, sondern eine explizite `allow`-Whitelist (nur-lesende MCP-Tools als
  `mcp__mcp-gateway__<tool>`), eine `ask`-Liste (K8s-Schreib-/Exec-Tools, On-the-fly-Freigabe) und eine
  `deny`-Blocklist für die schreibenden/ausführenden IntelliJ-Tools. Das Profil ist auf
  `defaultMode: default` gesetzt (in `settings.kit.json` verankert; der `claude-entrypoint`-Merge sichert es vor
  dem CLI-Start) — **nicht** mehr `bypassPermissions`: nur so greift `permissions.ask`; dafür prompten
  jetzt auch nicht-gelistete Built-in-Tools (`Bash`/`Edit`/`Write`).
  Hooks + statusLine liegen **nicht** in der user-`settings.json`, sondern in der `managed-settings.json`
  unter `/etc/claude-code/` (im Image gebacken): höchste Precedence, wird vom Template nicht überschrieben —
  umgeht die Race Condition, bei der das Template die user-`settings.json` beim Start überschreibt (siehe
  `session-start-hook-fix.md`). Doppeltes Feuern wird vermieden, weil `claude-v3-agent/files/home/.claude/settings.json` und
  `settings.kit.json` bewusst **keine** `hooks`/`statusLine` mehr enthalten.
- **Pi**: `~/.pi/agent/extensions/mcp-guard.ts` (Pi-Extension, `tool_call`-Hook) erzwingt dieselbe
  Read-only-Whitelist (aus `permissions.yaml`); Pi hat kein `permission`-System, deshalb hart `deny` statt `ask`.
- **Mistral Vibe**: `~/.vibe/config.toml` verdrahtet den Gateway (`[[mcp_servers]]`, `transport = "streamable-http"`,
  `url = "http://mcp-gateway.docker.internal/mcp"`, static auth `Authorization: Bearer proxy-managed`) — Vibe ist
  kein unterstützter Template-Agent, das Kit bringt die Config selbst mit. Die Whitelist läuft als
  `pre_tool`-Hook (`~/.vibe/hooks.toml` → `~/.config/sandbox-kit/vibe-mcp-guard.py`), weil das Image Vibe mit
  `--agent auto-approve` startet (approvt alle Tool-Calls, umgeht das Permission-System). Der Hook matcht
  `mcp-gateway_*` und erlaubt dieselbe Read-only-Liste; `strict = true` (fail closed).
- **Erlaubt / `ask` / `deny`**: die vollständige Tool-Liste ist **nicht** hier dupliziert. Kanonisch ist
  `permissions.yaml` (generiert via `tools/mcp-curator/gen-mcp-permissions.py`); die effektive `deny`-Liste steht in
  `docs/operations/mcp/permissions-report.md`. Kurz: Read-only-Tools = `allow`, K8s-/Docker-/IDE-Schreib-/Exec-Tools =
  `ask` (Vibe/Pi: `deny`, weil sie nicht prompten können); `configuration_view` = `deny`. Der
  K8s-/Docker-MCP-Server läuft im vollen Umfang (`read_only = false`) — die Policy begrenzt den Agenten.
  > **Produktions-No-Go:** `denied_resources` für `Secret` ist in der Host-Config bewusst deaktiviert
  > (sonst bricht das `helm`-Toolset). Dadurch können `resources_get`/`resources_list` Cluster-Secrets
  > inkl. `.data` lesen — nur Entwicklungs-Cluster: `docs/operations/mcp/kubernetes-mcp-server.md#sicherheit-kurz`.
**MCP-Permission-Policy (eine Quelle)**: Die Rechte aller sechs Kits werden aus der kanonischen
`tools/mcp-curator/permissions.yaml` generiert — agent-neutrale Tool-Globs, `default: deny`, letzte passende Regel
gewinnt. `tools/mcp-curator/gen-mcp-permissions.py --generate` schreibt daraus die sechs Agent-Configs; `--check`
(ausgeführt in `local-test-kits.py --validate-only`) schlägt bei Drift fehl. Die effektiven `deny`-Tools
stehen im generierten Report `docs/operations/mcp/permissions-report.md` — neue Gateway-Tools erscheinen dort
(Drift-Anzeige). Es gibt **keine per-Agent-Abweichung** und **keine Run-Config-Einschränkung**:
`execute_run_configuration` ist überall `ask` (Vibe/Pi: `deny`, weil sie nicht prompten können).

> **Voraussetzung (Option A, self-contained-Bruch):** Ohne Host-Registrierung (`sbx mcp add idea …`) und ohne
> `--static-mcp idea`/`sbx mcp load` sind keine IntelliJ-MCP-Tools verfügbar. Das ist der dokumentierte
> Docker-Sandboxes-Weg (zentrale MCP-Registry am Host) und der Grund, warum das Kit keine direkte `mcp.idea`-
> Konfiguration mehr mitbringt. Details/Verifikation: Issue #57.

> **Model-Picker-Favoriten:** OpenCode hat keine Config für Gruppen/Reihenfolge — die Sektionen sind fest (Favorites → Recent → Provider). Das Kit seedet `~/.local/state/opencode/model.json` (Entrypoint + Image-Build), damit die direkt angebundenen Modelle als **Favorites** oben stehen (`ctrl+f` toggelt; bestehende Favoriten/Reihenfolge werden nicht überschrieben, per `ctrl+f` entfernte Seed-Modelle werden beim nächsten Start wieder ergänzt). Gilt für das `opencode-v3-agent`-Kit (`~/.local/state/opencode/model.json`) und das `mammouth-agent`-Kit (`~/.local/state/mammouth/model.json`; Mammouth ist ein OpenCode-Fork mit demselben `{recent,favorite,variant}`-Schema).
> **Reihenfolge (Mammouth):** `setup.startup` läuft **nach** dem Sandbox-Entrypoint — Mammouth liest `model.json` beim TUI-Start und schreibt den In-Memory-Stand (ohne die zu spät geseedeten Favoriten) beim ersten Model-/Variant-Wechsel zurück. Deshalb läuft der Seed beim Agent-Kit **im Entrypoint** (`mammouth-entrypoint` → `seed-mammouth-model-favorites.py`, idempotent, Fallback auf `mammouth` bei alten Images) und zusätzlich beim Image-Build; der `setup.startup`-Hook bleibt für bestehende Sandboxes. Ein nachträgliches Seeden bei laufendem TUI zeigt keine Favoriten — Mammouth neu starten.
>
> **Änderungen an `opencode.jsonc`/Plugins werden beim Start geladen (kein Hot-Reload)** — nach Anpassungen
> opencode/mammouth neu starten.
