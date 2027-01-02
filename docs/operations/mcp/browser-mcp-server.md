# Browser-MCP-Server (Playwright MCP, Firefox) auf dem Host

Issue: #217 — Browser (**Firefox**) per MCP aus der Sandbox steuern, ohne Firefox ins Image zu backen.

**Entscheid:** Host-seitiger **Playwright MCP** ([`microsoft/playwright-mcp`](https://github.com/microsoft/playwright-mcp),
npm `@playwright/mcp@0.0.88`), gestartet über `npx` und beim **sbx MCP Gateway** registriert
(`sbx mcp add browser …` + `--static-mcp idea,k8s,docker,browser`). Die Sandbox spricht ausschließlich
MCP; der Browser läuft mit dem **Host-Netz** (kein Sandbox-Egress, keine Allowlist-Änderung).
Muster wie beim Kubernetes- (#40) und Docker-MCP (#165).

Playwright unterstützt mehrere Engines über `--browser` (`chromium`, `firefox`, `webkit`, Kanäle
`chrome`/`msedge`); wir pinnen `firefox` (siehe [Engine-Wechsel](#engine-wechsel-firefox--edgechromiumwebkit)).

```text
Sandbox ── MCP ──▶ sbx MCP Gateway (Host) ── stdio ──▶ npx @playwright/mcp (Host)
                                                              │ startet Firefox/Edge/Chromium/WebKit (Host)
                                                              ▼
                                                        Host-Netz (öffentliches Web)
```

> [!IMPORTANT]
> **Nur öffentliches Web.** Der Browser läuft auf dem Host und erreicht **keine** Dienste, die in der
> Sandbox laufen (z. B. ein Dev-Server auf `localhost:3000`) — die Sandbox hat ihr eigenes `localhost`.
> Dafür `sbx port publish <sandbox> 3000:3000/tcp` nutzen (und dann `host.docker.internal:3000` browsen)
> oder einen In-Sandbox-Browser betreiben (nicht Teil dieses Kits).

> [!WARNING]
> **Host-Netz statt Sandbox-Policy.** Der host-seitige Browser umgeht die Deny-by-default-Netzwerk-Policy
> der Sandbox (er nutzt das Host-Netz). Optional lässt sich das per `--allowed-origins` härten (siehe
> [Sicherheit](#sicherheit-kurz)). Der Gateway bleibt Grundlage (siehe `mcp-gateway-security.md`, Issue #229).

> Alle Befehle laufen in **PowerShell auf dem Windows-Host** (nicht in der Sandbox). Den Server startet
> der sbx MCP Gateway als stdio-Prozess — kein manueller Dauerbetrieb nötig.

## Voraussetzungen (Host)

- **Node.js ≥ 20** (getestet mit **v24.18.0**) inkl. `npx` + `npm` (global install des MCP-Pakets, Schritt 4).
- **`sbx`** CLI.
- Für `--browser firefox`: der Playwright-Firefox-Build, **gepinnt auf die Playwright-Version des
  MCP-Pakets** (`npx -y -p "@playwright/mcp@0.0.88" playwright install firefox`).
- Für `--browser msedge`/`--browser chrome`: das installierte Microsoft Edge bzw. Google Chrome
  (Playwright nutzt den jeweiligen Kanal, kein separater Download).
- Für `--browser webkit`: `npx -y -p "@playwright/mcp@0.0.88" playwright install webkit`.

## 1. Node prüfen

```powershell
node --version      # >= 20, getestet v24.18.0
npx --version
```

## 2. Firefox für Playwright installieren

```powershell
npx -y -p "@playwright/mcp@0.0.88" playwright install firefox
```

Lädt den gepflegten Firefox-Build einmalig nach `%USERPROFILE%\AppData\Local\ms-playwright\`. Für
`msedge`/`chrome` entfällt dieser Schritt.

> **Warum `-p "@playwright/mcp@0.0.88"`?** `@playwright/mcp@0.0.88` pinnt intern eine bestimmte
> Playwright-Version (`playwright@1.66.0-alpha-2026-12-10`). Ein einfaches `npx playwright install firefox`
> nimmt die **neueste** Playwright-CLI und lädt ggf. eine **andere Firefox-Revision** — dann schlägt der
> erste `browser_navigate` mit „Executable doesn't exist … firefox" fehl. `-p` sorgt dafür, dass genau die
> Playwright-Version aus dem MCP-Paket installiert wird. (Die `npx`-Warnung „without first installing your
> project's dependencies" ist dabei harmlos — es gibt kein lokales Projekt.)

## 3. Server-Starttest

```powershell
npx -y @playwright/mcp@0.0.88 --browser firefox --headless --isolated --ignore-roots --image-responses omit
```

Der erste Start lädt das npm-Paket; danach startet der **stdio-MCP-Server** (keine Ausgabe, wartet auf
JSON-RPC). Mit `Ctrl+C` beenden — dabei kann ein Traceback erscheinen (der Server blockiert auf stdin;
das ist **normal** und kein Fehler).

## 4. Server global installieren und beim sbx MCP Gateway registrieren

`--command` läuft im Kontext des sbx-Host-Daemons — dieser erbt **nicht** den Terminal-PATH. Unter
Windows/nvm4w ist `(Get-Command npx).Source` außerdem der **PowerShell-Shim `npx.ps1`** (bzw. `npx.cmd`) —
den kann der Daemon nicht als Prozess starten (`%1 is not a valid Win32 application`). Deshalb das Paket
**global** installieren und `node.exe` + `cli.js` direkt registrieren (echtes Binary + echtes JS, kein
Shim). Ausgabeverzeichnis einmal anlegen:

```powershell
npm install -g @playwright/mcp@0.0.88
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\sbx-browser\output" | Out-Null

$node = (Get-Command node).Source
$cli  = Join-Path (npm root -g) '@playwright\mcp\cli.js'

sbx mcp add browser `
  --command $node `
  --args "$cli,--browser,firefox,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"
```

Registrierung prüfen:

```powershell
sbx mcp ls
sbx mcp inspect browser    # Command = …\node.exe, erstes Arg = …\@playwright\mcp\cli.js
```

> **Nicht `(Get-Command npx).Source` verwenden.** Das liefert unter nvm4w den Shim `npx.ps1`/`npx.cmd`;
> `sbx mcp load` scheitert dann mit `fork/exec …\npx.ps1: %1 is not a valid Win32 application`. Auch
> `npx.cmd` hilft nicht (CreateProcess führt keine Batch-/PowerShell-Skripte direkt aus) — daher
> `node.exe` + `cli.js`. `npx` in der Doku nur für den **Foreground-Starttest** (Schritt 3).

### Flags (Kit-Default)

| Flag | Zweck |
|------|-------|
| `--browser firefox` | Engine (Alternative: `chromium`, `webkit`, `chrome`, `msedge`) |
| `--headless` | kein sichtbares Fenster / kein Fokus-Klau (Default des Kits) |
| `--isolated` | Profil nur im Speicher, keine persistierten Logins (reproduzierbar) |
| `--ignore-roots` | nutzt cwd statt Client-Workspace-Roots (über den Gateway nicht beantwortbar) |
| `--output-dir …` | Host-Ablage für Screenshots/PDF/Video (`%LOCALAPPDATA%\sbx-browser\output`) |
| `--image-responses omit` | snapshot-only (Accessibility-Tree als Text, kein Vision-Modell nötig) |

Persistiertes Profil (Logins sammeln) statt `--isolated`: weglassen — Profil liegt unter
`%USERPROFILE%\AppData\Local\ms-playwright\mcp-firefox-*` (dediziert, **nicht** das echte Firefox-Profil
des Nutzers).

## 5. Sandbox mit Browser-MCP starten

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
```

`--static-mcp` ist eine kommaseparierte Liste; das Set wird beim **Erstellen** fixiert. In eine
**laufende** Sandbox nachladen: `sbx mcp load browser --sandbox <name>`.

## 6. Permission-Whitelist (Kit)

Die Tools erscheinen als `mcp-gateway_browser_*` (Claude: `mcp__mcp-gateway__browser_*`, Pi:
`mcp__mcp_gateway__browser_*`). **Kanonisch ist `permissions.yaml`** (generiert via
`tools/mcp-curator/gen-mcp-permissions.py`; effektive `deny`-Liste in `permissions-report.md`) — Deny-by-default,
letzte passende Regel gewinnt:

- **`allow`** (Read-only/safe): `browser_snapshot`, `browser_find`, `browser_console_messages`,
  `browser_network_requests`, `browser_network_request`, `browser_get_config`, `browser_route_list`,
  `browser_cookie_get/list`, `browser_localstorage_get/list`, `browser_sessionstorage_get/list`,
  `browser_storage_state`, `browser_verify_*`, `browser_generate_locator`, `browser_wait_for`,
  `browser_take_screenshot`.
- **`ask`** (On-the-fly-Freigabe; Vibe/Pi → `deny`): übrige `browser_*` (Navigation, Klicks, Formulare,
  Storage-Schreibzugriffe, Tracing/Video …).
- **`deny`**: `browser_evaluate`, `browser_run_code_unsafe` (RCE-äquivalent), `browser_file_upload`,
  `browser_drop` (lesen nur **Host**-Pfade → im Sandbox-Kontext nutzlos/Footgun).

Die `browser`-Gruppe ist **lazy** (Curation-Gruppe): Tools werden erst über
`curator_enable_group browser` beworben.

## Engine-Wechsel (Firefox ↔ Edge/Chromium/WebKit)

Der Engine-Wechsel ist rein host-seitig — Tool-Namen (`browser_*`) und Permissions bleiben identisch,
kein Kit-/Sandbox-Neubau. Ablauf:

```powershell
# 1) alte Registrierung entfernen
sbx mcp rm browser

# 2) mit anderer Engine neu registrieren (Beispiel: Microsoft Edge)
$node = (Get-Command node).Source
$cli  = Join-Path (npm root -g) '@playwright\mcp\cli.js'
sbx mcp add browser `
  --command $node `
  --args "$cli,--browser,msedge,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"

# 3) in laufende Sandbox nachladen (Set ist beim Erstellen fixiert)
sbx mcp load browser --sandbox <name>
```

`--browser` akzeptiert `chromium`, `firefox`, `webkit`, `chrome`, `msedge`. `chrome`/`msedge` nutzen das
installierte Branded-Browser-Binary; `webkit` braucht `npx -y -p "@playwright/mcp@0.0.88" playwright install webkit`.

> **Nicht gleichzeitig.** Eine Playwright-MCP-Instanz steuert genau **eine** Engine; zwei parallel
> registrierte Instanzen kollidieren am flachen Gateway-Namespace (identische `browser_*`-Toolnamen →
> `502 … collides …`, wie `events_list` K8s↔Docker). Engine-Wechsel daher immer seriell per Re-Add.

## Vision (optional, Screenshots)

Default ist `--image-responses omit` (Snapshot-only, funktioniert mit non-vision Modellen wie dem
Kit-Default DeepSeek). Screenshots an das Modell senden — **nur mit vision-fähigem Modell** — per
`--caps vision` (und ggf. `--image-responses allow`):

```powershell
$node = (Get-Command node).Source
$cli  = Join-Path (npm root -g) '@playwright\mcp\cli.js'
sbx mcp add browser `
  --command $node `
  --args "$cli,--browser,firefox,--headless,--isolated,--ignore-roots,--caps,vision,--image-responses,allow,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"
```

Bei non-vision Modell führt `--caps vision` zu Fehlern/Bild-Tokens — dann `omit` lassen.

## Troubleshooting

| Symptom | Ursache / Fix |
|---------|---------------|
| `sbx mcp load browser` scheitert mit `fork/exec …\npx.ps1: %1 is not a valid Win32 application` | `(Get-Command npx).Source` liefert den PowerShell-Shim (`npx.ps1`) bzw. `npx.cmd` — der Daemon kann das nicht starten. **Fix:** `sbx mcp rm browser`, dann `node.exe` + `cli.js` registrieren (Schritt 4). |
| `mcp-browser:FAIL`, Registrierung `ready` | Server nicht Teil der `--static-mcp`-Menge (beim Erstellen fixiert) → `sbx mcp load browser --sandbox <name>` oder Sandbox neu erstellen. |
| Erster Check kurz `FAIL`, danach `OK` | Host-Daemon/Firefox kalt gestartet → kurzer Start-Timeout. Erneut prüfen. |
| Start bricht mit „Executable doesn't exist … firefox" | `npx -y -p "@playwright/mcp@0.0.88" playwright install firefox` (bzw. `… install webkit`) ausführen, oder `--browser msedge`/`chrome` (installiertes Binary). |
| `sbx mcp load browser` scheitert mit `502 … tool "browser_..." collides` | Zwei Browser-Instanzen registriert → nur **eine** `browser`-Registrierung betreiben (siehe Engine-Wechsel). |
| Klicks/Navigation liefern falsche Seiten | `--isolated`/`--headless` prüfen; Snapshot (`browser_snapshot`) zur Element-Referenz nutzen. |

## Betrieb

| Aktion | Befehl |
|--------|--------|
| Update (neue Version) | Renovate-PR für `@playwright/mcp@<v>` (docs + README) mergen, dann `npm install -g @playwright/mcp@<neu>`, `sbx mcp rm browser`, neu registrieren (`node.exe` + `cli.js`, Schritt 4); laufende Sandbox: `sbx mcp load browser --sandbox <name>` |
| Status prüfen | `sbx mcp ls` (Status `ready`), `sbx mcp inspect browser` |
| In Sandbox prüfen | `sbx exec <name> bash -lc 'bash ~/.local/bin/mcp-check.sh'` → `mcp-browser:OK` |
| Nachladen in laufende Sandbox | `sbx mcp load browser --sandbox <name>` |
| Engine wechseln | `sbx mcp rm browser` + `add … --browser <engine>` + `sbx mcp load browser --sandbox <name>` |
| Registrierung entfernen | `sbx mcp rm browser` |

## Verifikation

- **Host:** `sbx mcp ls` zeigt `browser`; `sbx mcp inspect browser` zeigt Command/Args (absoluter `npx`-Pfad
  + `@playwright/mcp@0.0.88`).
- **Sandbox:** MCP-Handshake `tools/list` enthält `browser_snapshot`; ein Read-Tool
  (`browser_snapshot`) läuft ohne Prompt, eine Aktion (`browser_navigate`) löst den `ask`-Prompt aus;
  `browser_evaluate`/`browser_file_upload` sind `deny`. Der Startup-Check (`mcp-check.sh`) meldet
  `mcp-browser:OK`.
- **CI:** Ohne Host-Registrierung wird `mcp-browser` als optional übersprungen (kein hartes Fail).

## Sicherheit (Kurz)

- Der Browser läuft host-seitig mit dem **Host-Netz** — die Sandbox-Netzwerk-Policy greift für den
  Browser **nicht**. Optional `--allowed-origins`/`--blocked-origins` als Härtung (kein Sicherheitsgrenze,
  siehe Playwright-Doku).
- `browser_file_upload`/`browser_drop` sind `deny`: der host-seitige Browser liest **Host**-Pfade, nicht
  die Sandbox-Dateien.
- `browser_evaluate`/`browser_run_code_unsafe` sind `deny` (beliebiges JavaScript, RCE-äquivalent).
- Der Gateway ist Agent-Guardrail, keine Netz-/Sandbox-Grenze — Details + Mitigationen:
  [mcp-gateway-security.md](mcp-gateway-security.md).

## Verwandt

- #217 (Ticket), #40 (K8s-MCP-Muster), #165 (Docker-MCP-Muster), #163/#229 (Gateway-Bypass/Restrisiko), #57 (Gateway-Weg).
