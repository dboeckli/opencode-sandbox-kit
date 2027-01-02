# Testing

## IntelliJ run configurations and local verification


> **Important:** In the sandbox runtime, `sbx` is **not** available (not installed in the sandbox image — regardless
> of WSL). Validation and sandbox tests therefore run on the Windows host via PowerShell (native Docker Desktop) —
> the agent reaches them through the IntelliJ MCP (`mcp-gateway_execute_run_configuration` or
> `mcp__mcp-gateway__execute_run_configuration`) using the run configs in `.run/`.
> `idea_execute_run_configuration` (legacy name of the direct config) is no longer relevant.
> Calling the config **without** `waitForExit=false` times out after 15 min, even though the test
> (~8 min) may still be running — then check the process status via `mcp-gateway_execute_terminal_command` + `Get-Process python`.

IntelliJ run configs (`.run/*.run.xml`; the `local-test-kits-*` ones invoke `local-test/local-test-kits.py`, the `build-and-publish-*-image` configs invoke the respective publish scripts):

| Config | PARAMETERS | Purpose |
|--------|-----------|-------|
| `local-test-kits-full` | *(empty)* | All 6 scenarios (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi): validate + secrets + sandbox |
| `local-test-kits-validate-only` | `--validate-only` | `sbx kit validate` only (all kits; v3 via kit builder), no sandbox |
| `local-test-kits-opencode-v3` | `opencode-v3` | OpenCode v3 workload only (sandbox) |
| `local-test-kits-opencode2` | `opencode2` | OpenCode 2 workload only (sandbox) |
| `local-test-kits-claude-v3` | `claude-v3` | Claude v3 workload only (sandbox) |
| `local-test-kits-mammouth` | `mammouth` | Mammouth scenario only (sandbox) |
| `local-test-kits-mistral-vibe` | `mistral-vibe` | Mistral Vibe scenario only (sandbox) |
| `local-test-kits-pi` | `pi` | Pi scenario only (v3 workload, sandbox) |
| `intellij-mcp-repair` | — | Re-detects the current IntelliJ MCP port on the host and recreates the `sbx mcp` gateway registration (`rm` + `add`) with verification (`local-test/intellij-mcp-repair.py`) |
| `build-and-publish-pi-image` | — | Builds/pushes the Pi v3 image locally (`local-test/build-and-publish-pi-image.py`, `buildx -f pi-agent/pi-agent.yaml`; tag `<pi-version>-<branch-slug>.<timestamp>` + `local`, log `target/build-and-publish-pi-image.log`); the `local-test-kits-pi` scenario then tests `:local` or builds the directory |
| `build-and-publish-mistral-vibe-image` | — | Builds/pushes the Vibe image locally (`local-test/build-and-publish-mistral-vibe-image.py`, tag `<pin>-<branch-slug>.<timestamp>` + `local`); additionally writes the console output (incl. docker/buildx) to `target/build-and-publish-mistral-vibe-image.log` (gitignored); `--build-only` builds without pushing. The local `local-test-kits-mistral-vibe` scenario then tests the `:local` tag |
| `build-and-publish-mammouth-image` | — | Builds/pushes the Mammouth image locally (`local-test/build-and-publish-mammouth-image.py`, tag `<mammouth-version>-<branch-slug>.<timestamp>` + `local`, log `target/build-and-publish-mammouth-image.log`); the `local-test-kits-mammouth` scenario then uses `MAMMOUTH_IMAGE_TAG=local` (v3) |
| `build-and-publish-opencode-v3-image` | — | Builds/pushes the OpenCode v3 workload image locally (`local-test/build-and-publish-opencode-v3-image.py`, tag `<basever>-<branch-slug>.<timestamp>` + `local`, log `target/build-and-publish-opencode-v3-image.log`); the `local-test-kits-opencode-v3` scenario uses `OPENCODE_V3_IMAGE_TAG=local` or builds the directory |
| `build-and-publish-opencode2-image` | — | Builds/pushes the OpenCode 2 workload image locally (`local-test/build-and-publish-opencode2-image.py`, tag `<basever>-<branch-slug>.<timestamp>` + `local`, log `target/build-and-publish-opencode2-image.log`); the `local-test-kits-opencode2` scenario uses `OPENCODE2_IMAGE_TAG=local` or builds the directory |
| `build-and-publish-claude-v3-image` | — | Builds/pushes the Claude v3 workload image locally (`local-test/build-and-publish-claude-v3-image.py`, tag `<basever>-<branch-slug>.<timestamp>` + `local`, log `target/build-and-publish-claude-v3-image.log`); the `local-test-kits-claude-v3` scenario uses `CLAUDE_V3_IMAGE_TAG=local` or builds the directory |

> **Commit `.run/*.run.xml` in IntelliJ format:** IntelliJ rewrites every `PythonConfigurationType` config on
> open/run — it removes `DEBUG_JUST_MY_CODE`, adds
> `<EXTENSION ID="PythonCoverageRunConfigurationExtension" runner="coverage.py" />` plus `RUN_AS_SCRIPT`, and omits
> the trailing newline at the end of the file. All 15 configs are therefore stored in exactly this form in the repo; otherwise the
> branch shows a diff after every IDE run (on `master` this is a false alarm). Derive new configs from an existing file
> and, if a rewrite does occur, commit it instead of discarding it.

All configs use the same SDK (`~\AppData\Local\Microsoft\WindowsApps\python3.exe`), WORKING_DIRECTORY
`$PROJECT_DIR$` (repo root = sandbox workspace), `PYTHONUNBUFFERED=1`. Creating a new config in `.run/` = just one XML file with a matching
`PARAMETERS`; IntelliJ recognizes it (the `get_run_configurations` list may briefly be stale — starting directly by name
still works). The `local-test-kits.py` runs additionally write their entire output to
`target/local-test-kits-<agent>.log` (tee, gitignored), analogous to the `build-and-publish-*.log` files.

The sandbox scenarios mount the **repo root** as the workspace (`--workspace <path>` or
`$WORKSPACE_DIR` overrides; no temp dir anymore — the default is deliberately not the invoking directory).
The test does not start the agent and writes nothing into the workspace.

Equivalent PowerShell commands:

```powershell
python local-test\local-test-kits.py --validate-only   # validation only (v3 via kit builder)
python local-test\local-test-kits.py opencode-v3       # OpenCode v3 workload only
python local-test\local-test-kits.py opencode2         # OpenCode 2 workload only
python local-test\local-test-kits.py claude-v3         # Claude v3 workload only
python local-test\local-test-kits.py mammouth          # Mammouth sandbox only
python local-test\local-test-kits.py mistral-vibe      # Mistral Vibe sandbox only
python local-test\local-test-kits.py pi                # Pi sandbox only
python local-test\local-test-kits.py                   # all scenarios
```


## Automated kit test


The 6 agent scenarios (OpenCode v3, OpenCode 2, Claude v3, Mammouth, Mistral Vibe, Pi) can be tested locally in an automated way —
`local-test-kits.py` (cross-platform, Windows + Linux/macOS) validates all kits, checks the
secrets, builds a sandbox per scenario, verifies tools/config/startup checks, and cleans up afterwards.

As the **workspace**, the scenarios mount the **repo root** (`--workspace <path>` or `$WORKSPACE_DIR`
overrides; the default is not the invoking directory). The test does not start the agent and writes
nothing into the workspace.

All 6 scenarios (without `--keep`: sandboxes are removed again):

```bash
python local-test/local-test-kits.py
```

Keep sandboxes after the test:

```bash
python local-test/local-test-kits.py --keep
```

CI mode (fake API keys, no real Mammouth/Mistral API call — only proxy env wiring; used by `.github/workflows/e2e.yml`):

```bash
python local-test/local-test-kits.py --ci
```

Kit validation only, no sandboxes:

```bash
python local-test/local-test-kits.py --validate-only
```

Local testing in **Windows PowerShell** (native Docker Desktop):

All 6 scenarios (without `--keep`: sandboxes are removed again):

```powershell
python .\local-test\local-test-kits.py
```

Keep sandboxes after the test:

```powershell
python .\local-test\local-test-kits.py --keep
```

Kit validation only, no sandboxes:

```powershell
python .\local-test\local-test-kits.py --validate-only
```

Prerequisites: Docker running (natively on Windows or in the Ubuntu WSL setup), `sbx` in PATH,
global secrets set (`github`, `github-maven`, `anthropic`, `mammouth`, `deepseek`, `mistral`, `zai`, `context7`, `openrouter`, `google`, `stackoverflow`, `sonarcloud`, `sonatype`).
The Mistral Vibe scenario uses locally the most recently **locally** built state (`<IMAGE_PREFIX>/sbx-mistral-vibe:local`, default Docker Hub, set by the run config `build-and-publish-mistral-vibe-image`) — so run `python local-test\build-and-publish-mistral-vibe-image.py` once beforehand. CI/e2e, by contrast, sets `VIBE_IMAGE_TAG`: on a push to `master` to the published release tag `<pin>`; on branches/schedule/workflow_dispatch it is empty, so the scenario builds the local kit directory (the freshly built branch image is checked against the pin in the build job).


## GitHub Actions (CI)


The tests additionally run automatically in GitHub Actions (`.github/workflows/`):

