# 6. Runtime View

## Sandbox creation and startup

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant sbx as sbx CLI
    participant Img as Kit image
    participant VM as Sandbox MicroVM
    participant Proxy as Sandbox proxy
    Dev->>sbx: sbx run ./<kit>/ --skills=off --static-mcp ...
    sbx->>Img: build or pull image
    sbx->>VM: start MicroVM, mount workspace, inject env sentinels
    sbx->>VM: run lifecycle setup.install / startup hooks
    VM->>Proxy: lifecycle traffic (e.g. package installs, CA, Maven settings)
    sbx->>VM: start agent entrypoint
    VM->>VM: startup checks + MCP client handshake
```

1. **Image / kit build**: Dockerfile installs tooling via `install-tooling.sh`, agent CLI, pinned plugin dependencies (`npm ci` where applicable) and agent-user tooling via `install-tooling-user.sh` (skills bundle, git hook, Claude statusline), bakes config and `context.md` (staged via `agent-context@1`).
2. **Lifecycle hooks** (descriptor): `setup.install` / `startup` — e.g. proxy CA into JDK cacerts, `~/.m2/settings.xml` with proxy settings and `github` server, host-cache detection.
3. **Entrypoint** (where kit defines one): seeds model-picker favorites before the TUI starts (OpenCode/Mammouth), merges settings + MCP gateway (Claude).
4. **Staging**: `context.md` is staged to `/usr/share/sandbox/kit/<kit>/context.md`; the always-loaded profile (`AGENTS.md`/`CLAUDE.md`) points to it.

## Agent runtime and startup checks

- **Startup checks** verify tools (`ctx7`, `gh`, Java/Maven, Docker, kubectl, Helm, Kafka, Bruno, mcp-inspector, skills, SonarCloud) and report `[startup-checks] ...`.
  - OpenCode v3/OpenCode 2: server plugin injects the report into the system prompt, TUI plugin renders sidebar blocks; infra checks via `~/.config/sandbox-kit/check-infra.sh` (MCP server handshake, curator status).
  - Claude Code: `SessionStart` hook delivers the report; hook/statusLine live in `/etc/claude-code/managed-settings.json` (avoids a template race — see [session-start-hook-fix.md](../operations/session-start-hook-fix.md)).
  - Mammouth: same plugins as OpenCode fork.
  - Vibe/Pi: manual checks (`run-checks.sh`).
- Details: [startup-checks.md](../operations/startup-checks.md).

## MCP call path

```mermaid
flowchart LR
    A["Agent tool call"] --> C["MCP curation proxy (127.0.0.1:7337)"]
    C -->|"policy + curated schema"| G["sbx MCP Gateway\nmcp-gateway.docker.internal/mcp"]
    G --> H["Host MCP servers"]
```

- Gateway client wiring: every kit declares `mcp-gateway` itself (`~/.config/opencode/opencode.jsonc` for OpenCode v3/OpenCode 2, `~/.claude.json` via `claude-config.py`, `~/.config/mammouth/opencode.jsonc`, `~/.vibe/config.toml`, `~/.pi/agent/mcp.json`).
- Curation proxy: default/lazy/never visibility, `curator_enable_group`/`curator_disable_group` lazy groups, meta-tools (`curator_status`, `curator_list_groups`, `curator_explain_tool`, `curator_refresh`, `curator_search_tools`). Policy from `tools/mcp-curator/mcp-policy.json` generated from [permissions.yaml](../../tools/mcp-curator/permissions.yaml).
- Permission enforcement differs per agent: OpenCode-family `permission` rules (deny → ask → allow, last match wins), OpenCode 2 `permissions` array (native, `codemode: false`), Claude `permissions` allow/ask/deny lists with `defaultMode: default`, Vibe pre-tool hook, Pi extension guard.

## Outbound traffic and credential injection

1. Agent process sends request (e.g. `Authorization: Bearer proxy-managed`) to an external host.
2. Sandbox proxy checks the descriptor's network allowlist (deny-by-default → HTTP 403 otherwise).
3. Proxy replaces the sentinel with the registered secret and forwards the request (scheme per service; e.g. GitHub Packages Maven uses bearer injection).
4. Response returns to the sandbox; the real secret never enters the sandbox filesystem or env.

## Image build and publish (runtime variant)

Local: `local-test/build-and-publish-<name>-image.py` / IntelliJ run config builds with buildx and pushes `<basever>-<slug>.<ts>` + `:local`.
CI: workflow `build-and-publish-<name>-image.yml`; `master` push publishes `<basever>` + `:latest`; branch dispatch publishes `<basever>-<slug>.<ts>` + `<slug>`. See [Deployment View](07-deployment-view.md).
