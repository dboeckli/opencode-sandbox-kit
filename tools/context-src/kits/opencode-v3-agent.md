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
This sandbox is provisioned by the opencode-v3-agent kit. The following tools are installed and available:

<!-- @fragment mcp-intellij.md -->

<!-- @fragment mcp-kubernetes.md -->

<!-- @fragment mcp-docker.md -->

<!-- @fragment tooling.md -->

## OpenCode

OpenCode is an agent CLI (and the base for Mammouth Code). For configuration of `opencode.json`, agents, skills, and MCP servers, see `~/.config/opencode/context7-tools.md` and the lookup priority rules above.

Versions: do not assume the installed or latest version. Check the installed version with `opencode --version`, and always fetch the latest release from GitHub Releases via `gh api repos/anomalyco/opencode/releases/latest --jq '.tag_name'` (ctx7 does not track the CLI version). When version-specific behavior matters, also fetch the release notes via `gh api repos/anomalyco/opencode/releases/latest --jq '.body'` — note that online docs/ctx7 may describe a newer version than what is installed.

<!-- @fragment network-policy.md -->

## Startup checks

A plugin injects a `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, bruno, mcp-inspector, skills, sonar) into the system prompt at the start of the session. MCP server + curator reachability is shown live in the **MCP & Host Systems** sidebar box (`check-infra.sh`), not in this report (issue #234). When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->
