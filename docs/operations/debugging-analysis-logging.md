# Debugging, Analyzing & Logging

How you can observe, analyze and debug the sandbox kit — from the log files in the
sandbox to the validation/drift checks and the IntelliJ MCP. All PowerShell commands run
on the **Windows host** (Docker Desktop), the `sbx exec` commands reach into a **running**
sandbox.

## Logging

### Log files in the sandbox

| Log | Content | Origin |
|-----|--------|-----------|
| `/var/log/sbx-kit-install.log` | tooling installation step by step (`install-tooling.sh`) | image build (Dockerfile) |
| `/var/log/sbx-kit-startup.log` | startup hooks of the dispatcher (`/etc/durable-startup.d/`) | every sandbox start |
| `/var/log/dockerd.log` | isolated Docker daemon of the sandbox | sandbox runtime |
| `/var/log/dpkg.log` | apt package installations | image build (apt) |
| `/var/log/bootstrap.log`, `/var/log/alternatives.log` | distro init / alternatives | image build |
| `~/.config/sandbox-kit/startup-checks.report` | current `[startup-checks]` report | every session start |

### Install log format (`/var/log/sbx-kit-install.log`)

The kit images call npm/apt as **inline commands** and the remaining tools **individually per tool**
(`install-tooling.sh node|shfmt|uv|jdk|maven|kubectl|helm|kafka`; Docker CLI/Compose/Buildx come from
the `shell-docker-image` base, uv is installed by the kit) — this way the
`sbx run` console shows each tool as its own line (spinner at start → ✓ at completion). Each run
logs `start`/`done` (tool, duration, cumulative total time, wall-clock timestamp):

```
[install-tooling] 2026-08-19T10:24:27+02:00 phase=shfmt start
[install-tooling] 2026-08-19T10:24:28+02:00 step=shfmt elapsed=1s total=1s
[install-tooling] 2026-08-19T10:24:28+02:00 phase=shfmt done total=1s
[install-tooling] 2026-08-19T10:24:28+02:00 phase=jdk start
[install-tooling] 2026-08-19T10:24:57+02:00 step=jdk elapsed=29s total=30s
[install-tooling] 2026-08-19T10:24:57+02:00 phase=jdk done total=30s
...
[install-tooling] 2026-08-19T10:26:01+02:00 phase=helm done total=99s
```

- `elapsed` = duration of the last step, `total` = time since tool start, timestamp = wall clock.
- The log lines go via `tee -a` both to `/var/log/sbx-kit-install.log` and to stdout.
- **Console (`sbx run`)**: `sbx` itself renders each install command as a spinner and swallows its
  stdout — per tool you therefore see start (spinner line) and completion (✓ with duration). The detail lines
  (`step=…`) land in the log file. Setup output is **not** retained by `sbx` — for fresh logs
  recreate the sandbox (`sbx rm <name>` + `sbx run …`).
- **Failure diagnosis (fail-open)**: since issue #57 `install-tooling.sh` runs fail-open — each tool is
  executed via `run_step` in a subshell. If a tool fails, the sandbox start does **not** abort:
  the tool output + a `warn` line with exit code are written to the install log
  (`=== <tool> FAILED (exit N) ===`, followed by the tool output), and the next step continues.
  The sandbox starts anyway — diagnose then via the running sandbox (`sbx exec … cat
  /var/log/sbx-kit-install.log`) and the startup checks (`[startup-checks] java/maven/…:FAIL` show
  which tool is missing).

### View logs from outside (`sbx exec`)

```powershell
sbx exec opencode-sandbox cat /var/log/sbx-kit-install.log
sbx exec opencode-sandbox cat /var/log/sbx-kit-startup.log
sbx exec opencode-sandbox bash -c 'cat /var/log/sbx-kit-install.log /var/log/sbx-kit-startup.log'
```

Live during a build:

```powershell
sbx exec opencode-sandbox -- tail -f /var/log/sbx-kit-install.log
```

### Extend / change the log format

The timestamp logic lives in `log_step()`, `log_phase_start()`, `log_phase_done()` and in the
fail-open wrapper `run_step()` of `opencode-v3-agent/files/home/.local/bin/install-tooling.sh`. The
phase commands run in the publish Dockerfiles of the kits.
**Keep all kit copies identical** (`opencode-v3-agent/`, `opencode2-v3-agent/`, `mammouth-agent/`, `mistral-vibe-agent/`, ...) — otherwise the
drift check fails:

```powershell
cp opencode-v3-agent\files\home\.local\bin\install-tooling.sh mammouth-agent\files\home\.local\bin\install-tooling.sh
cp opencode-v3-agent\files\home\.local\bin\install-tooling.sh mistral-vibe-agent\files\home\.local\bin\install-tooling.sh
cp opencode-v3-agent\files\home\.local\bin\install-tooling.sh claude-v3-agent\files\home\.local\bin\install-tooling.sh
cp opencode-v3-agent\files\home\.local\bin\install-tooling.sh pi-agent\files\home\.local\bin\install-tooling.sh
cp opencode-v3-agent\files\home\.local\bin\install-tooling.sh opencode2-v3-agent\files\home\.local\bin\install-tooling.sh
```

