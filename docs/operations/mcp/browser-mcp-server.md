# Browser MCP server (Playwright MCP, Firefox) on the host

Issue: #217 — Control the browser (**Firefox**) via MCP from the sandbox without baking Firefox into the image.

**Decision:** host-side **Playwright MCP** ([`microsoft/playwright-mcp`](https://github.com/microsoft/playwright-mcp),
npm `@playwright/mcp@0.0.88`), started host-side via `node` (package `cli.js`) and registered with the **sbx MCP Gateway**
(`sbx mcp add browser …` + `--static-mcp idea,k8s,docker,browser`). The sandbox communicates exclusively
via MCP; the browser runs with the **host network** (no sandbox egress, no allowlist change).
Pattern as with Kubernetes (#40) and Docker MCP (#165).

Playwright supports multiple engines via `--browser` (`chromium`, `firefox`, `webkit`, channels
`chrome`/`msedge`); we pin `firefox` (see [Switching engines](#switching-engines-firefox--edgechromiumwebkit)).

```text
Sandbox ── MCP ──▶ sbx MCP Gateway (Host) ── stdio ──▶ npx @playwright/mcp (Host)
                                                              │ startet Firefox/Edge/Chromium/WebKit (Host)
                                                              ▼
                                                        Host network (public web)
```

> [!IMPORTANT]
> **Public web only.** The browser runs on the host and reaches **no** services running in the
> sandbox (e.g. a dev server on `localhost:3000`) — the sandbox has its own `localhost`.
> For that, use `sbx port publish <sandbox> 3000:3000/tcp` (and then browse to `host.docker.internal:3000`)
> or run an in-sandbox browser (not part of this kit).

> [!WARNING]
> **Host network instead of sandbox policy.** The host-side browser bypasses the sandbox's deny-by-default
> network policy (it uses the host network). Optionally this can be hardened with `--allowed-origins` (see
> [Security](#security-brief)). The gateway remains the foundation (see `mcp-gateway-security.md`, issue #229).

> All commands run in **PowerShell on the Windows host** (not in the sandbox). The sbx MCP Gateway starts
> the server as a stdio process — no manual permanent operation needed.

## Prerequisites (host)

- **Node.js ≥ 20** (tested with **v24.18.0**) incl. `npx` + `npm` (global install of the MCP package, step 4).
- **`sbx`** CLI.
- For `--browser firefox`: the Playwright Firefox build, **pinned to the Playwright version of the
  MCP package** (`npx -y -p "@playwright/mcp@0.0.88" playwright install firefox`).
- For `--browser msedge`/`--browser chrome`: the installed Microsoft Edge or Google Chrome
  (Playwright uses the respective channel, no separate download).
- For `--browser webkit`: `npx -y -p "@playwright/mcp@0.0.88" playwright install webkit`.

## 1. Check Node

```powershell
node --version      # >= 20, tested with v24.18.0
npx --version
```

## 2. Install Firefox for Playwright

```powershell
npx -y -p "@playwright/mcp@0.0.88" playwright install firefox
```

Downloads the maintained Firefox build once to `%USERPROFILE%\AppData\Local\ms-playwright\`. For
`msedge`/`chrome` this step is omitted.

> **Why `-p "@playwright/mcp@0.0.88"`?** `@playwright/mcp@0.0.88` internally pins a specific
> Playwright version (`playwright@1.66.0-alpha-2026-12-10`). A plain `npx playwright install firefox`
> takes the **latest** Playwright CLI and may download a **different Firefox revision** — then the
> first `browser_navigate` fails with "Executable doesn't exist … firefox". `-p` ensures that exactly the
> Playwright version from the MCP package is installed. (The `npx` warning "without first installing your
> project's dependencies" is harmless — there is no local project.)

## 3. Server startup test

```powershell
npx -y @playwright/mcp@0.0.88 --browser firefox --headless --isolated --ignore-roots --image-responses omit
```

The first start downloads the npm package; afterwards the **stdio MCP server** starts (no output, waits for
JSON-RPC). Terminate with `Ctrl+C` — a traceback may appear (the server blocks on stdin;
this is **normal** and not an error).

## 4. Install the server globally and register it with the sbx MCP Gateway

`--command` runs in the context of the sbx host daemon — this does **not** inherit the terminal PATH. Under
Windows/nvm4w, `(Get-Command npx).Source` is also the **PowerShell shim `npx.ps1`** (or `npx.cmd`) —
the daemon cannot start it as a process (`%1 is not a valid Win32 application`). Therefore install the package
**globally** and register `node.exe` + `cli.js` directly (real binary + real JS, no
shim). Create the output directory once:

```powershell
npm install -g @playwright/mcp@0.0.88
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\sbx-browser\output" | Out-Null

$node = (Get-Command node).Source
$cli  = Join-Path (npm root -g) '@playwright\mcp\cli.js'

sbx mcp add browser `
  --command $node `
  --args "$cli,--browser,firefox,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"
```

Check registration:

```powershell
sbx mcp ls
sbx mcp inspect browser    # Command = …\node.exe, first arg = …\@playwright\mcp\cli.js
```

> **Do not use `(Get-Command npx).Source`.** Under nvm4w this returns the shim `npx.ps1`/`npx.cmd`;
> `sbx mcp load` then fails with `fork/exec …\npx.ps1: %1 is not a valid Win32 application`. `npx.cmd`
> doesn't help either (CreateProcess does not execute batch/PowerShell scripts directly) — hence
> `node.exe` + `cli.js`. `npx` in the docs is only for the **foreground startup test** (step 3).

### Flags (kit defaults)

| Flag | Purpose |
|------|---------|
| `--browser firefox` | Engine (alternative: `chromium`, `webkit`, `chrome`, `msedge`) |
| `--headless` | no visible window / no focus stealing (kit default) |
| `--isolated` | profile only in memory, no persisted logins (reproducible) |
| `--ignore-roots` | uses cwd instead of client workspace roots (cannot be answered through the gateway) |
| `--output-dir …` | host storage for screenshots/PDF/video (`%LOCALAPPDATA%\sbx-browser\output`) |
| `--image-responses omit` | snapshot-only (accessibility tree as text, no vision model required) |

Persistent profile (collect logins) instead of `--isolated`: omit it — profile is stored under
`%USERPROFILE%\AppData\Local\ms-playwright\mcp-firefox-*` (dedicated, **not** the user's real Firefox
profile).

## 5. Start sandbox with browser MCP

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
```

`--static-mcp` is a comma-separated list; the set is fixed at **creation**. To load into a
**running** sandbox: `sbx mcp load browser --sandbox <name>`.

## 6. Permission whitelist (kit)

The tools appear as `mcp-gateway_browser_*` (Claude: `mcp__mcp-gateway__browser_*`, Pi:
`mcp__mcp_gateway__browser_*`). **`permissions.yaml` is canonical** (generated via
`tools/mcp-curator/gen-mcp-permissions.py`; effective `deny` list in `permissions-report.md`) — deny-by-default,
last matching rule wins:

- **`allow`** (read-only/safe): `browser_snapshot`, `browser_find`, `browser_console_messages`,
  `browser_network_requests`, `browser_network_request`, `browser_get_config`, `browser_route_list`,
  `browser_cookie_get/list`, `browser_localstorage_get/list`, `browser_sessionstorage_get/list`,
  `browser_storage_state`, `browser_verify_*`, `browser_generate_locator`, `browser_wait_for`,
  `browser_take_screenshot`.
- **`ask`** (on-the-fly approval; Vibe/Pi → `deny`): remaining `browser_*` (navigation, clicks, forms,
  storage writes, tracing/video …).
- **`deny`**: `browser_evaluate`, `browser_run_code_unsafe` (RCE-equivalent), `browser_file_upload`,
  `browser_drop` (only read **host** paths → useless/footgun in the sandbox context).

The `browser` group is **lazy** (curation group): tools are advertised only via
`curator_enable_group browser`.

## Switching engines (Firefox ↔ Edge/Chromium/WebKit)

Switching engines is purely host-side — tool names (`browser_*`) and permissions remain identical,
no kit/sandbox rebuild. Procedure:

```powershell
# 1) remove old registration
sbx mcp rm browser

# 2) re-register with a different engine (example: Microsoft Edge)
$node = (Get-Command node).Source
$cli  = Join-Path (npm root -g) '@playwright\mcp\cli.js'
sbx mcp add browser `
  --command $node `
  --args "$cli,--browser,msedge,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"

# 3) load into running sandbox (set is fixed at creation)
sbx mcp load browser --sandbox <name>
```

`--browser` accepts `chromium`, `firefox`, `webkit`, `chrome`, `msedge`. `chrome`/`msedge` use the
installed branded browser binary; `webkit` requires `npx -y -p "@playwright/mcp@0.0.88" playwright install webkit`.

> **Not simultaneously.** One Playwright MCP instance controls exactly **one** engine; two concurrently
> registered instances collide in the flat gateway namespace (identical `browser_*` tool names →
> `502 … collides …`, like `events_list` K8s↔Docker). Engine switches should therefore always be done serially via re-add.

## Vision (optional, screenshots)

Default is `--image-responses omit` (snapshot-only, works with non-vision models like the
kit default DeepSeek). To send screenshots to the model — **only with a vision-capable model** — use
`--caps vision` (and possibly `--image-responses allow`):

```powershell
$node = (Get-Command node).Source
$cli  = Join-Path (npm root -g) '@playwright\mcp\cli.js'
sbx mcp add browser `
  --command $node `
  --args "$cli,--browser,firefox,--headless,--isolated,--ignore-roots,--caps,vision,--image-responses,allow,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"
```

With a non-vision model, `--caps vision` causes errors/image tokens — in that case leave `omit`.

## Troubleshooting

| Symptom | Cause / Fix |
|---------|-------------|
| `sbx mcp load browser` fails with `fork/exec …\npx.ps1: %1 is not a valid Win32 application` | `(Get-Command npx).Source` returns the PowerShell shim (`npx.ps1`) or `npx.cmd` — the daemon cannot start it. **Fix:** `sbx mcp rm browser`, then register `node.exe` + `cli.js` (step 4). |
| `mcp-browser:FAIL`, registration `ready` | Server is not part of the `--static-mcp` set (fixed at creation) → `sbx mcp load browser --sandbox <name>` or recreate the sandbox. |
| First check briefly `FAIL`, then `OK` | Host daemon/Firefox started cold → short startup timeout. Check again. |
| Startup aborts with "Executable doesn't exist … firefox" | Run `npx -y -p "@playwright/mcp@0.0.88" playwright install firefox` (or `… install webkit`), or use `--browser msedge`/`chrome` (installed binary). |
| `sbx mcp load browser` fails with `502 … tool "browser_..." collides` | Two browser instances registered → operate only **one** `browser` registration (see Switching engines). |
| Clicks/navigation return wrong pages | Check `--isolated`/`--headless`; use snapshot (`browser_snapshot`) for element references. |

## Operations

| Action | Command |
|--------|---------|
| Update (new version) | Merge Renovate PR for `@playwright/mcp@<v>` (docs + README), then `npm install -g @playwright/mcp@<new>`, `sbx mcp rm browser`, re-register (`node.exe` + `cli.js`, step 4); running sandbox: `sbx mcp load browser --sandbox <name>` |
| Check status | `sbx mcp ls` (status `ready`), `sbx mcp inspect browser` |
| Check in sandbox | `sbx exec <name> bash -lc 'bash ~/.local/bin/mcp-check.sh'` → `mcp-browser:OK` |
| Load into running sandbox | `sbx mcp load browser --sandbox <name>` |
| Switch engine | `sbx mcp rm browser` + `add … --browser <engine>` + `sbx mcp load browser --sandbox <name>` |
| Remove registration | `sbx mcp rm browser` |

## Verification

- **Host:** `sbx mcp ls` shows `browser`; `sbx mcp inspect browser` shows command/args (`node.exe` path
  + `@playwright\mcp\cli.js`, package `@playwright/mcp@0.0.88`; not the `npx` shim).
- **Sandbox:** MCP handshake `tools/list` contains `browser_snapshot`; a read tool
  (`browser_snapshot`) runs without prompt, an action (`browser_navigate`) triggers the `ask` prompt;
  `browser_evaluate`/`browser_file_upload` are `deny`. The startup check (`mcp-check.sh`) reports
  `mcp-browser:OK`.
- **CI:** Without host registration, `mcp-browser` is skipped as optional (no hard fail).

## Security (brief)

- The browser runs host-side with the **host network** — the sandbox network policy does **not** apply to the
  browser. Optionally `--allowed-origins`/`--blocked-origins` for hardening (not a security boundary,
  see Playwright docs).
- `browser_file_upload`/`browser_drop` are `deny`: the host-side browser reads **host** paths, not
  the sandbox files.
- `browser_evaluate`/`browser_run_code_unsafe` are `deny` (arbitrary JavaScript, RCE-equivalent).
- The gateway is an agent guardrail, not a network/sandbox boundary — details + mitigations:
  [mcp-gateway-security.md](mcp-gateway-security.md).

## Related

- #217 (ticket), #40 (K8s MCP pattern), #165 (Docker MCP pattern), #163/#229 (gateway bypass/residual risk), #57 (gateway path).
