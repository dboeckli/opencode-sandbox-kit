#!/bin/sh
# Start the sbx MCP curation proxy and run the agent as a managed child.
#
# Usage: sbx-mcp-curator-start.sh <agent-key> <command> [args...]
#   agent-key: opencode | opencode2 | claude | mammouth | vibe | pi
#              (selects the ask_mode from mcp-policy.json)
#   command...: the agent CLI to run (e.g. `opencode`, `vibe --agent auto-approve`)
#
# Lifecycle (Issue #378): the proxy is started as a CHILD of this script and is
# stopped when the agent exits (and on TERM/INT). This prevents an orphaned
# `node` proxy from keeping the sandbox alive after the agent/TUI is closed.
#
# Fail-open: if the proxy does not become healthy, the config is left untouched
# (the agent keeps talking to the gateway directly); the agent still runs.
AGENT="${1:-default}"
[ "$#" -gt 0 ] && shift

PORT="${CURATOR_PORT:-7337}"
URL="http://127.0.0.1:${PORT}/mcp"
BIN=/home/agent/.local/bin/sbx-mcp-curator.mjs
POLICY=/home/agent/.config/sandbox-kit/mcp-policy.json
LOG=/home/agent/.config/sandbox-kit/mcp-curator.log

CURATOR_PID=""
cleanup() {
	if [ -n "$CURATOR_PID" ]; then
		kill "$CURATOR_PID" 2>/dev/null || true
	fi
}
trap cleanup EXIT
trap 'cleanup; exit 143' TERM INT

healthy() { curl -sf -m 1 "http://127.0.0.1:${PORT}/healthz" >/dev/null 2>&1; }

if ! healthy; then
	if [ -f "$BIN" ] && command -v node >/dev/null 2>&1; then
		env CURATOR_AGENT="$AGENT" CURATOR_POLICY="$POLICY" CURATOR_PORT="$PORT" \
			node "$BIN" >>"$LOG" 2>&1 &
		CURATOR_PID=$!
	fi
	i=0
	while [ "$i" -lt 50 ]; do healthy && break; i=$((i + 1)); sleep 0.1; done
fi

if healthy; then
	for cfg in \
		/home/agent/.config/opencode/opencode.jsonc \
		/home/agent/.config/opencode/opencode.json \
		/home/agent/.config/mammouth/opencode.jsonc \
		/home/agent/.vibe/config.toml \
		/home/agent/.pi/agent/mcp.json \
		/home/agent/.claude.json; do
		[ -f "$cfg" ] || continue
		sed -i "s#http://mcp-gateway\.docker\.internal/mcp#${URL}#g" "$cfg" 2>/dev/null || true
	done
else
	echo "sbx-mcp-curator: not healthy, leaving gateway config untouched (see $LOG)" >&2
fi

# No command given: just ensure the proxy is (re)started (legacy/manual use).
if [ "$#" -eq 0 ]; then
	trap - EXIT TERM INT
	exit 0
fi

# Run the agent in the foreground. On exit, `trap cleanup EXIT` stops the proxy,
# so no orphaned curator keeps the sandbox running.
"$@"
