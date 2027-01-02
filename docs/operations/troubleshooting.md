# Troubleshooting & Caveats

Common problems running the sandboxes (KVM/WSL2, IntelliJ MCP, Mistral rate limits) and
known limitations (pre-installed tools, skills, sbx version requirements).

## Troubleshooting

> **Debugging, Analyzing & Logging** (log files, `sbx exec` viewing, kit validation, drift check,
> blocked requests, IntelliJ MCP debugging): [`debugging-analysis-logging.md`](debugging-analysis-logging.md)

### KVM Permission Denied (WSL2)

On WSL2, the sandbox VM (`nerdbox`) needs access to `/dev/kvm`. If you see:
```
failed to create VM: sailor: Hypervisor error: KVM error: Permission denied
```

Add the user to the `kvm`/`sgx` groups and fix the `/dev/kvm` ownership:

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

### Copy/Paste does not work (Pi: „Clipboard unavailable …", OpenCode does not copy)

There are **two** different causes — depending on the agent. First check which case applies.

#### Case A — Pi / Claude / Mammouth / Vibe (shim path)

**Not** the kit image: since sbx **v0.51** the sandbox → host **text copy** is opt-in. The clipboard shims
injected by `sbx` (`wl-copy`/`xclip`/`xsel` → `sbx-clipboard-write`) otherwise respond with HTTP 403
(`clipboard text copy is disabled`). Pi shows this as a misleading message
`Clipboard unavailable: install 'wl-clipboard' ('wl-copy') or check Wayland access` — it does see
`WAYLAND_DISPLAY`, but does not emit OSC 52 because it does not detect a "remote session" (SSH/Mosh/IDE daemon).

Fix on the host (takes effect immediately for running sandboxes, no recreate):

```powershell
sbx settings set clipboard.textCopy true
# optional: paste images/screenshots with Ctrl+V
sbx settings set clipboard.imagePaste true
```

- Text **paste** (host → sandbox) needs no setting — the terminal handles it.
- Verification: `sbx settings get clipboard.textCopy` → `true`; in the sandbox `printf test | wl-copy; echo $?`
  → `0` (previously `1` with a 403 message).
- Terminals without OSC 52 support (some IDE terminals): only the native shim works there — `clipboard.textCopy`
  is then mandatory.

#### Case B — OpenCode 2 (no shim path, upstream issue #59664)

With OpenCode 2, `clipboard.textCopy` does **not** help: the TUI never invokes the shim binaries (no `wl-copy`/
`sbx-clipboard-*` in the binary). It only uses two channels, neither of which works in the sandbox:

| Action | Channel in OpenCode 2 | Why it fails here |
|---|---|---|
| Copy → Host | OSC 52 / Kitty clipboard to the terminal | Terminal must support OSC 52 — **JediTerm (IntelliJ terminal) and VTE-based terminals do not** |
| Copy → Host (2nd channel) | Wayland `data-control` | the sbx Wayland bridge only provides the shim CLIs, not the protocol ("no data-control protocol") |
| Paste via `Ctrl+V` | `clipboard.read()` (OSC 52 query or `wl-paste`/`xclip` for images) | there is **no** `sbx-clipboard-read`; without OSC 52 read in the terminal → `Clipboard read timed out` |

