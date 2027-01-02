# Testing

## IntelliJ run configurations and local verification


> **Wichtig:** In der Sandbox-Laufzeit ist `sbx` **nicht** verfügbar (nicht im Sandbox-Image installiert — unabhängig
> von WSL). Validierung und Sandbox-Tests laufen daher auf dem Windows-Host via PowerShell (Docker Desktop nativ) —
> der Agent erreicht sie über den IntelliJ MCP (`mcp-gateway_execute_run_configuration` bzw.
> `mcp__mcp-gateway__execute_run_configuration`) mit den Run-Configs in `.run/`.
> `idea_execute_run_configuration` (Legacy-Name der Direkt-Config) ist dabei nicht mehr relevant.
> Der Aufruf mit der Config **ohne** `waitForExit=false` timeout't nach 15 min, obwohl der Test
> (~8 min) evtl. noch läuft — dann Prozessstatus via `mcp-gateway_execute_terminal_command` + `Get-Process python` prüfen.

IntelliJ Run-Configs (`.run/*.run.xml`; die `local-test-kits-*` rufen `local-test/local-test-kits.py` auf, die `build-and-publish-*-image`-Configs die jeweiligen Publish-Skripte):

| Config | PARAMETERS | Zweck |
|--------|-----------|-------|
| `local-test-kits-full` | *(leer)* | Alle 6 Szenarien (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi): validate + Secrets + Sandbox |
| `local-test-kits-validate-only` | `--validate-only` | Nur `sbx kit validate` (alle Kits; v3 via Kit-Builder), keine Sandbox |
| `local-test-kits-opencode-v3` | `opencode-v3` | Nur OpenCode-v3-Workload (Sandbox) |
| `local-test-kits-opencode2` | `opencode2` | Nur OpenCode-2-Workload (Sandbox) |
| `local-test-kits-claude-v3` | `claude-v3` | Nur Claude-v3-Workload (Sandbox) |
| `local-test-kits-mammouth` | `mammouth` | Nur Mammouth-Szenario (Sandbox) |
| `local-test-kits-mistral-vibe` | `mistral-vibe` | Nur Mistral-Vibe-Szenario (Sandbox) |
| `local-test-kits-pi` | `pi` | Nur Pi-Szenario (v3-Workload, Sandbox) |
| `build-and-publish-pi-image` | — | Baut/pusht das Pi-v3-Image lokal (`local-test/build-and-publish-pi-image.py`, `buildx -f pi-agent/pi-agent.yaml`; Tag `<pi-version>-<branch-slug>.<timestamp>` + `local`, Log `target/build-and-publish-pi-image.log`); das `local-test-kits-pi`-Szenario testet danach `:local` bzw. baut das Verzeichnis |
| `build-and-publish-mistral-vibe-image` | — | Baut/pusht das Vibe-Image lokal (`local-test/build-and-publish-mistral-vibe-image.py`, Tag `<pin>-<branch-slug>.<timestamp>` + `local`); schreibt die Konsolen-Ausgabe (inkl. docker/buildx) zusätzlich nach `target/build-and-publish-mistral-vibe-image.log` (gitignored); `--build-only` baut ohne Push. Das lokale `local-test-kits-mistral-vibe`-Szenario testet danach den `:local`-Tag |
| `build-and-publish-mammouth-image` | — | Baut/pusht das Mammouth-Image lokal (`local-test/build-and-publish-mammouth-image.py`, Tag `<mammouth-version>-<branch-slug>.<timestamp>` + `local`, Log `target/build-and-publish-mammouth-image.log`); das `local-test-kits-mammouth`-Szenario nutzt danach `MAMMOUTH_IMAGE_TAG=local` (v3) |
| `build-and-publish-opencode-v3-image` | — | Baut/pusht das OpenCode-v3-Workload-Image lokal (`local-test/build-and-publish-opencode-v3-image.py`, Tag `<basever>-<branch-slug>.<timestamp>` + `local`, Log `target/build-and-publish-opencode-v3-image.log`); das `local-test-kits-opencode-v3`-Szenario nutzt `OPENCODE_V3_IMAGE_TAG=local` bzw. baut das Verzeichnis |
| `build-and-publish-opencode2-image` | — | Baut/pusht das OpenCode-2-Workload-Image lokal (`local-test/build-and-publish-opencode2-image.py`, Tag `<basever>-<branch-slug>.<timestamp>` + `local`, Log `target/build-and-publish-opencode2-image.log`); das `local-test-kits-opencode2`-Szenario nutzt `OPENCODE2_IMAGE_TAG=local` bzw. baut das Verzeichnis |
| `build-and-publish-claude-v3-image` | — | Baut/pusht das Claude-v3-Workload-Image lokal (`local-test/build-and-publish-claude-v3-image.py`, Tag `<basever>-<branch-slug>.<timestamp>` + `local`, Log `target/build-and-publish-claude-v3-image.log`); das `local-test-kits-claude-v3`-Szenario nutzt `CLAUDE_V3_IMAGE_TAG=local` bzw. baut das Verzeichnis |