- **`validate.yml`** — on every push/PR + every 2 days (even days, 18:00 UTC): installs a **pinned `sbx` version**
  (`SBX_VERSION` from `.github/workflows/validate.yml`), logs in to Docker via `sbx login` (`DOCKER_USERNAME`/`DOCKER_PAT`,
  with secret service setup — sbx >= v0.47.0 requires a Docker session for `sbx kit validate`; skipped for fork PRs
  since there are no secrets), runs the offline kit probe (`sbx kit validate --offline ./<kit>/`; when sbx reports
  `no kit builder configured`, the v3 check is skipped with a note because full artifact validation runs via the kit
  builder in local `--validate-only` and the publish build) for `./opencode-v3-agent/`, `./opencode2-v3-agent/`,
  `./claude-v3-agent/`, `./mammouth-agent/`, `./mistral-vibe-agent/`, `./pi-agent/`, plus the offline drift/pin
  checks (`--checks-only`: gen-kit-context, permissions, network-policy, install-script sync, links), and checks that
  the install script copies (`files/home/.local/bin/`) are identical in all kits, and that the Vibe image tag in
  `args.version.default` in the descriptor matches `ARG VIBE_VERSION` in the Dockerfile.
- **`e2e.yml`** — on every push + manual `workflow_dispatch` + weekly on Monday (00:00 UTC): builds real sandboxes for
  all 6 scenarios (`local-test-kits.py opencode-v3|opencode2|claude-v3|mammouth|mistral-vibe|pi --ci --skip-v3-builder`) with KVM access;
  PRs do not trigger e2e.
- **`build-and-publish-*-image.yml`** (e.g. `build-and-publish-mistral-vibe-image.yml`) — builds/publishes the pinned image
  (multi-arch amd64+arm64 via native runners + `imagetools create`) under `<IMAGE_PREFIX>` (repo variable `IMAGE_PREFIX`,
  default `docker.io/domboeckli`). The Vibe, Mammouth, OpenCode v3/2, Claude and Pi workflows are called by `e2e.yml`
  as `publish-image` jobs before the matrix; additionally manually via `workflow_dispatch` (build-only possible via
  the `push` input). With `push: false` (branches, `schedule`), the build loads the image (`load`) and a verify step
  checks the baked-in version against the Dockerfile `ARG` (`docker run --entrypoint vibe <img> --version` for Vibe;
  similarly Mammouth). Tag pattern `<basever>-<branch-slug>.<YYYYMMDDHHMMSS>` + moving tag `<slug>`; master images
  `<basever>`/`latest`. In the image builds, `provenance`/`sbom` is **disabled** (no attestation manifests → less
  package bloat).

> The **pinned `sbx` version** (`SBX_VERSION`) is updated by Renovate
> (`customManager` for `docker/sbx-releases`, `github-releases` datasource).
>
> The offline reference `opencode-v3-agent/files/home/sbx-cli.md` (→ `~/sbx-cli.md` in the sandbox) is regenerated by
> `python local-test/regenerate-sbx-doc.py [<version>]` from the release binary
> (default: `SBX_VERSION` from `validate.yml`). `local-test-kits.py --validate-only` compares the
> documented version with the pinned `SBX_VERSION` and fails on mismatch
> (including a hint about the regeneration script).
>
> `--validate-only` validates all kits via the kit builder (`sbx kit validate ./<kit>/` without `--offline`, builder sandbox `sbx-kit-builder`, offline-probe fallback) and runs the drift/pin/generator/link checks. It additionally checks the **CLI pins**: `OPENCODE_VERSION` (npm `opencode-ai`, 1.x), `OPENCODE2_VERSION` (npm `@opencode/cli`, 2.x) and
> `CLAUDE_VERSION` (npm `@anthropic-ai/claude-code`) directly on the respective Dockerfile `ARG` (single source of truth, Issue #184; no constants/workflow variables anymore); the common base of the
> custom workload kits (`docker.io/sbx/shell-docker-image`) is checked against the expected Docker-managed base
> (constant `SHELL_BASE_IMAGE_EXPECTED` and the doc digests are pulled along via Renovate custom manager in the same
> grouped PR as the Dockerfiles), the **Mammouth CLI pin** (`ARG MAMMOUTH_VERSION` in the Dockerfile) against the latest GitHub release (`mammouth-ai/code`)
> and the **Mistral Vibe pin** (`ARG VIBE_VERSION` in the Dockerfile, image tag in the spec, common custom workload base)
> against the latest PyPI version (`mistral-vibe`) — all **warn** (yellow) as soon as a newer version
> exists (Renovate tracking, see above). The **Bruno CLI pin** (`@usebruno/cli@<v>` in all six tooling Dockerfiles) is checked for drift (fail) and compared against the latest npm version (warn).
> The same applies to the **MCP Inspector pin** (`@modelcontextprotocol/inspector@<v>`, Issue #231).
