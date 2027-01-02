## Hard rules (always follow)

1. **Diff review:** After changes, create **only** `target/review/changes.patch` (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) and open this file in IntelliJ (`mcp-gateway_open_file_in_editor`) — do not open individual files.
2. **Feature branch:** Before every change, create a branch `feature/<short-text>` (with issue: `feature/<number>-<max-4-words>`); never commit or push directly to `master`/`main`.
3. **No auto-commit/push:** `git commit`, `git push`, and PR creation only after explicit user consent; have the diff approved before a push.