> **`.run/*.run.xml` in IntelliJ-Form committen:** IntelliJ schreibt jede `PythonConfigurationType`-Config beim
> Öffnen/Ausführen um — es entfernt `DEBUG_JUST_MY_CODE`, ergänzt
> `<EXTENSION ID="PythonCoverageRunConfigurationExtension" runner="coverage.py" />` plus `RUN_AS_SCRIPT` und lässt
> das Trailing-Newline am Dateiende weg. Alle 15 Configs liegen deshalb in genau dieser Form im Repo; sonst zeigt der
> Branch nach jedem IDE-Lauf einen Diff (auf `master` ist das ein Fehlalarm). Neue Configs aus einer bestehenden Datei
> ableiten und eine doch auftretende Umschreibung mitcommitten statt sie zu verwerfen.

Alle Configs nutzen dasselbe SDK (`~\AppData\Local\Microsoft\WindowsApps\python3.exe`), WORKING_DIRECTORY
`$PROJECT_DIR$` (Repo-Root = Sandbox-Workspace), `PYTHONUNBUFFERED=1`. Neue Config in `.run/` anlegen = nur eine XML-Datei mit passendem
`PARAMETERS`; IntelliJ erkennt sie (die `get_run_configurations`-Liste kann kurz veraltet sein — direkt per Namen starten
funktioniert trotzdem). Die `local-test-kits.py`-Läufe schreiben ihre gesamte Ausgabe zusätzlich nach
`target/local-test-kits-<agent>.log` (Tee, gitignored), analog zu den `build-and-publish-*.log`.

Die Sandbox-Szenarien mounten als Workspace den **Repo-Root** (`--workspace <pfad>` bzw.
`$WORKSPACE_DIR` übersteuert; kein Temp-Dir mehr — Default ist bewusst nicht das Aufrufverzeichnis).
Der Test startet den Agenten nicht und schreibt nichts ins Workspace.

Äquivalente PowerShell-Befehle:

```powershell
python local-test\local-test-kits.py --validate-only   # nur Validierung (v3 via Kit-Builder)
python local-test\local-test-kits.py opencode-v3       # nur OpenCode-v3-Workload
python local-test\local-test-kits.py opencode2         # nur OpenCode-2-Workload
python local-test\local-test-kits.py claude-v3         # nur Claude-v3-Workload
python local-test\local-test-kits.py mammouth          # nur Mammouth-Sandbox
python local-test\local-test-kits.py mistral-vibe      # nur Mistral-Vibe-Sandbox
python local-test\local-test-kits.py pi                # nur Pi-Sandbox
python local-test\local-test-kits.py                   # alle Szenarien
```


## Automated kit test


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

CI mode (fake API keys, no real Mammouth/Mistral API call — only proxy env wiring; used by `.github/workflows/e2e.yml`):

```bash
python local-test/local-test-kits.py --ci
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


## GitHub Actions (CI)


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
> `--validate-only` validates all kits via the kit builder (`sbx kit validate ./<kit>/` without `--offline`, builder sandbox `sbx-kit-builder`, offline-probe fallback) and runs the drift/pin/generator/link checks. It additionally checks the **CLI pins**: `OPENCODE_VERSION` (npm `opencode-ai`, 1.x), `OPENCODE2_VERSION` (npm `@opencode/cli`, 2.x) und
> `CLAUDE_VERSION` (npm `@anthropic-ai/claude-code`) direkt am jeweiligen Dockerfile-`ARG` (Single Source of Truth, Issue #184; keine Konstanten/Workflow-Variablen mehr); die gemeinsame Basis der
> Custom-Workload-Kits (`docker.io/sbx/shell-docker-image`) wird gegen die erwartete Docker-verwaltete Basis
> geprüft (Konstante `SHELL_BASE_IMAGE_EXPECTED` und die Doku-Digests werden per Renovate-Custom-Manager im selben
> gruppierten PR wie die Dockerfiles mitgezogen), die **Mammouth-CLI-Pin** (`VERSION=` im spec-install) gegen das latest GitHub-Release (`mammouth-ai/code`)
> und die **Mistral-Vibe-Pin** (`ARG VIBE_VERSION` im Dockerfile, Image-Tag in der spec, gemeinsame Custom-Workload-Basis)
> gegen die latest PyPI-Version (`mistral-vibe`) — alle **warnen** (gelb), sobald eine neuere Version
> existiert (Renovate-Tracking, s. o.). Die **Bruno-CLI-Pin** (`@usebruno/cli@<v>` in allen drei Specs +
> Tooling-Dockerfiles) wird auf Drift geprüft (fail) und gegen die latest npm-Version verglichen (warn).
> Dasselbe gilt für die **MCP-Inspector-Pin** (`@modelcontextprotocol/inspector@<v>`, Issue #231).
