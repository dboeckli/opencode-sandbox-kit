# Images and Versions

## Image versioning (agent images)

**Kanonischer Base-Image-Pin (Renovate-managed; SSOT fuer Build ist der Dockerfile-`FROM`):** `docker.io/sbx/shell-docker-image:20261216-6ebceacf01903b57db212148dc476e460d6dccf0@sha256:acdaac118191ea782e4a8e566935c66eb782349eee80853c1b40f0a86c1314ac` (datierter Tag + Digest).

Betrifft `sbx-opencode`, `sbx-opencode2`, `sbx-claude`, `sbx-mammouth`, `sbx-mistral-vibe` und `sbx-pi-agent`.
Basis-Version `<basever>`:
- **opencode-v3**: `OPENCODE_VERSION` (OpenCode-CLI, npm `opencode-ai`, bewusst 1.x) = `ARG OPENCODE_VERSION`; Basis `docker.io/sbx/shell-docker-image` (datierter Tag + Digest gepinnt; Renovate, Issue #254)
- **opencode2-v3**: `OPENCODE2_VERSION` (OpenCode-2-CLI, npm `@opencode/cli`, bewusst 2.x; Plugin-API `@opencode/plugin`, native `providers`/`permissions`/`mcp.servers`, TUI `cli.json`) = `ARG OPENCODE2_VERSION`; Basis `docker.io/sbx/shell-docker-image` (datierter Tag + Digest gepinnt; Renovate, Issue #254/#266)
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


## Image tags and tooling image tags


Alle Kits nutzen die von Docker verwaltete `docker.io/sbx/shell-docker-image (gepinnt, siehe oben)`-Basis und pinnen ihre jeweilige
CLI — **`OPENCODE_VERSION`** (npm `opencode-ai`, bewusst 1.x), **`OPENCODE2_VERSION`** (npm `@opencode/cli`, bewusst 2.x), **`CLAUDE_VERSION`** (npm `@anthropic-ai/claude-code`),
`MAMMOUTH_VERSION`, `VIBE_VERSION`, `PI_VERSION` — Renovate-managed:

- **OpenCode v3**: `docker.io/domboeckli/sbx-opencode:<tag>` — v3-Workload-Image (Basis `docker.io/sbx/shell-docker-image (gepinnt, siehe oben)` + Tooling + Config), `<tag>` = OpenCode-CLI-Version (`OPENCODE_VERSION`)
- **OpenCode 2**: `docker.io/domboeckli/sbx-opencode2:<tag>` — v3-Workload-Image (Basis + Tooling + V2-Config/Plugins), `<tag>` = OpenCode-2-CLI-Version (`OPENCODE2_VERSION`)
- **Claude Code v3**: `docker.io/domboeckli/sbx-claude:<tag>` — v3-Workload-Image (Basis + Tooling + Config), Tag = Claude-CLI-Version (`CLAUDE_VERSION`)
- **Mammouth**: `docker.io/domboeckli/sbx-mammouth:<tag>` — v3-Workload, baut auf `docker.io/sbx/shell-docker-image (gepinnt, siehe oben)` auf (Tooling **+ Mammouth-CLI** vorgebacken)
- **Mistral Vibe**: `docker.io/domboeckli/sbx-mistral-vibe:<tag>` — eigenes Image, baut auf `docker.io/sbx/shell-docker-image (gepinnt, siehe oben)` auf (`<tag>` = Vibe-Version)
- **Pi**: `docker.io/domboeckli/sbx-pi-agent:<tag>` — v3-Workload (Descriptor + Dockerfile), baut auf `docker.io/sbx/shell-docker-image (gepinnt, siehe oben)` auf (schmale Shell-Basis; `<tag>` = Pi-Version)

Die CLI-Pins (`OPENCODE_VERSION`/`OPENCODE2_VERSION`/`CLAUDE_VERSION`) haben ihre **einzige Quelle im jeweiligen Kit-Dockerfile** (`ARG`, Renovate-managed; Issue #184): CI und Tests lesen die Version von dort, Duplikate in den Workflows oder in `local-test-kits.py` gibt es nicht mehr. Die
Basis aller Custom-Workload-Kits (OpenCode v3, OpenCode 2, Claude v3, Mammouth, Mistral Vibe, Pi) ist bewusst die von Docker
empfohlene, nightly neu gebaute `docker.io/sbx/shell-docker-image (gepinnt, siehe oben)` (datierter Tag + Digest gepinnt — Renovate aktualisiert beides, wenn das Nightly weiterzieht; der datierte Tag zeigt das Build-Datum im PR).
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
