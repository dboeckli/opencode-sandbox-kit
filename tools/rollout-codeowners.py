#!/usr/bin/env python3
"""Roll out ``.github/CODEOWNERS`` across dboeckli repositories.

CODEOWNERS is review routing only; it is *enforced* via branch protection
(``require_code_owner_review``). GitHub has no org-wide CODEOWNERS, so the file
must exist per repository. This script creates it idempotently and opens a pull
request per repository (never pushes directly to the default branch).

Modes (dry-run is the default):

    python tools/rollout-codeowners.py --repos dboeckli/a,dboeckli/b
    python tools/rollout-codeowners.py --repos a,b --apply
    python tools/rollout-codeowners.py --all --apply
    python tools/rollout-codeowners.py --all --limit 500 --dry-run

Per repository it:
  1. skips archived repos and repos that already have a CODEOWNERS file
     (in any valid location: ``.github/CODEOWNERS``, ``CODEOWNERS``,
     ``docs/CODEOWNERS``) — existing files are never overwritten;
  2. creates ``chore/codeowners`` from the default branch;
  3. commits ``.github/CODEOWNERS`` with ``* @dboeckli`` on that branch;
  4. opens a PR against the default branch (skips if one is already open).

Requires the ``gh`` CLI (authenticated; in the sandbox the proxy injects
credentials). ``--all`` uses ``gh repo list`` and excludes forks/archived repos.
"""

from __future__ import annotations

import argparse
import base64
import json
import subprocess
import sys

DEFAULT_OWNER = "dboeckli"
DEFAULT_CODEOWNER = "@dboeckli"
FILE_PATH = ".github/CODEOWNERS"
# GitHub accepts CODEOWNERS at any of these locations; check all for idempotency.
VALID_LOCATIONS = (".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS")
DEFAULT_BRANCH = "chore/codeowners"
COMMIT_MESSAGE = "chore: add CODEOWNERS"
PR_TITLE = "chore: add CODEOWNERS"
PR_BODY = (
    "Adds `.github/CODEOWNERS` with `* @dboeckli` (review routing).\n\n"
    "Enforcement happens via the branch ruleset (`require_code_owner_review`).\n"
    "Rolled out with `tools/rollout-codeowners.py` from "
    "dboeckli/opencode-sandbox-kit."
)


class GhError(RuntimeError):
    pass


