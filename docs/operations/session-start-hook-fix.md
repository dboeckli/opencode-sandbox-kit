# SessionStart hook / statusLine: Why `managed-settings.json`?

> **Note issue #254:** Since the migration to `docker.io/sbx/shell-docker-image`, the base no longer
> overwrites `~/.claude/settings.json` at startup. The `managed-settings.json` files remain the right
> place for hooks/`statusLine` anyway (highest precedence, independent of user settings merging) — the
> historical template overwrite below is only background now.

## Problem

The `claude-code-docker` template overwrites `~/.claude/settings.json` at the start of every
session — among other things with `apiKeyHelper`, `defaultMode: bypassPermissions` and a default model
(Opus 5). Custom settings (model, MCP servers, permissions) must therefore be re-applied after every
template overwrite. The merge sets, among other things, `defaultMode: default` — the kit no longer
uses `bypassPermissions` so that `permissions.ask` (K8s write/exec tools) takes effect.

## Race condition

For most kit fields, the settings merge is sufficient (merge `settings.kit.json`
into `~/.claude/settings.json`; in the claude-v3 agent kit the `claude-entrypoint` does this
**before** the CLI start, in the v2 mixin it was a `setup.startup` hook). **Hooks and `statusLine`
are not sufficient with this**: the merge is asynchronous to session start, the hooks would only take
effect from the next session or sometimes not at all — unreliable and not template-safe.

## Solution

Hooks + `statusLine` belong in **`managed-settings.json`** under `/etc/claude-code/`:

- Highest precedence — is not overwritten by the template.
- Is written during the image build (`write-managed-settings.sh` in the claude-v3 agent kit) and exists
  already at the first session start, before the template overwrite can take place.

```json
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
```

## Consequences

- `claude-v3-agent/files/home/.claude/settings.json` and `settings.kit.json` deliberately carry **no**
  `hooks`/`statusLine` anymore — they live exclusively in the `/etc/claude-code/managed-settings.json`.
- **SessionStart hook**: `~/.config/sandbox-kit/run-checks-hook.sh` — runs the
  sandbox checks and passes the report as a system message.
- **No PreToolUse guard anymore**: The former run-config guard has been removed; `execute_run_configuration` is
  canonically `ask` (see `permissions.yaml`).
- **statusLine**: `bash ~/.claude/statusline.sh` — shows model, context tokens, cost,
  changed lines and session duration.

This avoids double firing: Because user `settings.json` and `settings.kit.json` contain
no `hooks`/`statusLine`, there is only the one definition in `managed-settings.json`.