The copy error is additionally **silent**: OpenTUI treats `terminal.status === "attempted"` as success, the TUI
shows "Copied to clipboard" although nothing arrives (upstream [#59664](https://github.com/anomalyco/opencode/issues/59664),
described there as a VTE/sandbox case).

**Workaround (works without changes):**

- **Paste:** terminal paste instead of `Ctrl+V` — in the IntelliJ terminal `Ctrl+Shift+V`, in Windows Terminal likewise
  `Ctrl+Shift+V` (or right-click). This bypasses the clipboard service and lands directly in the TUI.
- **Copy:** do not use the TUI copy, but the terminal selection: select with **`Shift`+mouse** (bypasses
  the TUI's mouse tracking) and then `Ctrl+Shift+C`. Alternatively set `"mouse": false` in `cli.json` — then
  normal selection works, but TUI scrolling with the mouse is lost.
- **Host terminal:** Windows Terminal supports OSC 52 (JediTerm does not) — worth a test whether `sbx run` passes the sequence
  through; reliable is the terminal copy route above in both terminals.

If only **image** paste is affected (screenshot → `Ctrl+V`), Case A applies: `clipboard.imagePaste` plus
`wl-paste`/`xclip` in the sandbox.

### uv: „No download found for request: cpython-3.12.16…" / „No interpreter found for Python 3.12.16"

Old kit images inherited **uv 0.13.4** from the base image; its embedded
python-build-standalone index ends at CPython **3.12.15**. Projects with a newer patch pin
(`.python-version` = `3.12.16`, e.g. `mcp-server-docker`) then cannot resolve an interpreter;
`uv run`/`uv sync` fail (issue #284). `uv self update` does not help (`/usr/local/bin/uv`
is owned by root), and `uvx` was missing entirely.

Since the fix, `install-tooling.sh uv` installs a pinned **uv >= 0.13.8 incl. `uvx`** to
`/usr/local/bin`; the image builds verify `uv --version`, `uvx --version` and the CPython index.
Check (in the sandbox):

```bash
uv --version        # expected >= 0.13.8
uvx --version
uv python list --all-versions 3.12 | grep 3.12.16   # must show cpython-3.12.16
uv python install 3.12.16
```

Older, already built images: rebuild/pull the image (kit update). Workaround without a rebuild
(from issue #284): unpack the pinned uv (`UV_VER` in `install-tooling.sh`, ≥ 0.13.8) to `~/.local/bin` and set `export PATH="$HOME/.local/bin:$PATH"`.

### Outdated CA certificates in existing sandboxes (Issue #202)

`sbx` v0.49.2 fixes the eMudhra CA compromise; the pinned base images
(`docker.io/sbx/shell-docker-image` for all custom workload kits: OpenCode v3/OpenCode 2/Claude Code v3/Mammouth/Mistral Vibe/Pi) ship the
updated trust store. **Existing** sandboxes keep their old trust store —
a CLI update alone is not enough. Two ways:

```powershell
# a) update the running sandbox, then restart apps/agent in the sandbox
sbx exec <sandbox-name> -- sudo apt-get update
sbx exec <sandbox-name> -- sudo apt-get install --only-upgrade -y ca-certificates
```

```powershell
# b) recreate the sandbox with a fresh image
sbx rm <sandbox-name> --force
sbx run <template> ... --pull always
```

### Mistral Vibe: „Retrying…" / no response

View the Vibe log in the running sandbox (retry reason, e.g. rate limit/quota):

```powershell
sbx exec <sandbox-name> bash -c 'tail -n 30 ~/.vibe/logs/vibe.log'
```

- `Retrying request category=rate_limited detail=HTTP 429` → check the **Mistral plan/tier**, **not** the credit:
  the RPS/TPM limits depend on the plan. **Free mode** (default for new accounts) has very low limits → 429 even
  with credit available. Limits: https://admin.mistral.ai/plateforme/limits · Plan: https://admin.mistral.ai/subscription
- `403 … tier_not_allowed` (Mistral, third-party model such as `zai-glm-5-3`) → third-party models require a
  **paid Mistral plan** (Free mode blocks them); the API credit ($10 free credit) does not change that.
- Z.AI directly (`api.z.ai`, GLM-5.3-Flash/GLM-5.3): `429` → **Z.AI credit not active/empty** or monthly/rate limit
  (credit: https://z.ai/manage-apikey/billing). After topping up, wait briefly until the credit is active.
- `blocked by network policy: domain …` → missing domain in `mistral-vibe-agent/mistral-vibe-agent.yaml`
  (`permissions.network.allow`, see also `~/.vibe/network-policy.md`). Note: wildcards such as `*.mistral.ai`
  match **no** multi-level subdomains (`api.eu.mistral.ai`) → list explicitly.

### IntelliJ MCP connection failed (WSL2 / Docker)

Since issue #57 the IntelliJ MCP runs via the **sbx MCP Gateway** (documented route). The gateway connects
from the Windows host to the IntelliJ MCP server (`127.0.0.1:64615`, endpoint `/stream`; port 64615 since
IDEA 2026.2.2, legacy 64342). Prerequisites:

Register once:

```powershell
sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check
```

Create the sandbox with the MCP gateway:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea
```

- **Registration required**: without `sbx mcp add idea …` and without `--static-mcp idea` (or `sbx mcp load idea --sandbox`),
  no IntelliJ MCP tools are available — the gateway only loads registered servers.
- **Endpoint `/stream`**: the JetBrains server (2026.2.1) offers Streamable HTTP at `/stream`
  (not `/sse`); `/sse` is classic SSE and unusable by the gateway (POST `initialize` → 405).
- **`--skip-ssrf-check`**: the SSRF guard blocks loopback hosts; `localhost` is safe here (own IntelliJ).
- **Registration lives on the host**: the gateway reaches IntelliJ via `localhost` (host side), not via
  `host.docker.internal` from the sandbox.
- **Port changes after IDE update (2026.2.2 → 64615)**: the JetBrains MCP server does not necessarily keep binding
  the same port. Read the current port in the IDE (**Settings → Tools → MCP Server** → client config "Copy Config")
  and adjust the registration (`sbx mcp rm idea`, then `sbx mcp add idea --url http://localhost:<port>/stream
  --skip-ssrf-check`). A sandbox allowlist adjustment is **not** needed (issue #163). Symptom of port drift:
  `mcp-idea:FAIL` in the startup report/`mcp-check.sh`, but the port is occupied on the host (listener present).
- **Port is dynamic — restarting IDEA/machine loses the connection**: JetBrains confirms that the
  MCP server **chooses its port dynamically** (YouTrack IJPL-248682). A restart can therefore assign a new port
  → after every restart check the port and adjust the registration (see above). Permanent fix pending:
  **IJPL-207839** ("Configurable MCP Server Port") is an open feature request — **watch it**.
  Full analysis + issue references: [`intellij-mcp-port.md`](mcp/intellij-mcp-port.md).

> **Important (since issue #163):** the sandbox reaches the IntelliJ MCP **exclusively via the gateway**.
> `host.docker.internal:64615`/`:64342` are deliberately **not** allow-listed (proxy → HTTP 403), so that no
> sandbox process can bypass the `mcp-gateway_*` whitelist via `curl`. The former
> direct health check (`intellij-mcp`) has been replaced by the gateway check (`mcp-idea`).

**Manual verification** (sbx CLI on the host; checks the full chain sandbox → gateway → IntelliJ):

```bash
sbx exec <sandbox-name> bash -c 'MCP_CHECK_DEEP=1 bash ~/.local/bin/mcp-check.sh'
```

Check registration:

```bash
sbx mcp ls
```

Load the gateway (if the sandbox was created without `--static-mcp`):

```bash
sbx mcp load idea --sandbox <sandbox-name>
```

Expected: (1) `mcp-idea:OK` from `mcp-check.sh`, (2) `sbx mcp ls` shows `idea   remote   ✓ ready`.

If the gateway connection fails (log: `connect to idea: … Method Not Allowed`): check that the `/stream` endpoint
(not `/sse`) is registered — `sbx mcp inspect idea` must show `URL: http://localhost:64615/stream`.
The gateway connects host-side via `localhost`; a Windows firewall allowance for port 64615 is **no** longer
needed for the sandbox (issue #163).

### IntelliJ MCP: `projectPath` in Windows format

The IntelliJ MCP server runs on the Windows host, its project IDs are **Windows paths**. In the sandbox,
the workspace appears as `/c/development/projects/<projekt>`. A call with the sandbox path fails:

```text
`projectPath`=`/c/development/projects/<projekt>` doesn't correspond to any open project.
 You may specify the project path via `projectPath` parameter when calling a tool.
 Currently open projects: {"projects":[{"path":"C:/development/projects/<projekt>"}, ...]}
```

Always pass the Windows path (`C:/development/projects/<projekt>`) — the error text lists the open projects
if the exact path is unclear. With multiple open projects, choose the matching one, do not guess. The note is
anchored in the always-loaded agent profiles and in `context.md` in all kits (section "Path Quirk").

## Caveats

### Kit spec v3 and the sbx version

All kits are **v3 workloads** (`schemaVersion: "3"`, `kind: workload`, descriptor + Dockerfile) and
need **sbx v0.45+**. v3 kits cannot be combined with v1/v2 kits
(`--template`/`--kit` are gone). Validation via the kit builder:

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

Expected: `[]` or `null`. (Without a kit-builder sandbox, `sbx kit validate` reports
`no kit builder configured` for v3 source kits — the Buildx kit frontend build in publish/e2e is the validation.)

### Mammouth Code is operated exclusively via the agent kit

Mammouth Code is operated via the **dedicated agent kit** (`mammouth-agent/`,
`sbx run --skills=off ./mammouth-agent/`); its own image `docker.io/domboeckli/sbx-mammouth`
bakes Mammouth at **image build** (pinned to **v1.18.31.2** via `ARG MAMMOUTH_VERSION` +
symlink; pin via Renovate).

### Mistral Vibe is operated exclusively via the agent kit

Mistral Vibe is operated via the **dedicated agent kit** (`mistral-vibe-agent/`,
`sbx run --skills=off ./mistral-vibe-agent/`). The kit uses its own pinned image
(`docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>`), which installs Vibe at image build — there is no separate install lifecycle step for Vibe. The image must be published before the first start
(`build-and-publish-mistral-vibe-image.yml`, `workflow_dispatch`).

### OpenCode version in the OpenCode v3 image

The OpenCode v3 image is based on Docker's `docker.io/sbx/shell-docker-image` (without agent) and
installs the OpenCode CLI at image build via npm (`opencode-ai@OPENCODE_VERSION`, deliberately 1.x). The
version is therefore pinned exclusively via `ARG OPENCODE_VERSION` in the kit Dockerfile (single source of
truth, Renovate-managed, issue #184) — for an update raise the pin and rebuild the image
(`build-and-publish-opencode-v3-image.yml`), do not run `npm install -g` in the sandbox (that would be
overwritten/diverge on the next start).

### Skills do not end up with `agent`

If skills are not visible in the sandbox (`ls ~/.agents/skills/` empty), it is usually because the
`skills add` command ran as `root` instead of `agent`. The kit sets `user: "1000"` –
when testing, the sandbox must be recreated (`sbx template rm ...` + `sbx run ...`).

## Caveats

- **Docker socket**: Every sandbox has an **isolated Docker daemon** in its own microVM (`docker info` shows the sandbox name as server name) – no host socket mount needed. Host Docker access (viewing/controlling host containers) runs via a **local Docker MCP server** (PyPI wheel `mcp-server-docker-dboeckli` via `uvx`, registered host-side via `sbx mcp add docker …`; see `docs/operations/mcp/docker-mcp-server.md`, issue #165) — **no open `2375` port** anymore; the permission whitelist gates the tools (read-only `allow`, write `ask`).
- **Pre-installed opencode**: The base image contains its own OpenCode CLI. `npm install -g` overwrites it, but if there are discrepancies the base image version is the cause.
- **Skills in `~/.agents/skills/`**: Installed via `skills add -g` with `user: "1000"` (dboeckli bundle + Matt-Pocock, see "Skills"), so they land with the `agent` user.
- **Mammouth Code**: Automatically installed by the agent kit (`mammouth-agent/`) and operated exclusively via the agent kit (`sbx run --skills=off ./mammouth-agent/`).
- **Claude Code v3**: `claude-v3-agent/` is a v3 workload (issue #242). v3 needs sbx >= v0.45, cannot be combined with v1/v2; start via image ref (`sbx run <IMAGE_PREFIX>/sbx-claude:<tag>`) or directory. Image bootstrap: `build-and-publish-claude-v3-image.yml`.
- **OpenCode 2**: `opencode2-v3-agent/` is its own v3 workload (issue #266, `@opencode/cli` 2.x) in parallel with the 1.x kit. V2 breaks the V1 plugin API (`@opencode/plugin`, `Plugin.define`, `ctx.*` hooks), uses native config keys (`providers`/`permissions`/`mcp.servers`) and `cli.json` instead of `tui.json`; start via image ref (`sbx run <IMAGE_PREFIX>/sbx-opencode2:<tag>`) or directory. Image bootstrap: `build-and-publish-opencode2-image.yml`.
- **OpenCode v3**: `opencode-v3-agent/` is a v3 workload (issue #242). v3 needs sbx >= v0.45, cannot be combined with v1/v2; start via image ref (`sbx run <IMAGE_PREFIX>/sbx-opencode:<tag>`) or directory. Image bootstrap: `build-and-publish-opencode-v3-image.yml`.
- **Pi**: Operated via the agent kit (`pi-agent/`) as a v3 workload (`sbx run --skills=off ./pi-agent/`); v3 needs sbx >= v0.45, cannot be combined with v1/v2 kits, and `--template`/`--kit-arg imageTag` are gone. Image bootstrap: `build-and-publish-pi-image.yml` (workflow_dispatch).
- **Mistral Vibe**: Operated via the agent kit (`mistral-vibe-agent/`) as a v3 workload (`sbx run --skills=off ./mistral-vibe-agent/`); v3 needs sbx >= v0.45, cannot be combined with v1/v2 kits, `--template`/`--kit-arg imageTag` are gone. The version is in the image (`ARG VIBE_VERSION`). Image bootstrap: `build-and-publish-mistral-vibe-image.yml` (workflow_dispatch).
- **Kit-spec v3**: All kits are v3 workloads (`schemaVersion: "3"`, `kind: workload`, descriptor + Dockerfile). Validate via `sbx kit validate ./<kit>/` (without `--offline`, kit-builder sandbox `sbx-kit-builder`) or buildx/e2e and `sbx kit inspect ... --json | jq '.warnings'` (expected `[]`). v3 kits cannot be combined with v1/v2 kits (`--template`/`--kit` are gone).
