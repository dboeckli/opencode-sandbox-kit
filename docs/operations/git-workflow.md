# Git Workflow and Branches


- **Renovate/Dependabot branches** (`renovate/…`, `dependabot/…`) are the exception to rule 2: do not rename, do not delete, do not push directly to them. If changes to such a PR are intended, create a separate `feature/…` branch and open a separate PR.
- **Push:** Every `git push` — even to a feature branch — only after prior, explicit approval (per push, not blanket). Even if commits/pushes were approved previously, never push directly to `master`/`main`; the only exception is if the user explicitly requests it **in the same instruction**. Force-push and `git push --no-verify` likewise only on explicit instruction; present the diff before pushing (rule 1).
- **Hooks (mechanically enforced):** `.githooks/pre-push` blocks direct pushes to `master`/`main`, branch names outside `feature/*`/`dependabot/*`/`renovate/*` (exception `development` only for `apifirst-sb`) and co-authoring/AI attribution trailers in outgoing commits; `.githooks/commit-msg` strips AI-attribution trailers when committing and requires a `Refs: #<issue-number>` footer. Enable per clone with `git config core.hooksPath .githooks` (the kit repo's `.git/config` does this). In the sandbox, `install-tooling-user.sh` additionally installs the kit `commit-msg` hook globally under `~/.config/git/hooks` for all repos; `pre-push` is active only in repos that enable `.githooks`.
- **Git identity:** All six descriptors declare `com.docker.sandbox/git-identity@1` (`optional: true`): sbx adopts `user.name`/`user.email` from the host Git config as global Git defaults (only these two values, the source is not exposed into the sandbox; repo-local config takes precedence; cloud skipped). No `~/.gitconfig` mount, no identity in the kit.
- **Not enforceable via hook:** User approval (rule 3) and diff review (rule 1) remain manual obligations.

### Feature branch with GitHub issue (additional rule)

If a GitHub issue belongs to a feature branch, the following additionally applies:

- **Naming convention:** `feature/<issue-number>-<short-text>` — issue number directly after `feature/`, then a
  dash, then a short text with **at most 4 words** (e.g. `feature/66-github-packages-maven`).
- **Wiring:** The branch is linked in the issue (field "Development"/Linked Branches). The cleanest way is to create
  the branch **directly via the GitHub GraphQL mutation `createLinkedBranch`** (`issueId` + `oid` = base SHA +
  `name`) — it creates and links the branch in one step. Alternatively `gh issue develop <number> --name <branch>`.
  **Do not** create it beforehand via REST/Git: `createLinkedBranch` only links freshly created branches, otherwise
  linking fails (`linkedBranch: null`).

## GitHub Actions: `action_required` — manually approve the build (mandatory)

If a CI run ends after a push/PR with **`action_required`** (typically: no job started, PR status
"Expected — Waiting" or `BLOCKED`), this is usually due to the **manual approval requirement for changed pipelines**
(`.github/workflows/*.yml` was changed in the branch/PR). **Point the developer to manually approve the build in the GitHub UI**
(Actions tab → Run → "Review" / Approve) and wait for approval. **No workarounds** to bypass approval: no
close/reopen of the PR, no rerun via the API, no force-push/empty commit.
