# Contributing

_Kurz auf Deutsch:_ Beiträge sind willkommen. Bitte **zuerst ein Issue** öffnen oder abstimmen und **zuweisen** lassen, **AI-Nutzung offenlegen**, **ein Thema pro PR** und die Regeln in [`AGENTS.md`](AGENTS.md) befolgen. Details unten (English).

Thanks for your interest in **opencode-sandbox-kit**! This repository provides sandbox kits for several coding agents (OpenCode, OpenCode 2, Claude Code, Mammouth, Mistral Vibe, Pi). Please read this guide — and [`AGENTS.md`](AGENTS.md), which contains the hard rules used inside the sandboxes — before opening a PR.

## Before you start: issue first

- **Open or find an issue** and discuss it first.
- Wait for a maintainer to **assign** the issue to you (or add the `status: accepted` label) before opening a PR.
- **PRs without a linked, accepted/assigned issue** are triaged by our `pr-issue-first` workflow (label `needs-issue` + comment) and may be **closed** after a grace period.
- **Bot PRs** (Renovate, Dependabot) are exempt from that grace period. Renovate PRs are wired to the open **Dependency Dashboard** issue via a non-closing `Refs #<number>` — never `Closes/Fixes #<number>`, because merging a Renovate PR must not close the dashboard issue.

## AI-assisted / automated contributions

AI-assisted contributions are welcome **if** they are deliberate and reviewable:

- **Disclose** AI assistance — one line in the PR description is enough.
- **One topic per PR**, small and focused. **No bulk / "drive-by" PRs** across many files, and no automated mass-submissions.
- Provide **evidence**: reproduction steps, the commands you ran and their output.
- Follow the repository rules (see [`AGENTS.md`](AGENTS.md)): work on a `feature/*` branch, never push to `master`, and don't add AI-attribution/co-author trailers (git hooks enforce this).
- Maintainers may **close unsolicited or obviously automated PRs without review**.

## Branch & commit conventions

- Branch name: `feature/<issue-number>-<short-text>` (max. 4 words), e.g. `feature/66-github-packages-maven`.
- Commits: [Conventional Commits](https://www.conventionalcommits.org/) (`type(scope): summary`) with a **mandatory `Refs: #<issue-number>` footer** (e.g. `Refs: #123`); `.githooks/commit-msg` rejects commits without it.
- Never commit secrets or keys.

## Pull requests

- Use the pull request template checklist.
- Link the issue with `Fixes #<number>`.
- Keep the diff focused; update docs/tests when behavior changes.

## `good first issue`

The `good first issue` label is for newcomers to get started — not for automated agents to "farm". If you are an automated contributor, please don't target these.

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](.github/CODE_OF_CONDUCT.md). By participating you agree to uphold it.
