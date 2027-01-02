## Hard rules (always follow)

1. **Diff review:** After changes, create **only** `target/review/changes.patch` (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) and open this file in IntelliJ (`{{MCP_PREFIX}}open_file_in_editor`) — do not open individual files.
2. **Feature branch:** Before every change, create a branch `feature/<short-text>` (with issue: `feature/<number>-<max-4-words>`); never commit or push directly to `master`/`main`.
3. **No auto-commit/push:** `git commit`, `git push`, and PR creation only after explicit user consent; have the diff approved before a push.

## Matt-Pocock skills: project configuration

The Matt-Pocock skills (`grilling`, `triage`, `to-spec`, `to-tickets`, `implement`, …) are installed in the kit; their project configuration lives in the workspace (project repo), not in the kit:
- When working in the project, check: `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md` as well as `GLOSSARY.md` / `docs/adr/`.
- **Present:** read and follow them (issue tracker commands, triage label mapping, domain vocabulary/ADRs).
- **Missing:** do not guess and **do not create, modify, or commit any files in the project workspace** — point out the missing setup; run `setup-matt-pocock-skills` only on explicit user request (the generated files are project docs and must deliberately be placed under source control there).
- On conflict, the kit hard rules take precedence; the project setup only supplements them.