## Analyzing

### sbx CLI offline reference (`~/sbx-cli.md`)

All `--help` outputs of the pinned binary are available offline under `~/sbx-cli.md` (kit bundle
`opencode-v3-agent/files/home/sbx-cli.md`, identical in all kit copies) — Context7 now covers the sbx commands
(`/docker/docs`: manuals + generated CLI reference `data/sbx_cli/*.yaml`; `/docker/sbx-releases`:
only installation/releases), but indexes the docs `main` branch instead of our pin. The exact `--help` dumps
of the pinned version are only provided by this offline reference. Background docs (kits, policy, proxy):
`npx ctx7 docs /docker/docs <query>`.

**Update:** `python local-test/regenerate-sbx-doc.py [<version>]` (default: `SBX_VERSION` from
`.github/workflows/validate.yml`, pass the version explicitly if needed — the docs must mirror the Renovate-managed
pin, not the newest release). The validate-only run (`local-test-kits.py --validate-only`)
compares the documented version with the pinned `SBX_VERSION` and fails on mismatch
(points to the regen script).

### Validate kit (`sbx kit validate`)

Runs on the host (Docker Desktop) — `sbx` is **not** installed in the sandbox image:

```powershell
sbx kit validate ./opencode-v3-agent          # v3 workload (via kit builder)
sbx kit validate ./mammouth-agent             # Mammouth agent kit
sbx kit validate ./mistral-vibe-agent         # Mistral Vibe agent kit
sbx kit inspect ./opencode-v3-agent --json | jq '.warnings'   # expected: []
```

> **Docker session required:** from sbx **v0.47.0**, `sbx kit validate` requires a Docker account session
> (`sbx login`); without it the command aborts with `error: not signed in to Docker`. On the host (Docker
> Desktop) you are usually logged in. In CI, `.github/workflows/validate.yml` sets up a secret service
> (`gnome-keyring` + `dbus`) for this — like the e2e — and calls `sbx login`
> (`DOCKER_USERNAME`/`DOCKER_PAT`) before validation; fork PRs skip validation (no secrets).

Automated via `local-test-kits.py` or IntelliJ config `local-test-kits-validate-only`:

```powershell
python local-test\local-test-kits.py --validate-only
```

### Install script drift check

`local-test-kits.py` checks that the install scripts are identical in all kit copies
(`check_install_scripts_sync`). Only touch these copies and keep them in sync:

- `opencode-v3-agent/files/home/.local/bin/install-tooling.sh` → `opencode2-v3-agent/…`, `mammouth-agent/…`, `mistral-vibe-agent/…`, `claude-v3-agent/…`, `pi-agent/…`
- `opencode-v3-agent/files/home/.local/bin/install-tooling-user.sh` → likewise
- `opencode-v3-agent/files/home/.local/bin/mcp-check.sh` → likewise
- `opencode-v3-agent/files/home/.local/bin/install-apt-packages.sh` → likewise

### Startup checks

