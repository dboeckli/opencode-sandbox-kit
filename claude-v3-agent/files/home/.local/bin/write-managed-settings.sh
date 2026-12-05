#!/usr/bin/env bash
set -euo pipefail

# Write Claude Code managed-settings.json to /etc/claude-code (root). Highest-precedence
# settings the template does not overwrite at session start: statusLine + SessionStart
# (run-checks) hooks, so they are always configured.
#
# Baked into the claude-v3-agent image (executed at image build as root);
# bundled via files/home/.local/bin/.

mkdir -p /etc/claude-code
cat > /etc/claude-code/managed-settings.json <<'EOF'
{
  "statusLine": {
    "type": "command",
    "command": "bash ~/.claude/statusline.sh"
  },
  "hooks": {
    "SessionStart": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "bash ~/.config/sandbox-kit/run-checks-hook.sh"
          }
        ]
      }
    ]
  }
}
EOF