def gh(*args: str) -> str:
    """Run ``gh`` and return stdout; raise GhError on failure."""
    proc = subprocess.run(
        ["gh", *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        raise GhError((proc.stderr or proc.stdout).strip())
    return proc.stdout


def gh_json(*args: str):
    return json.loads(gh(*args))


def gh_get_optional(path: str):
    """Return parsed JSON for a GET, or None if the resource is missing (404)."""
    proc = subprocess.run(
        ["gh", "api", path],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode == 0:
        return json.loads(proc.stdout)
    stderr = (proc.stderr or proc.stdout)
    if "Not Found" in stderr or "404" in stderr:
        return None
    raise GhError(stderr.strip())


def normalise(repo: str, owner: str) -> str:
    return repo if "/" in repo else f"{owner}/{repo}"


def inventory(owner: str, limit: int) -> list[str]:
    data = gh_json(
        "repo", "list", owner,
        "--limit", str(limit),
        "--json", "name,isArchived,isFork",
    )
    return [
        f"{owner}/{r['name']}"
        for r in data
        if not r["isArchived"] and not r["isFork"]
    ]


def existing_codeowners(repo: str, ref: str) -> list[str]:
    found = []
    for path in VALID_LOCATIONS:
        if gh_get_optional(f"repos/{repo}/contents/{path}?ref={ref}") is not None:
            found.append(path)
    return found


def branch_sha(repo: str, branch: str) -> str | None:
    data = gh_get_optional(f"repos/{repo}/git/ref/heads/{branch}")
    return None if data is None else data["object"]["sha"]


def open_pr(repo: str, head: str) -> dict | None:
    data = gh_json(
        "pr", "list", "--repo", repo,
        "--head", head, "--state", "open",
        "--json", "number,url",
    )
    return data[0] if data else None


def plan_repo(repo: str, codeowner: str, branch: str, applies: bool) -> str:
    info = gh_get_optional(f"repos/{repo}")
    if info is None:
        return f"skip {repo}: not found / no access"
    if info.get("archived"):
        return f"skip {repo}: archived"
    default = info["default_branch"]

    existing = existing_codeowners(repo, default)
    if existing:
        return f"skip {repo}: CODEOWNERS already present ({', '.join(existing)})"

    content = (
        "# Default code owners — used by branch protection "
        "(`require_code_owner_review`).\n"
        "# Docs: https://docs.github.com/repos/managing-code/codeowners\n"
        f"* {codeowner}\n"
    )

    if not applies:
        return (
            f"would create {FILE_PATH} on branch '{branch}' from '{default}' "
            f"and open a PR ({repo})"
        )

    if branch_sha(repo, branch) is not None:
        return f"skip {repo}: branch '{branch}' already exists (resolve manually)"

    base_sha = branch_sha(repo, default)
    gh(
        "api", "-X", "POST", f"repos/{repo}/git/refs",
        "-f", f"ref=refs/heads/{branch}",
        "-f", f"sha={base_sha}",
    )
    gh(
        "api", "-X", "PUT", f"repos/{repo}/contents/{FILE_PATH}",
        "-f", f"message={COMMIT_MESSAGE}",
        "-f", f"content={base64.b64encode(content.encode()).decode()}",
        "-f", f"branch={branch}",
    )

    pr = open_pr(repo, branch)
    if pr is not None:
        return f"ok {repo}: CODEOWNERS committed on '{branch}', PR already open: {pr['url']}"

    created = gh_json(
        "api", "-X", "POST", f"repos/{repo}/pulls",
        "-f", f"title={PR_TITLE}",
        "-f", f"head={branch}",
        "-f", f"base={default}",
        "-f", f"body={PR_BODY}",
    )
    return f"ok {repo}: CODEOWNERS committed on '{branch}', PR opened: {created['html_url']}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--repos",
        help="comma-separated owner/name (a bare name uses --owner)",
    )
    parser.add_argument("--all", action="store_true", help="inventory all active repos")
    parser.add_argument("--owner", default=DEFAULT_OWNER, help="owner for --all / bare names")
    parser.add_argument("--codeowner", default=DEFAULT_CODEOWNER, help="CODEOWNERS entry")
    parser.add_argument("--branch", default=DEFAULT_BRANCH, help="rollout branch name")
    parser.add_argument("--limit", type=int, default=1000, help="--all inventory limit")
    parser.add_argument(
        "--apply", action="store_true",
        help="create branches/commits/PRs (default: dry-run)",
    )
    args = parser.parse_args()

    if not args.repos and not args.all:
        parser.error("provide --repos or --all")

    repos: list[str] = []
    if args.repos:
        repos = [normalise(r.strip(), args.owner) for r in args.repos.split(",") if r.strip()]
    if args.all:
        repos.extend(inventory(args.owner, args.limit))
    # de-duplicate, preserve order
    repos = list(dict.fromkeys(repos))

    mode = "APPLY" if args.apply else "DRY-RUN"
    print(f"{mode}: {len(repos)} repo(s); branch='{args.branch}', codeowner={args.codeowner}\n")

    failed = 0
    for repo in repos:
        try:
            print(plan_repo(repo, args.codeowner, args.branch, args.apply))
        except GhError as exc:
            failed += 1
            print(f"error {repo}: {exc}")

    if not args.apply:
        print("\nDry-run only — pass --apply to create branches/commits/PRs.")
    if failed:
        print(f"\n{failed} repo(s) failed.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