The `[startup-checks]` report (Context7, gh, Java/Maven, Docker, kubectl, Helm, Kafka, skills, SonarCloud)
is injected at session start (the MCP/curator status shows the **MCP & Host Systems** box live, not the report; issue #234) and written to `~/.config/sandbox-kit/startup-checks.report`.
Run manually again:

```bash
bash ~/.config/sandbox-kit/run-checks.sh
```

A `FAIL` = tool unreachable/missing. Reference: `~/.config/sandbox-kit/startup-checks.md`.

### Network analysis: blocked requests

Deny-by-default proxy: show blocked requests from the sandbox via the policy log:

```powershell
sbx policy log opencode-sandbox
```

(Only hosts from `permissions.network.allow` are reachable; everything else → HTTP 403. The
`local-test-kits.py` run checks this automatically via `blocked_requests()`.)

### Stack Overflow API version check

`local-test-kits.py --validate-only` compares the API version documented in `~/stackexchange-api.md`
with the official change log — fails if a newer version exists
(update doc files + `api_revision`). Keep all kit copies
(`opencode-v3-agent/files/home/`, `opencode2-v3-agent/files/home/`, `mammouth-agent/files/home/`, `mistral-vibe-agent/files/home/`, ...) identical.

### IntelliJ: analyze problems statically

Inspect directly via the IntelliJ MCP (read-only tools only, whitelist; tools come via the sbx MCP Gateway,
prefix `mcp-gateway_` in OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe, `mcp__mcp-gateway__` in Claude Code or `mcp__mcp_gateway__` in Pi):

- `mcp-gateway_get_file_problems` — inspection errors/warnings of a file
- `mcp-gateway_search_symbol` / `mcp-gateway_search_text` — quick search in the project
- `mcp-gateway_generate_psi_tree`, `mcp-gateway_run_inspection_kts` — develop/test inspections

## Debugging

### Test IntelliJ MCP connection

The IntelliJ MCP server runs on Windows at `127.0.0.1:64615` (port 64615 since IDEA 2026.2.2, before 64342).
Since issue #57 the kit provides it via the **sbx MCP Gateway** (registration
`sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, sandbox with `--static-mcp idea`).

The connection is checked exclusively via the gateway (`mcp-idea`, full handshake up to
`get_symbol_info`). A direct host port probe is deliberately **not** possible — `host.docker.internal:64615`/`:64342`
are not allow-listed (proxy → HTTP 403), so that no sandbox process can bypass the `mcp-gateway_*` whitelist via `curl`
(issue #163):

```bash
sbx exec <sandbox> bash -c 'MCP_CHECK_DEEP=1 bash ~/.local/bin/mcp-check.sh'
```

Expected: `mcp-idea:OK`. Details + WSL/firewall variants: [`troubleshooting.md`](troubleshooting.md).

### IntelliJ MCP via the permission whitelist

OpenCode v3/Mammouth: `"mcp-gateway_*": "deny"` first, then targeted `allow` rules (order matters —
`findLast` semantics). OpenCode 2: `permissions` array (`{ action, resource, effect }`, last match wins). Claude Code:
explicit `allow` whitelist in `settings.json`. Mistral Vibe: `pre_tool` hook (`~/.vibe/hooks.toml` →
`vibe-mcp-guard.py`), since `--agent auto-approve` bypasses the permission system. Pi: `tool_call` hook
(`~/.pi/agent/extensions/mcp-guard.ts`).
Writing/executing tools and the gateway meta tools (`code-mode`, `mcp-exec`, …) are not allowed.

### `mcp-gateway_execute_run_configuration`

`mcp-gateway_execute_run_configuration` (Claude: `mcp__mcp-gateway__execute_run_configuration`) is canonically
`ask` — with confirmation, without run-config restriction (Vibe/Pi: `deny`, no prompt).

> **Timeout behavior**: `mcp-gateway_execute_run_configuration` with `waitForExit=true` times out after
> **15 min**, even though the test (~8 min) may still be running — then check the process status via
> `mcp-gateway_execute_terminal_command` + `Get-Process python` (or use `waitForExit=false`).
>
> **Mind the project path**: IntelliJ runs on the Windows host — the `projectPath` must be a
> host path (e.g. `C:\development\projects\opencode-sandbox-kit`), not the sandbox path
> (`/Users/...`). Otherwise `mcp-gateway_get_run_configurations` returns an empty list.

### Debug sandbox startup (lifecycle)

In v3 workloads the startup steps run from the `lifecycle@1` block of the descriptor
(`<kit>.yaml` → `lifecycle: startup:`), **no** longer from base template hooks. Result in the startup log:

```bash
cat /var/log/sbx-kit-startup.log
```

No `ok` / abort = startup step failed. Which steps run is in the descriptor; the
kit adds no per-line timestamps (unlike the install log, which `install-tooling.sh` writes itself).

Example **opencode-v3** (`opencode-v3-agent/opencode-v3-agent.yaml` → `lifecycle@1.startup`):

| Startup command | User | What happens |
|-----------------|------|--------------|
| `opencode-startup-ca.sh` | `0` (root) | import proxy CA into the JDK `cacerts` (Maven TLS trust) |
| `opencode-startup-maven.sh` | `1000` (agent) | write `~/.m2/settings.xml` (proxy routing, GitHub Packages, host cache profile) |

The remaining kits define their own `lifecycle@1` startup scripts (e.g. CA/Maven per kit); the respective
descriptor is always authoritative.

### Kit spec v3 / sbx version

v3 workloads (`schemaVersion: "3"`, `kind: workload`) require **sbx ≥ v0.45** and cannot be combined with
v1/v2 kits (`--template`/`--kit` are gone).
Diagnosis: `sbx kit validate ./opencode-v3-agent` + `sbx kit inspect ./opencode-v3-agent --json | jq '.warnings'` (expected `[]`).

## Command summary

| Goal | Command |
|------|--------|
| View install log | `sbx exec <sandbox> cat /var/log/sbx-kit-install.log` |
| Follow install log live | `sbx exec <sandbox> -- tail -f /var/log/sbx-kit-install.log` |
| Check startup hooks | `sbx exec <sandbox> cat /var/log/sbx-kit-startup.log` |
| Validate kit | `sbx kit validate ./opencode-v3-agent` + `sbx kit inspect ./opencode-v3-agent --json \| jq '.warnings'` |
| Drift + SO API check | `python local-test\local-test-kits.py --validate-only` |
| Blocked requests | `sbx policy log <sandbox>` |
| Startup checks (in sandbox) | `bash ~/.config/sandbox-kit/run-checks.sh` |
| Test IntelliJ MCP (gateway) | `sbx exec <sandbox> bash -c 'MCP_CHECK_DEEP=1 bash ~/.local/bin/mcp-check.sh'` (expected `mcp-idea:OK`) |
