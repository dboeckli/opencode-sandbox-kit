## Git commits (confirmation required)

**Never make commits unprompted**: run `git commit`, `git push`, PR creation, and similar Git operations only with explicit user consent. Otherwise leave changes as they are and ask the user at the end whether a commit should be created.

## Feature Branches (mandatory)

For **every change** in a Git repository, always **create a feature branch first** (if one does not
already exist) whose name starts with `feature/` (e.g. `feature/my-feature`). Committing directly to `master`/`main`
is not allowed. After changes, ask the user whether to commit, push, and create a PR (see below).

This only applies to branches that **the agent itself creates**. Branches created by **Renovate** (`renovate/…`) or
**Dependabot** (`dependabot/…`) are the **exception**: do not rename, do not delete, do not push directly
to them. If changes are to be made on such a PR, create your own `feature/…` branch and
create a separate PR.

### No push to `master`/`main` (mandatory)

The agent **never** pushes directly to `master`/`main` — not even if commits/pushes were previously approved in general. The only exception: the user requests the push to `master`/`main` **explicitly** in the same instruction (e.g. "push to master"). The default is always the feature branch + asking for a PR.

### No push without prior confirmation (mandatory)

Every `git push` — even to a feature branch — happens **only after prior, explicit user consent** (per push, not blanket for the session). After the commit, ask the user whether to push; without an answer, no push. Force-push and `git push --no-verify` also require consent.

**Before every push the diff is presented**: create a patch (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) and open it in IntelliJ with `{{MCP_PREFIX}}open_file_in_editor` (or output `git diff`). Only after approval of the diff is it pushed.

### Feature branch with GitHub issue (additional rule)

If a GitHub issue belongs to a feature branch, the following also applies:

- **Naming convention:** `feature/<issue-number>-<short-text>` — issue number directly after `feature/`, then a
  dash, then a short text with **at most 4 words** (e.g. `feature/66-github-packages-maven`).
- **Linking:** The branch is linked in the issue (field "Development"/Linked Branches). The cleanest way is to create
  the branch **directly via the GitHub GraphQL mutation `createLinkedBranch`** (`issueId` + `oid` = base SHA +
  `name`) — it creates and links the branch in one step. Alternatively `gh issue develop <number> --name <branch>`.
  Do **not** create it beforehand via REST/Git: `createLinkedBranch` only links freshly created branches, otherwise
  the link fails (`linkedBranch: null`).

## GitHub Actions: `action_required` — approve build manually (mandatory)

If a CI run after a push/PR ends with **`action_required`** (typically: no job started, PR status
"Expected — Waiting" or `BLOCKED`), this is usually due to the **manual approval requirement for
changed pipelines** (`.github/workflows/*.yml` was changed in the branch/PR). **Point the developer
to manually approve the build in the GitHub UI** (Actions tab → run → "Review" /
Approve) and wait for the approval. **No workarounds** to bypass approval: no
closing/reopening the PR, no rerun via the API, no force-push/empty commit.
