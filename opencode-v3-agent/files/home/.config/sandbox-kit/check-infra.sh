#!/usr/bin/env bash
# MCP servers reachability for the TUI sidebar "MCP & Host Systems" box.
#
# First line of truth: ~/.local/bin/mcp-check.sh (OK/FAIL per MCP server,
# bounded timeouts, never hangs). On top of that, one extra lightweight MCP
# handshake fetches the gateway tool list and mcp-tool-counts.py enriches the
# four MCP tokens with per-server counters:
#
#   mcp-gateway:OK:<allow>:<ask>:<total>   (all servers)
#   mcp-idea:OK:<allow>:<ask>:<total>
#   mcp-k8s:OK:<allow>:<ask>:<total>
#   mcp-docker:OK:<allow>:<ask>:<total>
#   mcp-client:OK                          (unchanged)
#
# The counts are computed from the agent permission config (generated from
# permissions.yaml): allow = usable without a prompt, ask = on-the-fly approval
# (Vibe/Pi would deny these), total = all tools of that server.
# set +e: a failure of the enrichment must never abort the reachability report.
set +e

MCP_URL="http://mcp-gateway.docker.internal/mcp"
CFG="$HOME/.config/opencode/opencode.jsonc"
HELPER="$HOME/.config/sandbox-kit/mcp-tool-counts.py"

base="$(bash "$HOME/.local/bin/mcp-check.sh")"

out=""
if [ -f "$CFG" ] && [ -f "$HELPER" ]; then
  hdr=$(mktemp)
  curl -s -D "$hdr" -m 3 -o /dev/null -X POST "$MCP_URL" \
    -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
    -H 'Authorization: Bearer proxy-managed' \
    -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"sandbox-kit-counts","version":"1"}}}' 2>/dev/null
  sid=$(awk 'tolower($1)=="mcp-session-id:"{print $2}' "$hdr" 2>/dev/null | tr -d '\r')
  rm -f "$hdr"

  if [ -n "$sid" ]; then
    curl -s -m 3 -o /dev/null -X POST "$MCP_URL" \
      -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
      -H 'Authorization: Bearer proxy-managed' -H "mcp-session-id: $sid" \
      -d '{"jsonrpc":"2.0","method":"notifications/initialized"}' 2>/dev/null
    tools=$(curl -s -m 3 -X POST "$MCP_URL" \
      -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
      -H 'Authorization: Bearer proxy-managed' -H "mcp-session-id: $sid" \
      -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' 2>/dev/null)
    if [ -n "$tools" ]; then
      out=$(printf '%s' "$tools" | python3 "$HELPER" "$CFG" "$base" 2>/dev/null)
    fi
    curl -s -m 2 -o /dev/null -X DELETE "$MCP_URL" -H "mcp-session-id: $sid" 2>/dev/null
  fi
fi

printf '%s\n' "${out:-$base}"
