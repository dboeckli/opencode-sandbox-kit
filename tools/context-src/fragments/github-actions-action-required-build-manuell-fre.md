## GitHub Actions: `action_required` — approve build manually (mandatory)

If a CI run after a push/PR ends with **`action_required`** (typically: no job started, PR status
"Expected — Waiting" or `BLOCKED`), this is usually due to the **manual approval requirement for
changed pipelines** (`.github/workflows/*.yml` was changed in the branch/PR). **Point the developer
to manually approve the build in the GitHub UI** (Actions tab → run → "Review" /
Approve) and wait for the approval. **No workarounds** to bypass approval: no
closing/reopening the PR, no rerun via the API, no force-push/empty commit.

<!-- sandbox-tools -->
This sandbox is provisioned by the opencode-sandbox-kit. The following tools are installed and available:
