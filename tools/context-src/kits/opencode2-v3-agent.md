<!-- gateway-prefix: mcp-gateway_ -->
<!-- config-dir: ~/.config/opencode -->

<!-- @fragment core.md -->

<!-- @fragment context7.md -->

<!-- @fragment diff-review.md -->

<!-- @fragment context7-tools-reference.md -->

<!-- @fragment documentation-priority.md -->

<!-- @fragment external-services.md -->

<!-- @fragment verification-style.md -->

<!-- @fragment git-rules.md -->

<!-- sandbox-tools -->
This sandbox is provisioned by the opencode2-v3-agent kit. The following tools are installed and available:

<!-- @fragment mcp-intellij.md -->

<!-- @fragment mcp-kubernetes.md -->

<!-- @fragment mcp-docker.md -->

<!-- @fragment tooling.md -->

## OpenCode 2

This kit runs **OpenCode 2** (`@opencode/cli` 2.x); the `opencode-v3-agent` kit stays on OpenCode 1.x (`opencode-ai`). OpenCode 2 is a rewrite: native config keys (`providers`, `permissions`, `plugins`, `mcp.servers`, `policies`), plugin API `@opencode/plugin` (`Plugin.define`), and TUI settings in one global `~/.config/opencode/cli.json` (V1 `tui.json` is gone). The server config still lives in `~/.config/opencode/opencode.json(c)` and supported V1 config is normalized in memory.

For configuration of `opencode.json`, agents, skills, and MCP servers, see `~/.config/opencode/context7-tools.md` and the lookup priority rules above.

Versions: do not assume the installed or latest version. Check the installed version with `opencode --version`, and always fetch the latest release from GitHub Releases via `gh api repos/anomalyco/opencode/releases/latest --jq '.tag_name'` (ctx7 does not track the CLI version). When version-specific behavior matters, also fetch the release notes via `gh api repos/anomalyco/opencode/releases/latest --jq '.body'` — note that online docs/ctx7 may describe a newer version than what is installed.

<!-- @fragment network-policy.md -->

## Startup checks

The V2 server plugin `~/.config/opencode/plugins/startup-checks/index.js` runs the checks at plugin load and injects the `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, bruno, mcp-inspector, skills, sonar) into the session context (`ctx.session.hook("context")`); the TUI part shows a short toast with the failures and renders three session-sidebar panels (Startup checks (tooling report; MCP/curator live only in the MCP & Host Systems panel, issue #234), Skills, MCP & Host Systems) via `context.ui.slot({ append: "sidebar.content", … })`. When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->
