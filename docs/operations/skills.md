# Skills


During the image build (Dockerfile, user 1000), two skill bundles are installed to `~/.agents/skills/`
(`skills add -g -y …`; the CLI also creates symlinks in the agent directories, among others
`~/.claude/skills/` and `~/.vibe/skills/`).

### Matt Pocock ([mattpocock/skills](https://github.com/mattpocock/skills), "grill skills")

Complete repo, **pinned to release tag `v1.3.2`** (`skills add -g -y --all '…#v1.3.2'`; update/pin check
`check_mattpocock_skills_update` in `local-test-kits.py`). Contains 38 skills, including:

- **grilling** — interview rounds (design tree) for sharpening plans/decisions
- **grill-me** — wrapper around `grilling` (without repo context)
- **grill-with-docs** — `grilling` + `domain-modeling`, creating ADR/glossary in the process
- **domain-modeling** — domain model/`GLOSSARY.md`/ADR
- **tdd**, **diagnosing-bugs**, **code-review**, **pr**, **research**, **retro**
- **to-spec**/**to-tickets**, **implement**/**implement-spec**, **prototype**, **triage**, **wayfinder**
- **ask-matt** (router), **writing-for-agents**, **setup-matt-pocock-skills**
- plus `in-progress/` and `misc/` skills (complete repo; some course-/TS-specific)

Note: The `skills` CLI and OpenCode have **no** native grouping/namespacing. `skills ls -g` shows
per skill only the `Source` (`mattpocock/skills` vs. `dboeckli/ai-agent-skills`); `--rename` prefixes would break
the internal skill calls (e.g. `grill-me`→`grilling`).

### My skills ([dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills))

- **camel-matrix** — Camel Spring Boot compatibility matrix
- **cc-best-practices** — Claude Code best practices
- **cron-schedule-planner** — GitHub Actions cron schedules: overview, collisions, redistribution
- **project-references** — reference project search
- **skill-best-practices** — SKILL.md writing guide

**Skill bundle instead of agent plugin (deliberate):** As with Superpowers previously, no agent plugin/hook is
used — the skills are loaded on demand via the `skill` tool. This avoids competing
instructions with the kit rules (feature branch requirement, no auto-commit, `target/review` diff,
MCP permission policy from `permissions.yaml`); **in case of conflict, the kit rules apply**. The Pocock pin
is not moved via `skills update`, but via the tag in the install script (the validate check reports a
newer release).

The installation runs during the image build via `opencode-v3-agent/files/home/.local/bin/install-tooling-user.sh` (all
kit copies, drift check) with its own guard (`~/.agents/skills/grilling`), so that rebuilt images pick up the pinned tag;
`github.com` is in the network allowlist. The e2e check
(`local-test-kits.py`) checks `grilling`/`grill-me`/`grill-with-docs` as well as `domain-modeling`.
