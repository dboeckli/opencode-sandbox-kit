# opencode-sandbox-kit

Sandbox Kit (v3 workloads) for OpenCode / OpenCode 2 / Claude Code / Mammouth Code / Mistral Vibe / Pi with ctx7 and IntelliJ/Kubernetes/Docker/Browser MCP via the sbx MCP Gateway.
Repo: https://github.com/dboeckli/opencode-sandbox-kit (kanonisch)

## Harte Regeln (immer befolgen)

1. **Diff-Review:** Nach Änderungen **nur** den Diff als `target/review/changes.patch` erzeugen (`mkdir -p target/review && git diff <base> > target/review/changes.patch`; `<base>` z. B. `master...HEAD`, sonst `git diff`/`git diff HEAD`; `target/` ist gitignored) und diese Datei in IntelliJ öffnen (`mcp-gateway_open_file_in_editor`) — keine Einzeldateien öffnen (der MCP-Server hat kein Diff-Tool; die `.patch` liefert den Diff-View).
2. **Feature Branch:** Vor jeder Änderung einen Branch `feature/<kurzer-text>` anlegen (mit Issue: `feature/<nummer>-<max-4-wörter>`); nie direkt auf `master`/`main` committen oder pushen.
3. **Kein Auto-Commit/-Push:** `git commit`, `git push` und PR-Erstellung nur nach expliziter Zustimmung des Users; vor einem Push den Diff freigeben lassen.

Details zu Umgebung, MCP-Whitelist, Auth und Tooling stehen in den Abschnitten unten.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for `dboeckli/opencode-sandbox-kit` and are managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles map to this repo's labels; `needs-triage` maps to `status: needs-assignment` and `ready-for-agent` maps to `status: accepted`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Environment (wichtig!)

