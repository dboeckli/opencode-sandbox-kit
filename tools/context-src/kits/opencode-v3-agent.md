<!-- gateway-prefix: mcp-gateway_ -->

<!-- @fragment harte-regeln-immer-befolgen.md -->

<!-- @fragment matt-pocock-skills-projekt-konfiguration.md -->

<!-- @fragment steps.md -->

<!-- @fragment diff-review-in-intellij-pflicht.md -->

<!-- @fragment context7-tools-reference.md -->

<!-- @fragment documentation-lookup-priority.md -->

<!-- @fragment stack-overflow-api-optionale-fallback-quelle.md -->

<!-- @fragment sonarcloud-ci-ergebnis-abfragen.md -->

<!-- @fragment sonatype-central-portal-deployment-status.md -->

<!-- @fragment offline-documentation-repsy.md -->

<!-- @fragment verification.md -->

<!-- @fragment response-style.md -->

<!-- @fragment git-commits-nachfragen-pflicht.md -->

<!-- @fragment feature-branches-pflicht.md -->

<!-- @fragment github-actions-action-required-build-manuell-fre.md -->

<!-- @fragment intellij-idea-mcp.md -->

<!-- @fragment kubernetes-mcp.md -->

<!-- @fragment docker-mcp.md -->

<!-- @fragment context7.md -->

<!-- @fragment skills-cli.md -->

<!-- @fragment java-maven.md -->

<!-- @fragment docker-cli.md -->

<!-- @fragment kubectl.md -->

<!-- @fragment helm.md -->

<!-- @fragment kafka-cli.md -->

<!-- @fragment bruno-cli.md -->

<!-- @fragment mcp-inspector-cli.md -->

<!-- @fragment runtime-tools-clis.md -->

<!-- @fragment renovate.md -->

<!-- @fragment related-tooling-not-installed.md -->

<!-- @fragment renovate-context7-required.md -->

<!-- @fragment languages-formats.md -->

<!-- @fragment gh-github-cli.md -->

<!-- @fragment github-packages-maven.md -->

## OpenCode

OpenCode is an agent CLI (and the base for Mammouth Code). For configuration of `opencode.json`, agents, skills, and MCP servers, see `context7-tools.md` and the lookup priority rules above.

Versions: do not assume the installed or latest version. Check the installed version with `opencode --version`, and always fetch the latest release from GitHub Releases via `gh api repos/anomalyco/opencode/releases/latest --jq '.tag_name'` (ctx7 does not track the CLI version). When version-specific behavior matters, also fetch the release notes via `gh api repos/anomalyco/opencode/releases/latest --jq '.body'` — note that online docs/ctx7 may describe a newer version than what is installed.

<!-- @fragment network-policy.md -->

## Startup checks

A plugin injects a `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, skills, sonar) into the system prompt at the start of the session. MCP server + curator reachability is shown live in the **MCP & Host Systems** sidebar box (`check-infra.sh`), not in this report (issue #234). When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->
