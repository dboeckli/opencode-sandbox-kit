## Skills CLI

`skills` (vercel-labs) manages reusable agent skills in `~/.agents/skills/` (auto-loaded):
- `skills ls` / `skills ls -g` — list installed skills
- `skills add <package>` — add a skill package (e.g. `skills add -g https://github.com/dboeckli/ai-agent-skills.git`)
- `skills remove [skills]` / `skills update` — remove / update skills

Installed skills (from [dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills)):
- **camel-matrix** — Camel/Spring Boot/CXF compatibility matrix via `camel-springboot-matrix.sh`
- **cc-best-practices** — effective Claude Code usage
- **cron-schedule-planner** — GitHub Actions cron schedule overview, collisions and redistribution across repos
- **project-references** — conventions from `~/projects/referenzen/`
- **skill-best-practices** — structuring SKILL.md files
