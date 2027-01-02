# Kubernetes-MCP-Server auf dem Windows-Host (PowerShell)

Issue: #40 — Kubernetes-Zugriff
aus der Sandbox **ohne Credentials in der Sandbox**.

**Entscheid:** Der Kubernetes-Zugriff läuft über einen **Host-seitigen MCP-Server**
([`containers/kubernetes-mcp-server`](https://github.com/containers/kubernetes-mcp-server),
Go, aktive Pflege) im **stdio-Modus**, den der **sbx MCP-Gateway** auf dem Host startet
(`sbx mcp add --command`). Die Sandbox spricht ausschließlich MCP mit dem Gateway; die
Host-`kubeconfig` (Client-Zertifikat/-Key) verlässt den Host-Prozess nie. Read-only wird zentral
im MCP-Server erzwungen.

```
Sandbox ── MCP ──▶ sbx MCP-Gateway (Host) ── stdio ──▶ kubernetes-mcp-server (Host, sbx-gestartet)
                                                              │ kubeconfig (Host)
                                                              ▼
                                                      kube-apiserver (Docker Desktop)
```

> Alle Befehle laufen in **PowerShell auf dem Windows-Host** (nicht in der Sandbox).
> Es gibt **keinen** offenen Port und **keinen** manuellen Start — sbx startet/stoppt den
> stdio-Prozess selbst.

> [!WARNING]
> **Betrieb gegen Produktions-Cluster ist ein No-Go.** Die Standard-Config verzichtet auf
> `denied_resources` für `Secret` — sonst funktioniert das `helm`-Toolset nicht (Helm legt
> Releases als Secrets ab). Dadurch können die generischen Tools (`resources_get`/`resources_list`)
> **Kubernetes-Secrets vollständig lesen** (`.`-`data`, base64). Für Produktion entweder diesen
> MCP-Server nicht einsetzen oder das unten dokumentierte `denied_resources`-Block aktivieren
> (dann fallen `helm_list`/`helm_get`/`helm_status` weg). Details: Abschnitt **Sicherheit**.

## Voraussetzungen

- Docker Desktop mit aktiviertem **Kubernetes**; kubeconfig unter `%USERPROFILE%\.kube\config`.
- `sbx` CLI auf dem Host verfügbar (Sandbox-Kit).
- Der Kubernetes-Context wird aus der Host-kubeconfig gelesen (Docker Desktop nutzt Client-Cert-Auth).

## 1. Server installieren (native Windows-Binary)

Empfohlen über das Host-Skript im Repo (idempotent, erkennt die Architektur, prüft die Version):

```powershell
# aus dem Repo-Root
.\local-scripts\install-kubernetes-mcp-server.ps1                    # gepinnte Version (Renovate-tracked; PATH wird gesetzt)
# oder explizit:
.\local-scripts\install-kubernetes-mcp-server.ps1 -Version vX.Y.Z
# immer die aktuelle Release-Version:
.\local-scripts\install-kubernetes-mcp-server.ps1 -Version latest
# ohne PATH-Eintrag:
.\local-scripts\install-kubernetes-mcp-server.ps1 -AddToPath:$false
```

<details><summary>Manuell (ohne Skript)</summary>

```powershell
$dir = "$env:USERPROFILE\.local\bin"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

# Aktuelle Release-Version ermitteln (oder fest pinnen)
$ver = (Invoke-RestMethod "https://api.github.com/repos/containers/kubernetes-mcp-server/releases/latest").tag_name

$url = "https://github.com/containers/kubernetes-mcp-server/releases/download/$ver/kubernetes-mcp-server-windows-amd64.exe"
Invoke-WebRequest -Uri $url -OutFile "$dir\kubernetes-mcp-server.exe"
Unblock-File "$dir\kubernetes-mcp-server.exe"
& "$dir\kubernetes-mcp-server.exe" --version
```

Optional dauerhaft in den PATH (neue Shells):

```powershell
[Environment]::SetEnvironmentVariable(
  "Path",
  "$dir;" + [Environment]::GetEnvironmentVariable("Path", "User"),
  "User")
```

</details>

## 2. Konfiguration anlegen (`config.toml`, stdio)

Empfohlen über das Host-Skript (schreibt die TOML UTF-8 ohne BOM; **scheitert, wenn keine Installation vorhanden ist**):

```powershell
.\local-scripts\configure-kubernetes-mcp-server.ps1
# Default: voller Umfang (read-write, Toolsets core,config,helm)
# Weitere Toolsets (nur mit installiertem Backend): -Toolsets core,config,helm,kubevirt bzw. ...,kiali
# Einschränken: -ReadOnly:$true -Toolsets core,config -Force
```

<details><summary>Manuell (ohne Skript)</summary>

```powershell
$cfgDir = "$env:USERPROFILE\.config\kubernetes-mcp-server"
New-Item -ItemType Directory -Force -Path $cfgDir | Out-Null

# Windows-Pfad mit Forward-Slashes (Go akzeptiert das)
$kubeconfig = (Resolve-Path "$env:USERPROFILE\.kube\config").Path -replace '\\', '/'

$toml = @"
# --- Scope: read_only = false = voller Umfang (read-write/exec) ---
read_only = false

# --- Toolsets (Standard: nur Backends, die auf dem Dev-Cluster laufen) ---
toolsets = ["core", "config", "helm"]

# --- Cluster-Zugriff aus der Host-kubeconfig ---
kubeconfig = "$kubeconfig"
cluster_provider_strategy = "kubeconfig"

# --- Logging: stdout ist im stdio-Modus für das MCP-Protokoll reserviert ---
log_file = "stderr"
log_level = 2

# ============================================================================
# WARNING - DEVELOPMENT / NON-PRODUCTION ONLY
# No `denied_resources` entry: the generic tools (resources_get/resources_list)
# can read Kubernetes Secrets IN FULL (base64 .data). Required by the helm
# toolset, because Helm stores releases as Secrets.
# NEVER point this configuration at a production cluster.
# For production, re-enable the block below (helm tools stop working):
# ============================================================================
# [[denied_resources]]
# group = ""
# version = "v1"
# kind = "Secret"
"@

# UTF-8 OHNE BOM schreiben (TOML-Parser mag kein BOM)
[System.IO.File]::WriteAllText("$cfgDir\config.toml", $toml)
Get-Content "$cfgDir\config.toml"
```

> **Wichtig:** Im stdio-Modus **kein** `port`/`bind_address`/`metrics_port` setzen — sonst läuft
> der Server als HTTP und spricht kein stdio.

</details>

## 3. Beim sbx MCP-Gateway registrieren (startet den Server)

`--command` + `--args` registrieren den Server als **host-lokalen stdio-Server**; sbx startet den
Prozess selbst und proxied ihn in die Sandbox.

```powershell
sbx mcp add k8s `
  --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" `
  --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"

sbx mcp ls
```

> `--args` ist eine **kommaseparierte** Liste (hier: `--config` + Pfad). `$env:USERPROFILE` löst
> PowerShell automatisch zum Benutzerprofil auf — kein `<user>`-Platzhalter nötig. Das
> Configure-Skript gibt den fertigen Befehl (mit aufgelöstem Pfad) am Ende aus.

### Bestehende Registrierung umstellen

Gilt z. B. beim Wechsel auf eine neue Version oder wenn der Command/Pfad nicht mehr stimmt (ohne
absoluten `.exe`-Pfad, alter `MCP_CONFIG_PATH`-Shim, umgezogene Binary/`config.toml`).

Alte Registrierung entfernen (verhindert, dass das Gateway den Prozess neu startet):

```powershell
sbx mcp rm k8s
```

Laufenden Server stoppen — Windows lockt die `.exe`, sonst schlägt das Ersetzen beim Install fehl:

```powershell
Get-Process kubernetes-mcp-server -ErrorAction SilentlyContinue | Stop-Process -Force
```

Gepinnte/aktuelle Binary installieren und Version prüfen (Update auf den Renovate-Pin; ohne
Prozess-Stop bricht das Skript mit „binary cannot be replaced while in use“ ab):

```powershell
.\local-scripts\install-kubernetes-mcp-server.ps1
& "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --version
```

Mit dem aktuellen Command neu registrieren (absoluter `.exe`-Pfad + `--config`):

```powershell
sbx mcp add k8s `
  --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" `
  --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"
```

Registrierung prüfen und in die laufende Sandbox nachladen (die `--static-mcp`-Menge ist beim
Erstellen fixiert) bzw. Sandbox neu erstellen:

```powershell
sbx mcp ls
sbx mcp inspect k8s
sbx mcp load k8s --sandbox <name>
```

## 4. In der Sandbox verwenden

Beim Erstellen der Sandbox als statischen MCP-Server mitgeben (neben dem IntelliJ-MCP):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s
```

`--static-mcp` nimmt eine **kommaseparierte Liste** (`idea,k8s`); alternativ wiederholt
(`--static-mcp idea --static-mcp k8s`) oder gemischt — alle Formen akkumulieren. In eine
**laufende** Sandbox laden: `sbx mcp load k8s --sandbox <name>`.

Vollständiges Startbeispiel mit Host-Maven-Cache (Issue #87) — der `.kube:ro`-Mount entfällt,
der MCP-Server liest die Host-kubeconfig:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s `
    . `
    "C:\development\maven-repo:ro"
```

In der Sandbox erscheinen die Tools als `mcp-gateway_*` (z. B. `mcp-gateway_pods_list`,
`mcp-gateway_resources_get`, `mcp-gateway_helm_list`). Beispiel-Prompts: „Liste alle Pods in
Namespace default", „Zeig die Logs von Pod X", „Welche Helm-Releases laufen?".

> **Health-Check:** `~/.local/bin/mcp-check.sh` macht einen MCP-Handshake gegen den sbx-Gateway
> (`initialize` → `notifications/initialized` → `tools/list`) und meldet `mcp-gateway:OK`
> (Gateway erreichbar), `mcp-idea:OK` (IntelliJ-Tools vorhanden) und `mcp-k8s:OK`
> (Read-only-k8s-Tools vorhanden, erkannt an `pods_list`). Er läuft im Startup-Check
> (`run-checks.sh`) und im TUI-Sidebar-Block „MCP & Host Systems" (`check-infra.sh`, alle 10s),
> zusammen mit `mcp-docker` (lokaler Docker-MCP-Server, erkannt an `docker_list_containers`; Issue #165).
> Er ersetzt den früheren `kubectl get nodes`-Check, der ohne kubeconfig in der Sandbox nicht mehr funktioniert.

> **Voller Umfang (Server):** `read_only = false` + Standard-Toolsets (`core`, `config`, `helm`)
> — der Server bietet auch schreibende/ausführende Tools an (`pods_delete`, `helm_install`, `pods_run`, …). Die
> **Sandbox-Whitelist** (Abschnitt 5) regelt, was der Agent davon aufrufen darf: die dokumentierten
> Read-only-Tools sind `allow`, die übrigen K8s-Tools bei OpenCode/Mammouth/Claude **`ask`** (On-the-fly-Freigabe
> pro Aufruf), bei Vibe hart `deny` (kein `ask`-Prompt). Volle Schreibrechte ohne Rückfrage hätte
> nur ein Client, der den Server direkt (ohne Sandbox-Whitelist) nutzt.
>
> [!WARNING]
> **Secrets sind NICHT ausgesperrt.** Das ist für `helm_list`/`helm_get`/`helm_status` nötig
> (Helm legt Releases als Secrets ab: `sh.helm.release.v1.*`), bedeutet aber, dass
> `resources_get` mit `kind=Secret` **jedes Secret inkl. `.data` (base64) lesen** kann.
> **Gegen Produktions-Cluster ein No-Go** — erst recht, weil die Sandbox keine Credentials
> halten soll und der Agent die Werte in seinen Kontext aufnimmt. Für Produktion das
> `denied_resources`-Block in der Config aktivieren und auf das `helm`-Toolset verzichten.

## 5. Sandbox-Permission-Whitelist (Kit)

Die Kit-Whitelist ist **deny-by-default**. **Kanonisch ist `permissions.yaml`** (generiert via
`tools/mcp-curator/gen-mcp-permissions.py`; effektive `deny`-Liste in `docs/operations/mcp/permissions-report.md`) — die
Tool-Listen sind hier bewusst **nicht** dupliziert. Kurz: K8s-Read-only-Tools = `allow`, die übrigen
K8s-Tools = `ask` (OpenCode/Mammouth/OpenCode 2/Claude; Vibe/Pi: `deny`, kein Prompt). Voraussetzung ist
der volle Server-Umfang (`read_only = false`) — sonst existieren die Tools gar nicht. Der TUI-Block
„MCP & Host Systems" zeigt zusätzlich je Server `allow/ask/Total` (`mcp-tool-counts.py`).

> **Mistral Vibe / Pi:** kein `ask` möglich (Vibe: `--agent auto-approve`, `pre_tool`-Hook nur
> `allow`/`deny`; Pi: `tool_call`-Guard). Dort bleiben die K8s-Schreib-/Exec-Tools hart `deny`;
> effektiv sind nur die `allow`-Tools nutzbar. `configuration_view` bleibt in allen Agenten gesperrt.

> Die Whitelist regelt nur, **welche Tools** der Sandbox-Agent aufrufen darf — sie sagt nichts
> über die gelesenen Ressourcen. `resources_get`/`resources_list` sind Teil der Whitelist und
> können daher (da `Secret` serverseitig nicht mehr denied ist) Secrets lesen. Siehe Warning oben.

> **`configuration_view` bewusst gesperrt:** Das `config`-Toolset liefert die Host-kubeconfig
> inkl. Client-Zertifikat/-Key als YAML in die Sandbox und würde das Sicherheitsziel von #40
> (keine Credentials in der Sandbox) unterlaufen.

## Upgrade-Hinweise (ab v0.0.68)

> Geprüft: bestehende `config.toml` bleibt kompatibel (`read_only`, `toolsets`,
> `kubeconfig`, `cluster_provider_strategy`, `log_file`/`log_level`, `denied_resources`).

- **Config-Rework (breaking):** Runtime-CLI-Flags (`--port`, `--bind-address`, `--read-only`,
  `--toolsets`, `--kubeconfig`, `--list-output`, `--stateless`, `--log-level`, …) sind entfernt —
  es gelten nur noch `--config` und `--config-dir`. Der Bootstrap-Env `K8S_MCP_CONFIG_PATH` heißt
  jetzt `MCP_CONFIG_PATH` (kein Shim). Unsere Registrierung (`--args "--config,…"`) ist nicht betroffen.
  **Unbekannte TOML-Keys lassen den Start fehlschlagen** (auch bei SIGHUP).
- **Pagination:** `resources_list`, `pods_list`, `pods_list_in_namespace`, `pods_top`, `nodes_top`,
  `namespaces_list`, `projects_list`, `events_list` nehmen `limit` + `continue`; `helm_list` nimmt
  `limit` + `offset`. Ohne `limit` bleibt das Verhalten wie bisher (alles listen).
- **Memory-Bounds (Default an, reloadbar):** `max_backend_response_bytes` 4 MiB,
  `max_result_bytes` 16 MiB, `max_in_flight` 64. Sehr große Objekte/Logs werden jetzt abgeschnitten
  bzw. abgelehnt; bei Bedarf in der `config.toml` hochsetzen (`0` = aus).
- **MCP Apps:** `apps_enabled = true` liefert interaktive `ui://`-Views; OpenCode/Claude Code rendern
  sie nicht (Text-Fallback bleibt) — Default `false` beibehalten.
- **Neue Tools:** `vm_console_screenshot` (KubeVirt, read-only; nur mit `kubevirt`-Toolset sichtbar).

### Ab v0.2.0

> Geprüft: `config.toml` bleibt kompatibel — es wurden nur Toolset-Defaults/Filter angepasst,
> keine Pflicht-Keys umbenannt. Unser Skript schreibt weiterhin `toolsets = ["core", "config", "helm"]`.

- **Target-Compatibility-Filter standardmäßig an (Default-Flip):** `experimental_enable_target_compatibility_tool_filters`
  heißt jetzt `enable_target_compatibility_tool_filters` und ist **per Default `true`**. Tools, deren
  benötigte API fehlt (z. B. `projects_list` außerhalb OpenShift, `pods_top`/`nodes_top` ohne
  metrics-server), werden jetzt standardmäßig **ausgeblendet** statt beim Aufruf zu scheitern. Opt-out:
  `enable_target_compatibility_tool_filters = false`. Der alte `experimental_…`-Key wird noch gelesen
  (Deprecation-Warnung) — in der eigenen `config.toml` auf den neuen Key umstellen.
- **Kiali-Erreichbarkeit:** Das Kiali-Toolset prüft die Erreichbarkeit jetzt selbst und registriert
  seine Tools nur dann (kein separates `experimental_…`-Flag mehr nötig, `[toolset_configs.kiali].url`
  bleibt optional).
- **Observability-Toolsets (opt-in, brauchen Backend):** Neue Toolsets `observability/alert-management`
  (OpenShift-Alerts, Alert-Rules), `observability/korrel8r` (Korrelation von K8s-Ressourcen mit
  Logs/Metrics/Alerts/Traces), `observability/logs` (Loki), `observability/metrics` (Prometheus/Alertmanager
  inkl. Silences), `observability/traces` (Tempo), `observability/otelcol`. Wie Kiali/NetObserv/Tekton/KCP
  ohne installiertes Backend nutzlos → **nicht** im Default-Toolset.
- **Kit-Permission für die neuen Toolsets:** eigene Curation-Gruppe **`observability`** (`visibility: never`) statt
  in `k8s` einsortiert, und per Regel **`deny`** (wir brauchen die Toolsets nicht). Muster in Gruppe und Regeln
  identisch: `korrel8r_*`, `loki_*`, `tempo_*`, `otelcol_*`, `*alert*`, `*silence*`, `get_label_*`, `get_series`,
  `list_metrics`, `show_timeseries`, `execute_instant_query`, `execute_range_query` (Inventar-kollisionsfrei;
  `execute_sql_query`/`execute_cross_db_query` bleiben unberührt). Deny-Regeln stehen **am Ende** der Regel-Liste
  (last match wins), damit die breiten IDE-`get_*`/`list_*`-Allows die unprefixten Namen nicht durchlassen.
  Effektives `deny` ⇒ Curation **`never`** (nie beworben); die `K8S_PREFIXES` im Generator ordnen sie im Report
  trotzdem dem Kubernetes-Server zu. In der aktuellen Gateway-Inventur (`tools/mcp-curator/mcp-tools.json`) sind sie noch
  nicht enthalten, weil die Toolsets serverseitig nicht aktiviert sind.
- **Nur mit Backend sinnvoll:** Kiali/NetObserv/Tekton/KCP und die neuen `observability/*`-Toolsets sind
  ohne installiertes Backend registriert/nicht erreichbar und blähen die Tool-Liste auf — daher nicht im
  Default-Toolset. `kubevirt` ist aus demselben Grund nicht Default (kein KubeVirt auf dem Dev-Cluster):
  es fügt 7 `vm_*`-Tools hinzu; bei Bedarf `-Toolsets core,config,helm,kubevirt`.
- **Tool-Anzahl:** Durch den Default-Filter (siehe oben) und die neuen opt-in-Toolsets verschieben sich
  die Zählungen; die genaue Zahl hängt vom Cluster ab (`mcp-tool-counts.py` zeigt sie zur Laufzeit).

## Betrieb

| Aktion | Befehl |
|--------|--------|
| Update (neue Version) | Renovate PR für den `-Version`-Pin in `local-scripts/install-kubernetes-mcp-server.ps1` mergen. Dann laufende Sandboxes/den sbx-gestarteten Prozess beenden (Windows sperrt die `.exe`) und `.\local-scripts\install-kubernetes-mcp-server.ps1` ausführen (installiert die gepinnte Version). Ad-hoc: `-Version latest` |
| Version prüfen | `& "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --version` |
| Config ändern | `.\local-scripts\configure-kubernetes-mcp-server.ps1 -Force`, dann Sandbox neu starten (sbx startet den Prozess neu) |
| Laufenden Prozess stoppen | `Get-Process kubernetes-mcp-server -ErrorAction SilentlyContinue \| Stop-Process` |
| kubeconfig-Rotation | Docker Desktop rotiert Zertifikate → Prozess neu starten (Sandbox neu erstellen oder `sbx mcp load k8s --sandbox <name>`) |
| Registrierung entfernen | `sbx mcp rm k8s` |

### Cluster-Abhängigkeiten der Read-only-Tools

- `nodes_top`/`pods_top` brauchen den **metrics-server**; auf einem Docker-Desktop-Cluster ohne
  metrics-server antworten beide mit `failed to get … top: metrics API is not available`
  (Config-Fehler ist das nicht). `nodes_stats_summary` (kubelet-Summary-API) funktioniert ohne
  metrics-server.
- `projects_list` ist **OpenShift-only** und schlägt auf plain Kubernetes mit
  `no matches for kind "Project"` fehl — auf K8s stattdessen `namespaces_list` nutzen.
- `nodes_log` mit `query=kubelet` liefert auf Docker Desktop nur den Kubelet-Verzeichnisindex
  (der Kubelet läuft dort als Host-Prozess, kein Container-Log) — konkrete Log-Dateien per
  Pfad-Query (z. B. `/var/log/...`) oder `pods_log` für Container verwenden.

## Sicherheit (Kurz)

- **stdio, kein Listen-Port** → der Server ist von außen nicht erreichbar; nur der sbx-Gateway spricht mit ihm.
- `read_only = false` + Standard-Toolsets (`core`, `config`, `helm`) → der Server bietet auch
  Schreib-/Exec-Tools (`pods_delete`, `helm_install`, `resources_delete`, …). Die **Sandbox-Whitelist**
  (Abschnitt 5) beschränkt nur **Tool-Aufrufe des Agenten** (Read-only = `allow`, übrige K8s-Tools bei
  OpenCode/Mammouth/Claude `ask`, bei Vibe `deny`) — sie ist **keine** Netz-/Sandbox-Grenze: Der
  `mcp-gateway` ist aus der Sandbox direkt per `curl` erreichbar und führt beliebige Tools aus (Issue #229).
  Für Dev-Cluster ggf. `read_only = true` bzw. Toolsets auf `core,config` reduzieren.
- kubeconfig/Credentials bleiben **ausschließlich** im Host-Prozess; die Sandbox sieht nur MCP.
  `configuration_view` ist in der Kit-Whitelist gesperrt (würde die kubeconfig inkl. Client-Cert/Key liefern).
- Trust-Boundary, Gateway-Bypass und lokale Mitigationen: [mcp-gateway-security.md](mcp-gateway-security.md)
  (Issue #229).

> [!CAUTION]
> **Produktions-No-Go (Option A, Standard-Config):** `denied_resources` für `Secret` ist **deaktiviert**,
> weil das `helm`-Toolset sonst nicht funktioniert (Helm = Releases als Secrets). Damit kann der
> Sandbox-Agent über `resources_get`/`resources_list` **alle Cluster-Secrets inkl. `.data` lesen**
> (z. B. Helm-Release-Values, DB-/LDAP-/Kafka-/Registry-Passwörter). Für Produktions-Cluster ist dieser
> Betrieb nicht zulässig — dort entweder den MCP-Server weglassen oder `denied_resources` aktivieren
> (Helm-Tools entfallen dann).

## Referenzen (via ctx7 / GitHub)

- Config-Referenz: `containers/kubernetes-mcp-server` → `docs/configuration.md`
- Releases (Windows-Binary): https://github.com/containers/kubernetes-mcp-server/releases
- sbx MCP-Gateway: `npx ctx7 docs /docker/docs "sbx mcp add register MCP server url"`