Der Agent läuft in einer **Docker-Sandbox** (MicroVM). Das Kit ist aber ein **Windows-Setup** — der Host
(IntelliJ MCP auf `localhost:64615`, Port 64615 seit IDEA 2026.2.2, Legacy 64342; in die Sandbox **nur** über den
sbx MCP Gateway, die direkten Host-Ports sind bewusst nicht allow-listed, Issue #163) läuft immer auf Windows:

- **Agent-Sandbox** (hier): Agent-Laufzeit — ich teste Linux-Tools (`ctx7`, `curl`, ...), Versions-Checks und Doku-Recherche. `sbx` ist hier **nicht** verfügbar (nicht im Sandbox-Image installiert).
- **Windows/PowerShell** (User, **Standard**): Alle Sandbox-Befehle (`sbx run`, `sbx exec`, `sbx template rm`, `sbx secret set`) führt der User in PowerShell aus — Docker Desktop läuft nativ auf Windows.
- **Ubuntu-WSL** (User, Alternative): Die Sandbox-Befehle laufen auch aus einem Ubuntu-WSL-Setup heraus (Laufzeitumgebung dort: **Ubuntu 26.04**) — inkl. Host-MCP-Zugriff über den sbx MCP Gateway (`host.docker.internal` für Docker) und der Secret-Injection. Der Host bleibt derselbe: IntelliJ auf Windows.
- Dokus (AGENTS.md/README) müssen **PowerShell-Syntax** verwenden.

## Git & Branches

- **Renovate/Dependabot-Branches** (`renovate/…`, `dependabot/…`) sind die Ausnahme von Regel 2: nicht umbenennen, nicht löschen, nicht direkt darauf pushen. Sollen Änderungen an einem solchen PR gemacht werden, einen eigenen `feature/…`-Branch anlegen und einen separaten PR erstellen.
- **Push:** Jeder `git push` — auch auf einen Feature Branch — nur nach vorheriger, expliziter Zustimmung (pro Push, nicht pauschal). Auch wenn zuvor Commits/Pushes freigegeben wurden, niemals direkt auf `master`/`main` pushen; Ausnahme nur, wenn der User das **in derselben Anweisung explizit** verlangt. Force-Push und `git push --no-verify` ebenfalls nur nach ausdrücklicher Anweisung; vor dem Push den Diff präsentieren (Regel 1).
- **Hooks (mechanisch erzwungen):** Aktiv via `core.hooksPath`; in der Sandbox als globaler Hook für den `agent`-User installiert (`install-tooling-user.sh`, ersetzt dort die repo-lokalen `.git/hooks`). `.githooks/pre-push` blockt direkte Pushes auf `master`/`main`, Branch-Namen außerhalb `feature/*`/`dependabot/*`/`renovate/*` (Ausnahme `development` nur `apifirst-sb`) und Co-Authoring-/AI-Attribution-Trailer in ausgehenden Commits; `.githooks/commit-msg` entfernt solche Trailer beim Committen. Pro Clone aktivieren mit `git config core.hooksPath .githooks`.
- **Git-Identität:** Alle sechs Descriptors deklarieren `com.docker.sandbox/git-identity@1` (`optional: true`): sbx übernimmt `user.name`/`user.email` aus der Host-Git-Config als globale Git-Defaults (nur diese zwei Werte, die Quelle wird nicht in die Sandbox exponiert; repo-lokale Config behält Vorrang; Cloud übersprungen). Kein `~/.gitconfig`-Mount, keine Identität im Kit.
- **Nicht per Hook erzwingbar:** User-Zustimmung (Regel 3) und Diff-Review (Regel 1) bleiben manuelle Pflichten.

### Feature Branch mit GitHub-Issue (Zusatzregel)

Gehört zu einem Feature Branch ein GitHub-Issue, gilt zusätzlich:

- **Namenskonvention:** `feature/<issue-nummer>-<kurzer-text>` — Issue-Nummer direkt nach `feature/`, danach ein
  Dash, danach ein kurzer Text mit **maximal 4 Wörtern** (z. B. `feature/66-github-packages-maven`).
- **Verdrahtung:** Der Branch wird im Issue verlinkt (Feld „Development"/Linked Branches). Am saubersten legt man
  den Branch **direkt über die GitHub-GraphQL-Mutation `createLinkedBranch`** an (`issueId` + `oid` = Base-SHA +
  `name`) — sie erstellt und verlinkt den Branch in einem Schritt. Alternativ `gh issue develop <nummer> --name <branch>`.
  **Nicht** vorher per REST/Git anlegen: `createLinkedBranch` verknüpft nur frisch angelegte Branches, sonst
  schlägt die Verknüpfung fehl (`linkedBranch: null`).

## GitHub Actions: `action_required` — Build manuell freigeben (Pflicht)

Endet ein CI-Lauf nach Push/PR mit **`action_required`** (typisch: kein Job gestartet, PR-Status
„Expected — Waiting" bzw. `BLOCKED`), liegt das in der Regel an der **manuellen Freigabepflicht für
geänderte Pipelines** (`.github/workflows/*.yml` wurde im Branch/PR geändert). Den **Entwickler
darauf hinweisen, den Build im GitHub-UI manuell freizugeben** (Actions-Tab → Run → „Review" /
Approve) und die Freigabe abwarten. **Keine Workarounds** zur Umgehung der Freigabe: kein
Close/Reopen des PRs, kein Rerun über die API, kein Force-Push/Empty-Commit.

## Commands

- `python local-test/local-test-kits.py --validate-only` — validate all kits (v3 via kit builder); run it after every change and report the output as evidence before committing
- `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` — einmalig (IntelliJ MCP auf dem Host registrieren; Voraussetzung für `--static-mcp idea`, siehe Abschnitt "IntelliJ MCP")
- `sbx mcp add k8s …` / `sbx mcp add docker …` / `sbx mcp add browser …` — einmalig (host-seitigen Kubernetes-, lokalen Docker- bzw. Browser-MCP-Server (Playwright, Firefox) am sbx MCP Gateway registrieren; Voraussetzung für `--static-mcp …k8s…`/`…docker…`/`…browser…`, siehe `docs/mcp/kubernetes-mcp-server.md`, `docs/mcp/docker-mcp-server.md` bzw. `docs/mcp/browser-mcp-server.md`)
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
- `--skills=off` gehört in **jedes** `sbx run`/`sbx create`: der Host-Shared-Skills-Store wird nicht gemountet (Trust Boundary); die Kit-Skills kommen aus `dboeckli/ai-agent-skills`, nicht vom Host. Nur bei Sandbox-Erstellung wirksam — bestehende Sandbox neu erstellen. Doku: https://docs.docker.com/ai/sandboxes/workflows/agent-skills/
- ctx7 ist im Kit-Image eingebacken (`npm install -g ctx7` im Dockerfile); `npx ctx7 setup --opencode` konfiguriert nur ctx7 für OpenCode (nicht Teil des Kits)
- `npx ctx7 docs /docker/docs <query>` — sbx CLI / sandbox documentation (ctx7 library ID: `/docker/docs`; deckt Commands/Flags + Manuels ab — inkl. generierter CLI-Referenz `data/sbx_cli/*.yaml` —, indexiert aber den Docs-`main`-Branch statt unseres Pins; `/docker/sbx-releases` liefert nur Installation/Releases. Exakte `--help`-Dumps der gepinnten Version: `~/sbx-cli.md`)
- `python local-test/local-test-kits.py` — automate the 6 scenarios (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi): validate kits, check secrets, create sandboxes, run startup checks (**inkl. MCP-Client-Verdrahtung pro Sandbox**: `mcp-client` + `mcp-tools` via `MCP_CHECK_DEEP=1`), remove sandboxes (`--keep` to keep them)
- `python local-test/local-test-kits.py --ci` — CI mode (used by GitHub Actions `.github/workflows/e2e.yml`): fake API keys, no real mammouth/mistral API call (only proxy env wiring)
- `python local-test/local-test-kits.py --validate-only` — only `sbx kit validate` (all kits), no secrets check; v3 kits are always validated through the kit builder (also in full runs; `--skip-v3-builder` falls back to the offline probe for CI scenario runs) (`sbx kit validate ./<kit>/` without `--offline`, builder sandbox `sbx-kit-builder`; falls back to the offline probe with a warning when Docker/KVM is unavailable). No sandbox start (default is starting the sandboxes); includes the Stack Exchange + sbx CLI offline-doc update checks, the install-script sync check, die **Pin-Checks** (`OPENCODE_VERSION` [OpenCode-CLI, npm `opencode-ai`, 1.x], `OPENCODE2_VERSION` [npm `@opencode/cli`, 2.x] und `CLAUDE_VERSION` [Claude-CLI, npm `@anthropic-ai/claude-code`] direkt am Kit-Dockerfile-`ARG` — Single Source of Truth, Issue #184, keine Duplikate in Workflows/`local-test-kits.py`; Basis aller Custom-Workload-Kits = Docker-verwaltete `docker.io/sbx/shell-docker-image:latest`, Issue #254), den **OpenCode-v3/Mammouth Plugin-Dependency-Checks** (exakte Pins + Lockfile + `npm ci`-Preinstall, Issues #290/#306; OpenCode 2: kein `package.json`/`node_modules` als Bootstrap-Guard, Issue #306), den **Mammouth-CLI-Versions-Check** (Pin vs. latest GitHub-Release `mammouth-ai/code`), den **Mistral-Vibe-Versions-Check** (Dockerfile-Pin + spec-Image-Tag + gemeinsame Custom-Workload-Basis vs. latest PyPI `mistral-vibe`), den **Docker-MCP-Server-Versions-Check** (Pin PyPI `mcp-server-docker-dboeckli==<v>` in `docs/mcp/docker-mcp-server.md` + README vs. latest PyPI-Version, Issue #250/#286), den **Bruno-CLI-Versions-Check** (Pin `@usebruno/cli@<v>` in allen Kit-Dockerfiles, Drift-Check + latest npm), den **MCP-Inspector-Versions-Check** (`@modelcontextprotocol/inspector@<v>`, Issue #231, gleiches Muster), den **Pi-Versions-Check** (Descriptor/Dockerfile-Pin + gemeinsame Custom-Workload-Basis vs. latest npm `@earendil-works/pi-coding-agent`) und den **Node-Baseline-Check** (Issue #138: prüft per Docker best-effort die Node-Version der Basis `docker.io/sbx/shell-docker-image:latest`; warnt, sobald sie ≥ 24 sind → dann `install-tooling.sh node` + `nodejs.org`-Allowlist entfernen)
- `python local-test/regenerate-sbx-doc.py [<version>]` — regenerate `opencode-v3-agent/files/home/sbx-cli.md` (all `--help` outputs) from the pinned `docker/sbx-releases` release binary and sync all six kit copies (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi) (default: `SBX_VERSION` from `.github/workflows/validate.yml`; pass an explicit release tag to override). `local-test-kits.py --validate-only` fails when the documented version diverges from the (Renovate-managed) pin and tells you to run this script


## Image-Versionierung (Agent-Images)

Betrifft `sbx-opencode`, `sbx-opencode2`, `sbx-claude`, `sbx-mammouth`, `sbx-mistral-vibe` und `sbx-pi-agent`.
Basis-Version `<basever>`:
- **opencode-v3**: `OPENCODE_VERSION` (OpenCode-CLI, npm `opencode-ai`, bewusst 1.x) = `ARG OPENCODE_VERSION`; Basis `docker.io/sbx/shell-docker-image:20261216-6ebceacf01903b57db212148dc476e460d6dccf0@sha256:acdaac118191ea782e4a8e566935c66eb782349eee80853c1b40f0a86c1314ac` (datierter Tag + Digest gepinnt; Renovate, Issue #254)
- **opencode2-v3**: `OPENCODE2_VERSION` (OpenCode-2-CLI, npm `@opencode/cli`, bewusst 2.x; Plugin-API `@opencode/plugin`, native `providers`/`permissions`/`mcp.servers`, TUI `cli.json`) = `ARG OPENCODE2_VERSION`; Basis `docker.io/sbx/shell-docker-image:20261216-6ebceacf01903b57db212148dc476e460d6dccf0@sha256:acdaac118191ea782e4a8e566935c66eb782349eee80853c1b40f0a86c1314ac` (datierter Tag + Digest gepinnt; Renovate, Issue #254/#266)
- **claude-v3**: `CLAUDE_VERSION` (Claude-CLI, npm `@anthropic-ai/claude-code`) = `ARG CLAUDE_VERSION`; Basis `docker.io/sbx/shell-docker-image` (datierter Tag + Digest, nightly Rebuilds, Issue #254)
- **mammouth**: die Mammouth-CLI-Version = `ARG MAMMOUTH_VERSION` im Dockerfile
- **mistral-vibe**: die Vibe-Version = `ARG VIBE_VERSION`
- **pi**: die Pi-Version = `ARG PI_VERSION`

`<slug>` = Branch-Name (lowercase, Nicht-Alphanumerisches → `-`); `<ts>` = UTC `YYYYMMDDHHMMSS`
(Semver-Prerelease, kein `+`). Identische Logik in `.github/workflows/build-and-publish-<name>-image.yml`
und `local-test/build-and-publish-<name>-image.py` (`<name>` = `opencode-v3`/`opencode2`/`claude-v3`/`mammouth`/`mistral-vibe`/`pi`).

**Registry (zentraler Umschalter):** Alle Images liegen unter dem Prefix `IMAGE_PREFIX` (Registry + Namespace
[+ Repo] ohne Image-Namen; Image = `<IMAGE_PREFIX>/sbx-<name>:<tag>`). Default Docker Hub
`vars.IMAGE_PREFIX` (CI, Fallback im Workflow = Docker Hub), Env `IMAGE_PREFIX` (`local-test-kits.py` + `local-test/build-and-publish-*.py`),
`args.imagePrefix` (`mammouth-agent`/`mistral-vibe-agent` spec, via `--kit-arg imagePrefix=…`). Umschalten = Repo-Variable/Env setzen (Default = Docker Hub).

| Kontext | Auslöser | Registry-Push |
|---------|----------|---------------|
| Lokal | Run-Config `build-and-publish-<name>-image` | ja: `<basever>-<slug>.<ts>` + `:local` |
| CI – master/main | Push/Merge auf `master`, `workflow_dispatch` auf master | ja: `<basever>` + `:latest` |
| CI – Feature-Branch (manuell) | `workflow_dispatch` von `build-and-publish-<name>-image` (Input `push`, Default `true`) | ja: `<basever>-<slug>.<ts>` + `<slug>` (mit `push: false` build-only) |
| CI – Feature-Branch (e2e) | Push auf Branch → `e2e.yml` | **nein** (build-only, `push: false`; Szenario baut/läuft das lokale Kit-Verzeichnis) |
| CI – PR | `pull_request` | **kein Image** — PRs triggern nur `validate.yml` (`e2e.yml` hat keinen `pull_request`-Trigger) |

Verwendung:
- `:local` → `local-test-kits-{opencode-v3,opencode2,claude-v3,mammouth,mistral-vibe,pi}` (Default von `OPENCODE_V3_IMAGE_TAG`, `OPENCODE2_IMAGE_TAG`,
  `CLAUDE_V3_IMAGE_TAG`, `MAMMOUTH_IMAGE_TAG`, `VIBE_IMAGE_TAG`, `PI_IMAGE_TAG`).
- Release-Tag `<basever>` bzw. Remote `:latest` (`<basever>` = jeweiliger CLI-Pin aus dem Dockerfile-`ARG`;
  Startcommands nutzen `:latest`/`<tag>` statt fixer Release-Nummern).
- e2e-Szenario (`<AGENT>_IMAGE_TAG`): auf `master`-Push der Release-Tag `<basever>` (baut+pusht); bei
  `schedule`/`workflow_dispatch` und Branch-Push **build-only** (`push: false`) — das Szenario baut/läuft dann
  das lokale Kit-Verzeichnis (kein Registry-Pull). Das frisch gebaute Branch-Image prüft der Build-Job selbst auf
  den Pin (`docker run --entrypoint <tool> <img> --version` == Pin). Übergabe per
  Image-Ref `<IMAGE_PREFIX>/sbx-<name>:<tag>` (alle Kits sind v3-Workloads).

Eigenschaften:
- **Nicht inhaltsgebunden:** Der Tag hängt nur an `<basever>`. Tool-/CLI-Versionsbumps ändern ihn nicht —
  ein Master-Publish **überschreibt** `<basever>` und `:latest` (Tags sind nicht unveränderlich).
- **Manuell** gepushte Feature-Branch-Tags sind durch `<slug>.<ts>` eindeutig; der bewegliche `<slug>`-Tag zeigt auf
  den letzten manuellen Branch-Publish. `e2e` auf Branches und PRs pusht nichts; `:latest` gibt es nur auf master.

## Testing (lokale Verifikation per IntelliJ Run-Configs)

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

## IntelliJ MCP: Permission-Whitelist (kanonisch: `permissions.yaml`)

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
  `permissions.yaml` (generiert via `tools/gen-mcp-permissions.py`); die effektive `deny`-Liste steht in
  `docs/mcp/permissions-report.md`. Kurz: Read-only-Tools = `allow`, K8s-/Docker-/IDE-Schreib-/Exec-Tools =
  `ask` (Vibe/Pi: `deny`, weil sie nicht prompten können); `configuration_view` = `deny`. Der
  K8s-/Docker-MCP-Server läuft im vollen Umfang (`read_only = false`) — die Policy begrenzt den Agenten.
  > **Produktions-No-Go:** `denied_resources` für `Secret` ist in der Host-Config bewusst deaktiviert
  > (sonst bricht das `helm`-Toolset). Dadurch können `resources_get`/`resources_list` Cluster-Secrets
  > inkl. `.data` lesen — nur Entwicklungs-Cluster: `docs/mcp/kubernetes-mcp-server.md#sicherheit-kurz`.
**MCP-Permission-Policy (eine Quelle)**: Die Rechte aller sechs Kits werden aus der kanonischen
`permissions.yaml` (Repo-Root) generiert — agent-neutrale Tool-Globs, `default: deny`, letzte passende Regel
gewinnt. `tools/gen-mcp-permissions.py --generate` schreibt daraus die sechs Agent-Configs; `--check`
(ausgeführt in `local-test-kits.py --validate-only`) schlägt bei Drift fehl. Die effektiven `deny`-Tools
stehen im generierten Report `docs/mcp/permissions-report.md` — neue Gateway-Tools erscheinen dort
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

## GitHub Authentication

> **`sbx secret` (v0.38+):** Seit v0.38 ist das `-g`-Flag bei `sbx secret set` entfernt — Service-Secrets sind
> standardmäßig **global**, der Service ist ein Positionsargument (`sbx secret set github` statt
> `sbx secret set -g github`). Mit `--sandbox <name>` wird ein Secret auf eine Sandbox gescoped.
> Kit-deklarierte Services (context7, deepseek, openrouter, google, mammouth, zai, stackoverflow, sonarcloud, sonatype, github-maven) funktionieren identisch zu den Built-ins.
> **Neu:** Third-Party-v2-Kits benötigen pro Service ein **Credential-Binding** (`credentials.yaml`,
> Windows: `%APPDATA%\sbx\credentials.yaml`) — beim ersten Lauf interaktiv abgefragt, in CI vorab anlegen.

Für `gh` CLI in der Sandbox ein persönliches GitHub-Token (Name: `opencode-sandbox-kit-github-token`) erstellen und als Secret speichern:

```powershell
sbx secret set github -t "<github-token>"
```

Das Token wird via Proxy automatisch injiziert – `gh auth status` sollte in der Sandbox funktionieren.

### GitHub Packages Maven (`github-maven`)

Maven-Builds, die ein Artifact aus **GitHub Packages** (`maven.pkg.github.com`) auflösen, brauchen ein
**separates** klassisches PAT (nur Scope `read:packages`) — GitHub Packages akzeptiert kein OAuth-Token
(`gho_…`) und das `github`-Secret bleibt unverändert für `gh`/`git push`:

```powershell
# 1. Klassisches PAT mit Scope read:packages anlegen: https://github.com/settings/tokens
# 2. Secret registrieren
sbx secret set github-maven -t "<classic-pat-read-packages>"
```

In der Sandbox wirkt das Kit so (Lifecycle-Startup, `opencode-v3-agent/opencode-v3-agent.yaml`):
- `~/.m2/settings.xml` wird geschrieben mit einem `<proxies>`-Block (`gateway.docker.internal:3128` — Maven muss
  **durch den Sandbox-Proxy routen**, damit die Credential-Injection greifen kann) und dem Server `github`
  (`<password>${env.GITHUB_MAVEN_TOKEN}</password>`).
- Die Proxy-CA wird in die JDK-`cacerts` importiert (Java/Maven müssen das TLS-Intercept des Proxys vertrauen).
- Der Proxy injiziert den echten `ghp_…`-Token als `Authorization: Bearer <pat>` bei Requests an
  `maven.pkg.github.com` (GitHub Packages akzeptiert den klassischen PAT als Bearer; die `scheme: basic`-Injection
  des Proxys funktioniert nicht und wird nicht verwendet). Der Token liegt nie im Sandbox-Filesystem.
`gh auth status` zeigt weiterhin den vollen OAuth-Token des `github`-Secrets.

> **Wichtig:** Nur echte Maven-Builds (`./mvnw validate` etc.) sind repräsentativ — `mvn dependency:get` ignoriert
> settings-`<proxies>` und läuft an der Injection vorbei (401 ist dort ein Fehlalarm).


### Maven Host-Cache wiederverwenden (optional)

Jede Sandbox lädt Dependencies neu. Um den **lokal gefüllten** Maven-Cache des Hosts zu nutzen, den Host
`~/.m2/repository` **read-only** mounten (keine Credentials, nur Artefakte):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Der Lifecycle-Startup erkennt den Mount (`/c/Users/<user>/.m2/repository`, `/c/*/maven-repo` oder `/c/*/m2-repository`) und ergänzt ein aktives Profil mit
`<repository id="host-cache" url="file://…">` (snapshots disabled). Maven prüft dann: Sandbox-lokal → Host-Cache
(`file://`, kopiert lokal statt Netz) → echte Remotes (Central/GitHub Packages). Ohne Mount bleibt settings.xml
unverändert. Neu geladene Artefakte landen nur im Sandbox-lokalen Repo; der Host-Cache bleibt read-only.

## Anthropic Authentication

Für Claude Code in der Sandbox wird der Anthropic API-Key als Secret gespeichert und vom Proxy verwaltet – der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set anthropic
```

Es wird davon ausgegangen, dass `ANTHROPIC_API_KEY` nicht als Env-Variable gesetzt ist – der Key wird interaktiv eingegeben. Falls bereits ein OAuth-Token existiert, wird nachgefragt – mit `-f` überschreiben:

```powershell
sbx secret set anthropic -f
```

In der Sandbox sollte `env | grep -i ANTHROPIC` leer sein, während API-Calls über den Proxy trotzdem funktionieren.

## Context7 Authentication

Für höheres Rate-Limit kann ein Context7 API-Key (https://context7.com/dashboard) verwendet werden.
Das Kit deklariert den Service `context7` (`credentials[].apiKey` mit `name: CONTEXT7_API_KEY`,
`proxyManaged: true`). Den Key als Secret registrieren – der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set context7
```

In der Sandbox ist `CONTEXT7_API_KEY=proxy-managed` gesetzt (Platzhalter); die ctx7-CLI sendet
`Authorization: Bearer proxy-managed`, der Proxy ersetzt den Platzhalter transparent bei Requests
an `context7.com`. `echo $CONTEXT7_API_KEY` zeigt nie den echten Key.

## OpenRouter Authentication

OpenRouter ist als zusätzlicher Provider im OpenCode-Setup konfiguriert (`provider.openrouter` in
`opencode-v3-agent/files/home/.config/opencode/opencode.jsonc`, DeepSeek bleibt Default-Modell). `openrouter` ist
als **Kit-deklariertes Credential** im v3-Deskriptor hinterlegt (`credential@1`, `proxyManaged: true`). Den Key
als Secret registrieren; der Deskriptor setzt `OPENROUTER_API_KEY=proxy-managed`, der Proxy injiziert den echten
Key bei Requests an `openrouter.ai` – der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set openrouter
```

In der Sandbox ist `OPENROUTER_API_KEY=proxy-managed` gesetzt (Platzhalter); OpenCode sendet
`Authorization: Bearer proxy-managed`, der Proxy ersetzt den Platzhalter transparent bei Requests
an `openrouter.ai`. `echo $OPENROUTER_API_KEY` zeigt nie den echten Key.

## Google Authentication

Google Gemini ist als zusätzlicher Provider im OpenCode-Setup konfiguriert (`provider.google` in
`opencode-v3-agent/files/home/.config/opencode/opencode.jsonc`, DeepSeek bleibt Default-Modell). `google` ist als
**Kit-deklariertes Credential** im v3-Deskriptor hinterlegt (wie `openrouter`, `credential@1`,
`proxyManaged: true`). Den Key als
Secret registrieren; der Deskriptor setzt den Platzhalter `GOOGLE_GENERATIVE_AI_API_KEY=proxy-managed`,
der Proxy injiziert den echten Key bei Requests an `generativelanguage.googleapis.com` – der Key liegt nie im Sandbox-Filesystem:

```powershell
# 1. API-Key erstellen: https://aistudio.google.com/apikey
# 2. Secret registrieren
sbx secret set google
```

In der Sandbox ist `GOOGLE_GENERATIVE_AI_API_KEY=proxy-managed` gesetzt (Platzhalter); OpenCode sendet
den Platzhalter als Key, der Proxy ersetzt ihn transparent bei Requests
an `generativelanguage.googleapis.com`. `echo $GOOGLE_GENERATIVE_AI_API_KEY` zeigt nie den echten Key.

### Token-Scopes (aktuell konfiguriert)

| Scope | Beschreibung |
|-------|-------------|
| `read:org` | Organisationen lesen |
| `read:packages` | Packages lesen |
| `read:project` | Projects lesen |
| `read:user` | Benutzerdaten lesen |

> **Hinweis:** Für Private-Repo-Zugriff, Push oder PR/Issue-Erstellung wird zusätzlich das `repo`-Scope benötigt. Dies kann via `gh auth refresh -h github.com -s repo` nachgefordert werden.

## Stack Overflow Authentication

Stack Overflow ist eine **optionale Fallback-Quelle** (`api.stackexchange.com`) bei konkreten
Fehlermeldungen (Exception-Stacktraces, Build-Fehler, Plugin-Konflikte), wenn Context7 **keine
Ergebnisse** liefert. Den API-Key anlegen unter https://stackapps.com/applications (Application
registrieren, dann `key` kopieren). Das Kit deklariert den Service `stackoverflow`
(`credentials[].apiKey` mit `name: STACKOVERFLOW_API_KEY`, `proxyManaged: true`). Den Key als
Secret registrieren – der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set stackoverflow
```

In der Sandbox ist `STACKOVERFLOW_API_KEY=proxy-managed` gesetzt (Platzhalter); der Agent sendet
`Authorization: Bearer proxy-managed`, der Proxy ersetzt den Platzhalter transparent bei Requests
an `api.stackexchange.com`. `echo $STACKOVERFLOW_API_KEY` zeigt nie den echten Key.

Die API-Doku liegt **offline im Kit**: `opencode-v3-agent/files/home/stackexchange-api.md` → `~/stackexchange-api.md`
(kompakte Endpoint-Tabelle, generische Parameter, API-Version `api_revision`); Detail-Doku mit allen
Parametern je Methode in `~/stackexchange-api-detail.md` (nur bei Bedarf lesen). Das spart Kontext —
die Website https://api.stackexchange.com/docs wird nur noch bei Unklarheiten abgerufen. Die
API-Version (`api_revision`) kann per `GET /2.3/info?site=stackoverflow` verifiziert werden.
Der **Update-Check** läuft im Validate-Script (`local-test/local-test-kits.py --validate-only`,
IntelliJ-Config `local-test-kits-validate-only`): er vergleicht die dokumentierte Version in den
Doku-Dateien mit dem offiziellen Change-Log (`https://api.stackexchange.com/docs/change-log`) und
**schlägt fehl**, wenn eine neuere Version existiert (Doku-Dateien + `api_revision` aktualisieren).
Alle Kits führen identische Kopien (`opencode-v3-agent/files/home/`, `mammouth-agent/files/home/`, ...),
weil jeder Agent sein eigenes
`files/home/`-Mapping hat.

Nutzungsregeln (siehe `opencode-v3-agent/context.md` bzw. `claude-v3-agent/context.md`):
- **Letzte Quelle** in der Abfragehierarchie (nach Context7/anderen Quellen, nur bei leeren Ergebnissen).
- **Vor jedem API-Call** fragt die KI den Benutzer explizit um Erlaubnis.
- **Nie** über `websearch`/`webfetch`, nur als direkter API-Call gegen `api.stackexchange.com`.

## SonarCloud Authentication

SonarCloud (`https://sonarcloud.io`) stellt die CI-Analyse-Ergebnisse (Quality Gate, Issues,
Measures, Coverage) über die Web-API bereit — Ergebnis-Abfrage aus der Sandbox (kein `sonar-scanner`
in der Sandbox; Scans bleiben in der CI). Das Kit deklariert den Service `sonarcloud`
(`credentials[].apiKey` mit `name: SONAR_TOKEN`, `proxyManaged: true`); `sonarcloud.io` +
`*.sonarcloud.io` stehen in `permissions.network.allow`. Token anlegen unter
https://sonarcloud.io/account/security und als Secret registrieren — der Key liegt nie im
Sandbox-Filesystem:

```powershell
sbx secret set sonarcloud
```

In der Sandbox ist `SONAR_TOKEN=proxy-managed` gesetzt (Platzhalter); der Agent sendet
`Authorization: Bearer proxy-managed`, der Proxy ersetzt den Platzhalter transparent bei Requests
an `sonarcloud.io`. `echo $SONAR_TOKEN` zeigt nie den echten Key.

Beispiel (Quality Gate; `<key>` = SonarCloud-Projekt-Key):

```bash
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/qualitygates/project_status?projectKey=<key>"
```

## Sonatype Central Portal Authentication

Die Central Portal API (`https://central.sonatype.com`, Publisher-API) und das Legacy-Nexus
(`https://oss.sonatype.org`) sind in der Netzwerk-Allowlist. Das Kit deklariert den Service
`sonatype` (`credentials[].apiKey` mit `name: SONATYPE_TOKEN`, `proxyManaged: true`, Injection als
`Authorization: Bearer` für beide Domains). Der User Token wird unter
https://central.sonatype.com/account erzeugt und ist ein `username:password`-Paar — als Secret den
**fertigen Base64-String** hinterlegen:

```powershell
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("username:password"))
sbx secret set sonatype -t $b64
```

In der Sandbox ist `SONATYPE_TOKEN=proxy-managed` gesetzt (`echo $SONATYPE_TOKEN` zeigt nie den
echten Token); der Proxy injiziert den echten `Authorization: Bearer`-Header bei Requests an
`central.sonatype.com`/`oss.sonatype.org`. Credential-Binding nötig (`sonatype.apiKey.domains:
[central.sonatype.com, oss.sonatype.org]`). Für öffentliche Abfragen (Suche, Maven-Central-
Metadaten, Mend-Badges) ist kein Token nötig.

## Offline Dokumentation (Repsy)

Die Repsy-Doku (Maven/Helm/NuGet/Npm/PyPI/Cargo/Docker auf `repo.repsy.io`) ist
**nicht in Context7** verfügbar. Das Kit checked den Hugo-Markdown-Source beim `setup.install`
(als User 1000) offline nach `~/docs/repsy-docs/` aus — Shallow-Clone (ohne Theme-Submodule,
nur `content/`), idempotent (`git pull --ff-only` bei erneutem Install):

```bash
git clone --depth 1 --single-branch https://github.com/repsyio/repsy-docs.git ~/docs/repsy-docs
```

Der Agent liest bei Bedarf **direkt den Markdown-Source** (token-effizienter als HTML-Parsing
der gerenderten Site) und kann per `git -C ~/docs/repsy-docs pull --ff-only` aktualisieren. Der
Clone läuft über `opencode-v3-agent/files/home/.local/bin/install-tooling-user.sh` (alle Kit-Kopien, Drift-Check
greift automatisch) — `github.com` ist bereits in der Network-Allowlist, keine spec.yaml-Änderung
nötig.

## Skills (Matt Pocock „grill skills" + eigene Skills)

Beim `setup.install` (User 1000) werden zwei Skill-Bundles nach `~/.agents/skills/` installiert
(`skills add -g -y …`; das CLI legt zusätzlich Symlinks in den Agent-Verzeichnissen an, u. a.
`~/.claude/skills/` und `~/.vibe/skills/`).

### Matt Pocock ([mattpocock/skills](https://github.com/mattpocock/skills), „grill skills")

Komplettes Repo, **gepinnt auf Release-Tag `v1.3.2`** (`skills add -g -y --all '…#v1.3.2'`; Update-/Pin-Check
`check_mattpocock_skills_update` in `local-test-kits.py`). Enthält 38 Skills, u. a.:

- **grilling** — Interview-Runden (Design-Tree) zum Schärfen von Plänen/Entscheidungen
- **grill-me** — Wrapper auf `grilling` (ohne Repo-Kontext)
- **grill-with-docs** — `grilling` + `domain-modeling`, legt dabei ADR/Glossar an
- **domain-modeling** — Domänenmodell/`GLOSSARY.md`/ADR
- **tdd**, **diagnosing-bugs**, **code-review**, **pr**, **research**, **retro**
- **to-spec**/**to-tickets**, **implement**/**implement-spec**, **prototype**, **triage**, **wayfinder**
- **ask-matt** (Router), **writing-for-agents**, **setup-matt-pocock-skills**
- plus `in-progress/`- und `misc/`-Skills (komplettes Repo; teils kurs-/TS-spezifisch)

Hinweis: Das `skills`-CLI und OpenCode kennen **kein** natives Gruppieren/Namespacing. `skills ls -g` zeigt
pro Skill nur die `Source` (`mattpocock/skills` vs. `dboeckli/ai-agent-skills`); `--rename`-Präfixe würden die
internen Skill-Aufrufe (z. B. `grill-me`→`grilling`) brechen.

### Meine Skills ([dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills))

- **camel-matrix** — Camel Spring Boot Kompatibilitätsmatrix
- **cc-best-practices** — Claude Code Best Practices
- **cron-schedule-planner** — GitHub-Actions-Cron-Zeitpläne: Übersicht, Kollisionen, Umverteilung
- **project-references** — Referenzprojekt-Suche
- **skill-best-practices** — SKILL.md Schreib-Guide

**Skill-Bundle statt Agent-Plugin (bewusst):** Wie zuvor bei Superpowers wird kein Agent-Plugin/Hook
verwendet — die Skills werden bei Bedarf über das `skill`-Tool geladen. Das vermeidet konkurrierende
Instruktionen zu den Kit-Regeln (Feature-Branch-Pflicht, kein Auto-Commit, `target/review`-Diff,
MCP-Permission-Policy aus `permissions.yaml`); **bei Konflikt gelten die Kit-Regeln**. Der Pocock-Pin
wird nicht per `skills update` bewegt, sondern über den Tag im Install-Skript (Validate-Check zeigt ein
neueres Release an).

Die Installation läuft über `opencode-v3-agent/files/home/.local/bin/install-tooling-user.sh` (alle
Kit-Kopien, Drift-Check) mit eigenem Guard (`~/.agents/skills/grilling`), damit vorgebackene Images ohne
den Pin beim Sandbox-Start nachinstallieren; `github.com` ist in der Network-Allowlist. Der e2e-Check
(`local-test-kits.py`) prüft `grilling`/`grill-me`/`grill-with-docs` sowie `domain-modeling`.

## Layout

- `permissions.yaml` — kanonische MCP-Permission-Policy (Single Source of Truth; agent-neutrale Tool-Globs, `default: deny`, last match wins)
- `tools/gen-mcp-permissions.py` — Generator: `--snapshot` (Gateway-Inventar), `--generate` (6 Agent-Configs + Deny-Report), `--check` (Drift, in `--validate-only`)
- `tools/mcp-tools.json` — Gateway-Tool-Inventar (Snapshot; Basis für Expandierung + Deny-Report)
- `docs/mcp/permissions-report.md` — generierter Report: effektiv `deny` je MCP-Server (Drift-Anzeige für neue Tools)

- `opencode-v3-agent/opencode-v3-agent.yaml` — v3 workload descriptor (Issue #242; Entrypoint `opencode-entrypoint`, Credentials inkl. openrouter/google, lifecycle)
- `opencode-v3-agent/opencode-v3-agent.dockerfile` — OpenCode-v3-Image (`docker.io/sbx/shell-docker-image:latest`-Basis + Kit-Tooling + Config/Plugins; OpenCode-CLI via npm `opencode-ai` auf 1.x gepinnt; Favoriten-Seeding im Entrypoint)
- `opencode-v3-agent/files/home/.config/opencode/` — OpenCode config (Permission-Whitelist für IntelliJ-MCP-Tools via sbx MCP Gateway `mcp-gateway_*`; Provider `deepseek`/`openrouter`/`google`/`zai` (GLM, `ZAI_API_KEY`)/`mistral` (Mistral-hosted GLM `zai-glm-5-3`, `MISTRAL_API_KEY`); keine direkte `mcp.idea`-Konfiguration, siehe Abschnitt "IntelliJ MCP: Permission-Whitelist (kanonisch: `permissions.yaml`)"); `package.json` + `package-lock.json` pinnen die Plugin-Dependencies exakt (`@opencode-ai/plugin` = `OPENCODE_VERSION`, Renovate) und werden im Image per `npm ci` vorinstalliert (kein Cold-Bootstrap beim Start, Issue #290)
- `opencode2-v3-agent/opencode2-v3-agent.yaml` — OpenCode-2-v3-Descriptor (Issue #266; Entrypoint `opencode2-entrypoint`, Credentials inkl. openrouter/google, lifecycle)
- `opencode2-v3-agent/opencode2-v3-agent.dockerfile` — OpenCode-2-Image (`@opencode/cli` 2.x gepinnt, npm-Postinstall hardlinkt das Plattform-Binary; unbenutzte glibc/musl/AVX2-Varianten werden nach dem Verify gepruned; Favoriten-Seeding im Entrypoint)
- `opencode2-v3-agent/files/home/.config/opencode/` — V2-Config (native `providers`/`permissions`/`mcp.servers` mit `codemode: false`, `cli.json` für TUI-Parts; Server-Plugin `startup-checks`, TUI-Part `tui-plugins/startup-checks-tui`; bewusst **kein** `package.json`/`node_modules` — OpenCode 2 bündelt die Plugin-Dependencies im CLI-Binary, kein Cold-Bootstrap, Issue #306, abgesichert durch Validate- und e2e-Checks)
- `claude-v3-agent/claude-v3-agent.yaml` — Claude-Code-v3-Workload-Descriptor (`kind: workload`, Issue #242; Credentials anthropic/github/context7, `agent-context` → `~/.claude/CLAUDE.md`, lifecycle CA/Maven)
- `claude-v3-agent/claude-v3-agent.dockerfile` — Claude-v3-Image (shell-docker-image-Basis + Kit-Tooling + `.claude`/`.claude.json` + managed-settings; Claude-CLI via npm `@anthropic-ai/claude-code` gepinnt; Entrypoint `claude-entrypoint`)
- `claude-v3-agent/files/home/.claude/` — Settings/Permission-Whitelist/Doku (Permission-Whitelist `mcp__mcp-gateway__*`; keine `mcpServers.idea`-Konfiguration, siehe Abschnitt "IntelliJ MCP: Permission-Whitelist (kanonisch: `permissions.yaml`)")
- `claude-v3-agent/files/home/.local/bin/claude-config.py` + `claude-entrypoint.sh` — merged MCP-Gateway + Kit-Settings vor dem CLI-Start
- `mammouth-agent/mammouth-agent.yaml` — v3 workload descriptor (`kind: workload`, `args.version`/`buildArg: MAMMOUTH_VERSION`, credentials, network-policy, agent-context, lifecycle)
- `mammouth-agent/mammouth-agent.dockerfile` — Mammouth image (shell-docker-image base + Kit-Tooling + Mammouth-CLI, `ENTRYPOINT [mammouth-entrypoint]`; Favoriten-Seeding im Entrypoint + Build; `npm ci` installiert `~/.config/mammouth/node_modules` fail-closed aus dem Lockfile, Issue #306)
- `mammouth-agent/files/home/.local/bin/mammouth-entrypoint.sh` — Entrypoint-Wrapper: seedet die Favoriten VOR dem TUI-Start, dann `exec mammouth` (der `setup.startup`-Hook läuft erst danach und verlöre das Race)
- `mammouth-agent/files/home/.local/bin/seed-mammouth-model-favorites.py` — idempotenter Seeder (Favoriten-Liste, Order bleibt, fehlende Modelle werden angehängt); wird im Entrypoint, im `setup.startup`-Hook und beim Image-Build ausgeführt
- `mammouth-agent/files/home/.config/mammouth/` — Mammouth config for the agent kit (Provider `deepseek`, `zai`, `mistral`; `package.json` + `package-lock.json` pinnen die Plugin-Dependencies exakt — `@opencode-ai/plugin` = Upstream-OpenCode-Basis der Mammouth-CLI `1.18.31` zu `1.18.31.2`, `@opentui/*` `0.4.5` kompatibel zur CLI, `solid-js` `1.9.12` — und werden im Image per `npm ci` vorinstalliert, kein Cold-Bootstrap, Issue #306)
- `mistral-vibe-agent/mistral-vibe-agent.yaml` — v3 workload descriptor (kind: workload, name `mistral-vibe`, args/VIBE_VERSION, credentials, network-policy, agent-context, lifecycle)
- `mistral-vibe-agent/mistral-vibe-agent.dockerfile` — Vibe-Image (shell-docker-image + Kit-Tooling + `uv tool install mistral-vibe==<pin>`, `ENTRYPOINT [vibe, --agent, auto-approve]`)
- `pi-agent/pi-agent.yaml` — v3 workload descriptor (Kit-Spec v3, `kind: workload`, `args.version`/`buildArg: PI_VERSION`, `provides`, `capabilities`: network-policy, credential, agent-context, lifecycle)
- `pi-agent/pi-agent.dockerfile` — Pi image (shell-docker-image base + Kit-Tooling + `@earendil-works/pi-coding-agent`, `ENTRYPOINT [pi]`; kein OpenCode im Image)
- `pi-agent/files/home/.pi/agent/` — `settings.json` (deepseek/deepseek-flash), `mcp.json` (MCP-Gateway), `extensions/mcp-guard.ts` + `lib/mcp-guard-policy.ts` (Read-only-Guard, generierte Allow-Liste)
- `pi-agent/files/home/.local/bin/pi-startup-{ca,maven}.sh` — Lifecycle-Startup (Proxy-CA in JDK-cacerts, `~/.m2/settings.xml` inkl. Host-Cache)
- Immer geladene Agent-Profile mit den **Harten Regeln** (Diff-Review, Feature-Branch, kein Auto-Commit; Issue #276): `opencode-v3-agent/files/home/.config/opencode/AGENTS.md`, `opencode2-v3-agent/files/home/.config/opencode/AGENTS.md`, `claude-v3-agent/files/home/.claude/CLAUDE.md`, `mammouth-agent/files/home/.config/mammouth/AGENTS.md`, `mistral-vibe-agent/files/home/.vibe/AGENTS.md`, `pi-agent/files/home/.pi/agent/AGENTS.md` — die Details bleiben im gestagten `context.md` (`agent-context@1`-Pointer, `/usr/share/sandbox/kit/<kit>/context.md`)
- `pi-agent/context.md` — Sandbox-Detailkontext (via `agent-context@1` als Pointer im immer geladenen `~/.pi/agent/AGENTS.md`)
- `mistral-vibe-agent/mistral-vibe-agent.dockerfile` — pinned Vibe image (shell-docker-image + Kit-Tooling + `uv tool install mistral-vibe==<pin>`, `ENV VIBE_ACTIVE_MODEL=glm-flash`); Build/Publish via `.github/workflows/build-and-publish-mistral-vibe-image.yml`
- `mistral-vibe-agent/files/home/.vibe/config.toml` — MCP-Gateway-Verdrahtung (`[[mcp_servers]]` → `mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`) + Default-Modell GLM-5.3-Flash (Z.AI-Provider `zai`) + GLM-5.3 direkt via Z.AI (`glm-5.3`) + GLM-4.7-Flash gratis (`glm-4.7-flash`) + Mistral-hosted GLM (`glm` → `zai-glm-5-3`)
- `mistral-vibe-agent/files/home/.vibe/hooks.toml` + `files/home/.config/sandbox-kit/vibe-mcp-guard.py` — pre_tool-Read-only-Guard für die IntelliJ-MCP-Tools (auto-approve umgeht das Permission-System)
- `docs/prerequisites.md` — kompakte Übersicht aller Voraussetzungen (Host + Sandbox + Secrets + Netzwerk)

## Dual agent support

Das Kit funktioniert mit **OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe und Pi** (alles v3-Workloads) – der Agent wird vom jeweiligen Kit-Image beim `sbx run` bestimmt. Die **Versionen sind gepinnt**: alle sechs basieren auf der Docker-verwalteten `docker.io/sbx/shell-docker-image:20261216-6ebceacf01903b57db212148dc476e460d6dccf0@sha256:acdaac118191ea782e4a8e566935c66eb782349eee80853c1b40f0a86c1314ac` (datierter Tag + Digest gepinnt; Renovate, Issue #254) und pinnen ihre jeweilige CLI (`OPENCODE_VERSION` npm `opencode-ai` 1.x; `OPENCODE2_VERSION` npm `@opencode/cli` 2.x; `CLAUDE_VERSION` npm `@anthropic-ai/claude-code`; `MAMMOUTH_VERSION`; `VIBE_VERSION`; `PI_VERSION`) — zentrale Source of Truth: der jeweilige Kit-Dockerfile-`ARG` (Renovate-managed, Issue #184); alle Kits als v3-Workload via Descriptor/Dockerfile. `local-test-kits.py --validate-only` **warnt** (gelb), sobald eine neuere OpenCode-1.x-/OpenCode-2.x-/Template-/CLI-Version existiert. Die Images müssen vor dem Start publiziert sein: CI via `.github/workflows/build-and-publish-{opencode-v3,opencode2,claude-v3,mammouth,mistral-vibe,pi}-image.yml` (`workflow_dispatch`/Push auf `master`), lokal via Run-Config `build-and-publish-<name>-image` (setzen zusätzlich den beweglichen Tag `:local`).

```powershell
sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check

sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
```

Alle sechs erhalten dieselben Tools (JDK, Maven, Docker CLI, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, Skills, ctx7) und die
Host-MCP-Server (IntelliJ / Kubernetes / Docker / Browser) via **sbx MCP Gateway**
(Voraussetzung: einmalig `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, `sbx mcp add k8s …`,
`sbx mcp add docker …` und `sbx mcp add browser …`, Sandbox mit `--static-mcp idea,k8s,docker,browser` erzeugen oder `sbx mcp load <name> --sandbox`).
Die jeweilige Config wird automatisch gelesen:
- OpenCode v3 (Workload `opencode-v3-agent/`): `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — Modell `deepseek/deepseek-flash` (DeepSeek V4.1 Flash)
- OpenCode 2 (Workload `opencode2-v3-agent/`): `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — Modell `deepseek/deepseek-flash`
- Claude Code v3 (Workload `claude-v3-agent/`): `~/.claude/settings.json` + `~/.claude/CLAUDE.md` (via `agent-context`) + `~/.claude.json` (MCP-Gateway) — dieselben Kit-Felder; der Entrypoint `claude-entrypoint` merged Settings + Gateway vor dem CLI-Start, die Hooks/statusLine kommen aus `/etc/claude-code/managed-settings.json`.
- Mammouth Code: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md` (nur Agent-Kit)
- Mistral Vibe: `~/.vibe/config.toml` (MCP-Gateway) + `~/.vibe/hooks.toml` (Read-only-Guard) + `~/.vibe/AGENTS.md` (nur Agent-Kit)
- Pi: `~/.pi/agent/settings.json` (Default-Modell) + `~/.pi/agent/mcp.json` (MCP-Gateway) + `~/.pi/agent/extensions/mcp-guard.ts` (Read-only-Guard) + `~/.pi/agent/AGENTS.md` (nur Agent-Kit)

> **Mammouth Code**: Das Image `docker.io/domboeckli/sbx-mammouth` backt die Mammouth-CLI beim Image-Build —
> **gepinnt auf v1.18.31.2** (`ARG MAMMOUTH_VERSION` im `mammouth-agent/mammouth-agent.dockerfile`, Renovate
> `mammouth-ai/code`; `--validate-only` warnt bei neuerem Release) + Symlink `/usr/local/bin/mammouth` für den Entrypoint. API-Key als `MAMMOUTH_API_KEY` (Provider `mammouth-ai`, Base-URL `https://api.mammouth.ai/v1`), konfiguriert via `credentials[].apiKey` (`name`/`proxyManaged`/`inject`) im Kit.

> **Mistral Vibe**: Installiert das Agent-Kit als eigenes gepinntes Image (`mistral-vibe-agent/mistral-vibe-agent.dockerfile`: shell-docker-image + Kit-Tooling + `uv tool install mistral-vibe==<pin>`, Renovate `mistral-vibe` PyPI). API-Key via Built-in-Service `mistral` (`MISTRAL_API_KEY`, `api.mistral.ai`, Sentinel `proxy-managed`). Launch via Dockerfile-`ENTRYPOINT [vibe, --agent, auto-approve]`. Image muss vor dem ersten Start publiziert sein (`build-and-publish-mistral-vibe-image.yml`, workflow_dispatch).

## Tools installed by the kit

> Die Tooling-Installation ist in allen Kit-Specs dedupliziert: `setup.install` nutzt für die
> **schweren Tools** `bash /home/agent/.local/bin/install-tooling.sh <tool>` — **einen Command pro Tool**
> (`node|shfmt|uv|jdk|maven|docker|compose|kubectl|helm|kafka`, Default `all`), damit die `sbx run`-Konsole
> jedes Tool als eigene Zeile (Spinner → ✓) zeigt. npm/apt-Pakete sind als Inline-Commands direkt in
> den Specs (`npm_config_bin_links=true npm install -g ctx7` usw., `apt-get update && …`). Die Skripte
> liegen als identische Kopien in den `files/home/.local/bin/`-Bundles der Kits (kein separates
> Kanonik-Verzeichnis). **Versionsänderungen**
> (Node.js, JDK, Maven, Docker, Compose, Helm, Kafka, shfmt, uv) in einer Kit-Kopie machen, dann die anderen identisch halten
> (`opencode-v3-agent/files/home/.local/bin/`, `mammouth-agent/files/home/.local/bin/`, `mistral-vibe-agent/files/home/.local/bin/`) → der Validate-only-Lauf
> (`local-test-kits-validate-only`) schlägt bei Drift fehl.

| Tool | Source |
|------|--------|
| Node.js | nodejs.org (`/opt/node` → Symlinks in `/usr/local/bin`; npm-CLIs wie renovate ≥43) |
| Liberica JDK | GitHub Releases (bell-sw) — alle Kits; alle JDK-Binaries (`java`, `javac`, `jar`, `javadoc`, `jshell`, `keytool`, …) via Symlink in `/usr/local/bin` |
| Apache Maven | dlcdn.apache.org (Fallback archive.apache.org) |
| uv (inkl. `uvx`) | GitHub Releases (astral-sh/uv) — Kit-Install, ersetzt das Base-uv (Issue #284) |
| Docker CLI | aus dem Base-Image (`docker.io/sbx/shell-docker-image:latest`, alle Kits; Issue #254) |
| Docker Compose (Plugin, Renovate) | `install-tooling.sh` (`/usr/local/lib/docker/cli-plugins/docker-compose`) |
| kubectl | dl.k8s.io |
| Helm | get.helm.sh |
| Apache Kafka CLI (Scala 2.13) | dlcdn.apache.org (Fallback archive.apache.org) (`/opt/kafka` + `kafka-*.sh`-Wrapper in `/usr/local/bin`) |
| ctx7 | npm |
| skills | npm (vercel-labs) |
| prettier | npm |
| renovate | npm |
| Bruno CLI (`bru`) | npm (`@usebruno/cli`, gepinnt; Renovate-Custom-Manager) |
| MCP Inspector CLI (`mcp-inspector`) | npm (`@modelcontextprotocol/inspector`, gepinnt; Renovate-Custom-Manager) |
| MCP-Verbindungs-CLI (`mcpdo`, gleiches npm-Paket; Subcommands `connect`/`tools/list`/`tools/call`) | npm (`@modelcontextprotocol/inspector`, gepinnt; Renovate-Custom-Manager) |

> Versionen sind hier bewusst nicht dupliziert — SSOT: `*_VER` in `*/files/home/.local/bin/install-tooling.sh` bzw. Dockerfile-`ARG` (Renovate-gepflegt).

> **Alle sechs v3-Kits (Issue #254):** Alle basieren auf `docker.io/sbx/shell-docker-image:latest` —
> Docker CLI, Compose, Buildx, Python und Go kommen aus dem Base-Image und werden **nicht** neu
> installiert. Die Kit-Tooling-Schleife installiert `node shfmt uv jdk maven kubectl helm kafka` (Node via nodejs.org;
> der Installer überspringt den Download, wenn das Base-Image schon Node >= 24 mitbringt; JDK = Liberica
> wie in allen Kits; uv gepinnt >= 0.13.8 inkl. `uvx`, Issue #284 — das Base-uv 0.13.4 kennt CPython 3.12.16 noch nicht).

> **`npm_config_bin_links`:** Die npm-Install-Kommandos laufen mit explizitem Prefix
> `npm_config_bin_links=true` (`install-tooling.sh`), damit die globalen CLIs als Symlinks nach
> `/usr/local/share/npm-global/bin` landen. Zur Laufzeit setzt das Kit dagegen
> `ENV npm_config_bin_links=false` (Dockerfile aller v3-Images), damit npm-Aufrufe des Agents keine
> bin-link-Seiteneffekte erzeugen. **Die Variable ist damit bereits global gesetzt — kein
> `export npm_config_bin_links=...` vor npm- oder Build-Kommandos nötig (redundant).**
> Siehe dazu auch `README.md` → "npm bin-links: Install vs. Laufzeit".

> **Helm 4:** `helm` und `helm4` zeigen beide auf Helm 4 (`/usr/local/bin/helm`; `helm4` ist ein Symlink darauf). Renovate trackt die Version über `HELM_VER`.

> **Apache Kafka CLI:** Die Kafka-Distribution liegt unter `/opt/kafka`; `install-tooling.sh` legt für jedes
> `bin/*.sh` einen Wrapper in `/usr/local/bin` an, der das Skript per absolutem Pfad ausführt (die Skripte
> lösen ihr `base_dir` über `$(dirname $0)/..` auf — ein Symlink würde das brechen). `dlcdn.apache.org` +
> `archive.apache.org` (Fallback für ältere, von dlcdn entfernte Releases) sind in der Network-Allowlist.
> Der Tarball wird erst von dlcdn, bei Fehler von `archive.apache.org` geladen (`run_kafka`). Renovate trackt
> `KAFKA_VER` NICHT gegen `org.apache.kafka:kafka_2.13` (Maven), sondern gegen die Binary-Distro auf dlcdn
> (custom Datasource `custom.apache-kafka`, `format: html`) — Maven-Artifacts werden publiziert, bevor der
> Tarball auf den Apache-Mirrors liegt; ein Maven-Bump auf eine noch nicht veröffentlichte Distro bricht den
> Image-Build (`kafka-topics.sh` fehlt → fail-closed Verify, exit 127). Zusätzlich prüft
> `local-test-kits.py --validate-only` die Tarball-Verfügbarkeit (dlcdn ODER archive).

## Mammouth Authentication

Für Mammouth Code wird der API-Key als Secret registriert und via Proxy als `MAMMOUTH_API_KEY` injiziert –
der Key liegt nie im Sandbox-Filesystem. Es gibt keinen eingebauten Provider wie bei `anthropic`/`github`,
daher den Kit-deklarierten Service `mammouth` nutzen:

```powershell
# Kit-deklarierter Service (wie sbx secret set anthropic)
sbx secret set mammouth
```

Der Key stammt aus https://mammouth.ai/app/account/settings/api.

> **Wichtig:** `MAMMOUTH_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt (wie
> `ANTHROPIC_API_KEY` bei Claude). Das Agent-Kit setzt sie via `credentials[].apiKey.name` + `proxyManaged: true`
> (kit-spec v2). Der Proxy ersetzt den Platzhalter transparent bei Requests an `api.mammouth.ai`. `env | grep -i MAMMOUTH` in der
> Sandbox zeigt `MAMMOUTH_API_KEY=proxy-managed` (nie den echten Key).

Verifikation:

```powershell
sbx secret ls                                                    # Secret ist registriert
sbx exec mammouth-sandbox bash -c 'curl -s https://api.mammouth.ai/v1/models -H "Authorization: Bearer $MAMMOUTH_API_KEY" | head'
```

## Mistral Authentication

Für Mistral Vibe wird der API-Key als Secret registriert und via Proxy als `MISTRAL_API_KEY` injiziert –
der Key liegt nie im Sandbox-Filesystem. `mistral` ist ein **Built-in-Service** von `sbx` (mappt auf
`MISTRAL_API_KEY` + `api.mistral.ai`); das Kit deklariert `credentials[].service: mistral`:

```powershell
# Built-in-Service (wie sbx secret set anthropic)
sbx secret set mistral
```

Der Key stammt aus https://console.mistral.ai/.

> **Wichtig:** `MISTRAL_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt (wie
> `ANTHROPIC_API_KEY` bei Claude). Der Proxy ersetzt den Platzhalter transparent bei Requests an
> `api.mistral.ai`. `env | grep -i MISTRAL` in der Sandbox zeigt `MISTRAL_API_KEY=proxy-managed`
> (nie den echten Key).

Verifikation:

```powershell
sbx secret ls                                                    # Secret ist registriert
sbx exec mistral-vibe-sandbox bash -c 'curl -s https://api.mistral.ai/v1/models -H "Authorization: Bearer $MISTRAL_API_KEY" | head'
```

> **Credential-Binding:** Kit-deklarierte Services (Third-Party-v2-Kits) brauchen ein Binding — für `mistral`
> in `~/.config/sbx/credentials.yaml`: `mistral: apiKey.domains: [api.mistral.ai]` (oder interaktiv beim ersten
> Start bestätigen). Ohne Binding wird nur der Sentinel gesetzt, der echte Key aber nicht injiziert
> (`sbx create`: „no binding authorizes this service"); `local-test-kits.py` schlägt dann fehl.

> **Start-Modell GLM-5.3-Flash (Z.AI):** `mistral-vibe-agent/mistral-vibe-agent.dockerfile` setzt zusätzlich
> `environment.variables.VIBE_ACTIVE_MODEL: "glm-flash"` (Env-Layer überschreibt `active_model`; `/model` wechselt
> weiterhin für die aktuelle Session). `mistral-vibe-agent/files/home/.vibe/config.toml` setzt
> `active_model = "glm-flash"` und deklariert Z.AI als OpenAI-kompatiblen Provider (`[[providers]]` `zai`,
> `ZAI_API_KEY`, `api.z.ai`) + `[[models]]` `glm-flash` → `glm-5.3-flash` sowie das Flagship `glm-5.3`
> (Alias `glm-5.3`, gleicher Provider/Key) und das kostenlose `glm-4.7-flash` (Alias `glm-4.7-flash`). Alle gibt es
> **nicht über Mistral** → eigener Service `zai`
> (`sbx secret set zai`, Key https://z.ai/manage-apikey/apikey-list, Binding
> `zai: apiKey.domains: [api.z.ai]`). Alternative: Mistral-hosted `zai-glm-5-3` (Alias `glm`, Provider `mistral`).
>
> **Plan vs. Guthaben (wichtig):** Der Mistral-**Plan** steuert Rate-Limits + Modellzugriff, nicht das Guthaben.
> **Free mode** (Default, inkl. $10/mo API-Credits) → `429` (Rate-Limit) und `403 tier_not_allowed` für
> Third-Party-Modelle (GLM); höhere Limits + Mistral-GLM nur mit **bezahltem Plan** (Pro/Team). Z.AI direkt:
> `429` = Z.AI-Guthaben nicht aktiv/leer (https://z.ai/manage-apikey/billing).

## Netzwerk-Policy (Deny-by-Default)

- **Quelle**: `network-policy@1` im jeweiligen v3-Descriptor (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi). Nur gelistete
  Domains sind erreichbar, alles andere → HTTP 403.
- **Enforcement**: Nicht das Kit, sondern die Sandbox selbst erzwingt die Liste — über den **Sandbox-Proxy**
  (`mcp-gateway`, `mcp-gateway.docker.internal`). Er ist der einzige Netzwerk-Ausgang; `sbx` trägt ihn für seine **unterstützten Agenten**
  (OpenCode/Claude) automatisch als `mcp-gateway`-MCP-Server in die Agent-Config ein (daher „mcp-gateway Connected“
  in OpenCode — kein Fehler). Die Agent-Kits **Mammouth/Vibe** verdrahten ihn selbst (Issue #139). Derselbe Proxy macht die
  **Credential-Injection** (`proxy-managed`-Platzhalter → echter Key, siehe Auth-Abschnitte oben).
- **Allowlist steht im Descriptor** (`network-policy@1` → `permissions.network.allow` in `*-agent/*.yaml`); die `files/home/**/network-policy.md` (auch Pi) sind **generiert** aus dem jeweiligen Descriptor (`python tools/gen-network-policy-md.py`) — das gibt dem Agenten die Kenntnis, damit er keine geblockten Calls macht. **Nicht hand-editieren**; `--check` in `--validate-only`/CI erzwingt Sync. Zusätzliche Domains im Descriptor ergänzen und den Generator laufen lassen.

## Docker Sandbox / sbx Dokumentation

Offizielle Docker-Doku für Sandbox-Kits, Templates und Custom Agents:

- **`~/sbx-cli.md`** — **Offline-Referenz der sbx CLI** (alle `--help`-Outputs, generiert aus der
  Release-Binary; identische Kopien in allen Kit-Bundles, Version siehe Datei-Header)
- [Templates](https://docs.docker.com/ai/sandboxes/customize/templates/) — Custom Template-Images bauen (Base-Images, Dockerfile, `sbx template save`/`load`)
- [Kits](https://docs.docker.com/ai/sandboxes/customize/kits/) — Kit-Übersicht (`kind: mixin` vs. `kind: sandbox`)
- [Kit Reference](https://docs.docker.com/ai/sandboxes/customize/kit-reference/) — spec.yaml-Felder (`sandbox`, `network`, `credentials`, `commands`, `agentContext`)
- [Kit Examples](https://docs.docker.com/ai/sandboxes/customize/kit-examples/) — Beispiel-Kits
- [Build an Agent](https://docs.docker.com/ai/sandboxes/customize/build-an-agent/) — eigenes Agent-Kit bauen (Amp-Tutorial)

## Caveats

- **Docker Socket**: Jede Sandbox hat einen **isolierten Docker Daemon** im eigenen MicroVM (`docker info` zeigt den Sandbox-Namen als Servername) – kein Host-Socket-Mount nötig. Host-Docker-Zugriff (Container des Hosts sehen/steuern) läuft über einen **lokalen Docker-MCP-Server** (PyPI-Wheel `mcp-server-docker-dboeckli` via `uvx`, host-seitig via `sbx mcp add docker …` registriert; siehe `docs/mcp/docker-mcp-server.md`, Issue #165) — **kein offener `2375`-Port** mehr; die Permission-Whitelist gatet die Tools (read-only `allow`, Write `ask`).
- **Pre-installed opencode**: Das Base-Image enthält eine eigene OpenCode CLI. `npm install -g` überschreibt sie, aber bei Abweichungen ist die Base-Image-Version die Ursache.
- **Skills in `~/.agents/skills/`**: Werden via `skills add -g` mit `user: "1000"` installiert (dboeckli-Bundle + Matt-Pocock, siehe „Skills"), damit sie beim `agent`-User landen.
- **Mammouth Code**: Wird vom Agent-Kit (`mammouth-agent/`) automatisch installiert und ausschließlich über das Agent-Kit betrieben (`sbx run --skills=off ./mammouth-agent/`).
- **Claude Code v3**: `claude-v3-agent/` ist ein v3-Workload (Issue #242). v3 braucht sbx >= v0.45, ist nicht mit v1/v2 kombinierbar; Start per Image-Ref (`sbx run <IMAGE_PREFIX>/sbx-claude:<tag>`) oder Verzeichnis. Image-Bootstrap: `build-and-publish-claude-v3-image.yml`.
- **OpenCode 2**: `opencode2-v3-agent/` ist ein eigener v3-Workload (Issue #266, `@opencode/cli` 2.x) parallel zum 1.x-Kit. V2 bricht die V1-Plugin-API (`@opencode/plugin`, `Plugin.define`, `ctx.*`-Hooks), nutzt native Config-Keys (`providers`/`permissions`/`mcp.servers`) und `cli.json` statt `tui.json`; Start per Image-Ref (`sbx run <IMAGE_PREFIX>/sbx-opencode2:<tag>`) oder Verzeichnis. Image-Bootstrap: `build-and-publish-opencode2-image.yml`.
- **OpenCode v3**: `opencode-v3-agent/` ist ein v3-Workload (Issue #242). v3 braucht sbx >= v0.45, ist nicht mit v1/v2 kombinierbar; Start per Image-Ref (`sbx run <IMAGE_PREFIX>/sbx-opencode:<tag>`) oder Verzeichnis. Image-Bootstrap: `build-and-publish-opencode-v3-image.yml`.
- **Pi**: Wird über das Agent-Kit (`pi-agent/`) als v3-Workload betrieben (`sbx run --skills=off ./pi-agent/`); v3 braucht sbx >= v0.45, ist nicht mit v1/v2-Kits kombinierbar, und `--template`/`--kit-arg imageTag` entfallen. Image-Bootstrap: `build-and-publish-pi-image.yml` (workflow_dispatch).
- **Mistral Vibe**: Wird über das Agent-Kit (`mistral-vibe-agent/`) als v3-Workload betrieben (`sbx run --skills=off ./mistral-vibe-agent/`); v3 braucht sbx >= v0.45, ist nicht mit v1/v2-Kits kombinierbar, `--template`/`--kit-arg imageTag` entfallen. Version steckt im Image (`ARG VIBE_VERSION`). Image-Bootstrap: `build-and-publish-mistral-vibe-image.yml` (workflow_dispatch).
- **Kit-spec v3**: Alle Kits sind v3-Workloads (`schemaVersion: "3"`, `kind: workload`, Descriptor + Dockerfile). Validieren via `sbx kit validate ./<kit>/` (ohne `--offline`, Kit-Builder-Sandbox `sbx-kit-builder`) bzw. buildx/e2e und `sbx kit inspect ... --json | jq '.warnings'` (erwartet `[]`). v3-Kits sind nicht mit v1/v2-Kits kombinierbar (`--template`/`--kit` entfallen).
