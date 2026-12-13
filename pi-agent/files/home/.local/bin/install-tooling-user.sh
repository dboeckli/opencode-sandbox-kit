#!/usr/bin/env bash
set -euo pipefail

# Shared agent-user tooling installation (uid 1000). Single source of truth for the
# `user: "1000"` `setup.install` steps that the kit specs reference.
#
# The script is bundled into the sandbox via files/home/.local/bin/ (all six kits) and
# executed by `setup.install` with user "1000" (~ = /home/agent). It must stay
# identical in all kits — edit one copy, then `cp` it to the others
# (`local-test-kits.py` fails on drift). The Matt-Pocock pin is bumped in all
# copies together.

export PATH="/usr/local/share/npm-global/bin:/usr/local/bin:/usr/bin:/bin:${PATH}"

# --- git: global commit-msg hook (strip co-authoring / AI attribution) ---
# The hook is bundled at ~/.config/git/hooks/commit-msg; make it the global hooks
# dir so agent-created commits are sanitized in every repo of the sandbox.
HOOKDIR="${HOME}/.config/git/hooks"
if [ -d "${HOOKDIR}" ]; then
	chmod +x "${HOOKDIR}/commit-msg" 2>/dev/null || true
	git config --global core.hooksPath "${HOOKDIR}"
fi

# --- Matt Pocock skills (mattpocock/skills, "grill skills") → ~/.agents/skills ---
# Komplettes Repo, gepinnt auf den Release-Tag v1.3.2 (Drift-/Update-Check
# check_mattpocock_skills_update in local-test-kits.py). --all = alle Skills +
# alle Agenten (Symlinks u.a. ~/.claude/skills, ~/.vibe/skills). Eigener Guard,
# damit vorgebackene Images ohne den Pin beim Start nachinstallieren.
# git >= 2.53 blockt simple-gits Credential-include beim Clone ohne
# include.allowUnsafeInclude → per Env nur für diesen Aufruf freischalten.
if [ -d "${HOME}/.agents/skills/grilling" ]; then
	echo "mattpocock skills: bereits installiert, überspringe"
else
	GIT_CONFIG_COUNT=1 \
	GIT_CONFIG_KEY_0=include.allowUnsafeInclude \
	GIT_CONFIG_VALUE_0=true \
		/usr/local/share/npm-global/bin/skills add -g -y --all \
		"https://github.com/mattpocock/skills.git#v1.3.2"
fi

# Idempotenz-Guard: bereits vollständig provisioniert (vorgebackenes Custom-Template-Image)
# → kein Netzwerk-Refetch (skills/clone) beim Sandbox-Start.
if [ -d "${HOME}/.agents/skills" ] && [ -n "$(ls -A "${HOME}/.agents/skills" 2>/dev/null)" ] \
  && [ -d "${HOME}/docs/repsy-docs/.git" ] && [ -x "${HOME}/.claude/statusline.sh" ]; then
  echo "install-tooling-user: bereits provisioniert, überspringe"
  exit 0
fi

# --- skills (vercel-labs) → ~/.agents/skills ---
/usr/local/share/npm-global/bin/skills add -g -y --all https://github.com/dboeckli/ai-agent-skills.git

# --- Claude Code statusline ---
git clone --depth 1 https://github.com/dboeckli/ai-agent-skills.git /tmp/ai-agent-skills
mkdir -p ~/.claude
cp /tmp/ai-agent-skills/scripts/statusline.sh ~/.claude/statusline.sh
chmod +x ~/.claude/statusline.sh
rm -rf /tmp/ai-agent-skills

# --- Repsy docs (offline reference) → ~/docs/repsy-docs ---
# Shallow clone of the Hugo markdown source (content/), no theme submodule needed.
# Idempotent: existing checkout is fast-forwarded on re-install (e.g. `sbx kit add`).
if [ -d ~/docs/repsy-docs/.git ]; then
  git -C ~/docs/repsy-docs pull --ff-only --quiet
else
  mkdir -p ~/docs
  git clone --depth 1 --single-branch https://github.com/repsyio/repsy-docs.git ~/docs/repsy-docs
fi
