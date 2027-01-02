<!-- sandbox-kit: hard rules (always loaded) -->

## Hard rules (always follow)

1. **Diff review:** After changes, **only** create `target/review/changes.patch` (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) and open this file in IntelliJ (`mcp__mcp-gateway__open_file_in_editor`) — do not open individual files.
2. **Feature branch:** Before every change, create a branch `feature/<short-text>` (with issue: `feature/<number>-<max-4-words>`); never commit or push directly to `master`/`main`.
3. **No auto-commit/-push:** `git commit`, `git push`, and PR creation only after explicit user approval; get the diff approved before a push.

Full sandbox/kit rules (environment, network policy, MCP whitelist, auth, tooling) are in `/usr/share/sandbox/kit/claude-v3-agent/context.md` — read them first for non-trivial tasks.

## Matt-Pocock skills: project configuration

Check in the workspace whether `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md` and `docs/agents/domain.md` exist:
- **Present:** read and follow them for the skills (`triage`, `to-spec`, `to-tickets`, `implement`, …); use the issue tracker, triage labels, `GLOSSARY.md` and `docs/adr/` from the project.
- **Missing:** do not guess and **do not create any files in the project workspace** — point out the missing setup; run `setup-matt-pocock-skills` only on explicit user request.
- On conflict, the kit hard rules above apply; the project setup only supplements them.

## IntelliJ MCP: project path

Always pass `projectPath`/project parameters in **Windows format** (`C:/development/projects/<projekt>`) — the IntelliJ MCP rejects Linux paths (`/c/development/...`). The error text lists the open projects; copy the path from there.

## MCP curation (lazy groups)

If a task needs a capability that is not in the default tools
(Kubernetes, Docker, debugger, DB/query, inspections, browser), **proactively** first call
`mcp__mcp-gateway__curator_search_tools` (which group?) and then `mcp__mcp-gateway__curator_enable_group` with the
group name, **before** you answer. The tools then appear via
`tools/list_changed` (no restart needed; applies to the session). With
`mcp__mcp-gateway__curator_disable_group` you release a group again; `mcp__mcp-gateway__curator_list_groups`
shows the state, `mcp__mcp-gateway__curator_explain_tool` explains why a tool is (not) available,
`mcp__mcp-gateway__curator_status` provides runtime diagnostics and `mcp__mcp-gateway__curator_refresh` reloads the
catalog. That way you reach lazy tools yourself — without the user having to trigger it separately.
