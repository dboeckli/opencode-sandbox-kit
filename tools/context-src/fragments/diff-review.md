## Diff-Review in IntelliJ (mandatory)

After changes, open **only** the diff as a **patch file** in IntelliJ — the individual changed files
are no longer opened additionally (the MCP server has no diff tool; `{{MCP_PREFIX}}open_file_in_editor`
on a `.patch` file provides the diff view):

- Directory `target/review/` in the project (located under the gitignored `target/`).
- `mkdir -p target/review && git diff <base> > target/review/changes.patch` (`<base>` e.g. `master...HEAD`, otherwise `git diff`/`git diff HEAD`).
- Afterwards open **only** `target/review/changes.patch` with `{{MCP_PREFIX}}open_file_in_editor`.
