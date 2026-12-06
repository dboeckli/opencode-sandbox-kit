#!/bin/sh
# Start the sbx MCP curation proxy and repoint the agent's mcp-gateway entry at it.
#
# Usage: sbx-mcp-curator-start.sh <agent-key>
#   agent-key: opencode | opencode2 | claude | mammouth | vibe | pi
#              (selects the ask_mode from mcp-policy.json)
#
# Fail-open: if the proxy does not become healthy, the config is left untouched
# (the agent keeps talking to the gateway directly). Always exits 0 so a proxy
# problem never blocks the agent.
AGENT="${1:-default}"
PORT="${CURATOR_PORT:-7337}"
URL="http://127.0.0.1:${PORT}/mcp"
BIN=/home/agent/.local/bin/sbx-mcp-curator.mjs
POLICY=/home/agent/.config/sandbox-kit/mcp-policy.json
LOG=/home/agent/.config/sandbox-kit/mcp-curator.log

healthy() { curl -sf -m 1 "http://127.0.0.1:${PORT}/healthz" >/dev/null 2>&1; }

if ! healthy; then
	if [ -f "$BIN" ] && command -v node >/dev/null 2>&1; then
		nohup env CURATOR_AGENT="$AGENT" CURATOR_POLICY="$POLICY" CURATOR_PORT="$PORT" \
			node "$BIN" >>"$LOG" 2>&1 &
	fi
	i=0
	while [ "$i" -lt 50 ]; do healthy && break; i=$((i + 1)); sleep 0.1; done
fi

if ! healthy; then
	echo "sbx-mcp-curator: not healthy, leaving gateway config untouched (see $LOG)" >&2
	exit 0
fi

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
exit 0
