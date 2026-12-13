#!/usr/bin/env bash
# MCP servers reachability for the TUI sidebar "MCP & Host Systems" box.
#
# First line of truth: ~/.local/bin/mcp-check.sh (OK/FAIL per MCP server,
# bounded timeouts, never hangs). The four MCP tokens are then enriched with the
# CURATED per-server counters from the runtime policy (Issue #378) — no gateway
# handshake needed, so the box is fast and shows what the agent actually sees:
#
#   mcp-gateway:OK:<allow>:<ask>:<total>:<lazy>   (all servers, aggregated)
#   mcp-idea:OK:<allow>:<ask>:<total>:<lazy>
#   mcp-k8s:OK:<allow>:<ask>:<total>:<lazy>
#   mcp-docker:OK:<allow>:<ask>:<total>:<lazy>
#   mcp-browser:OK:<allow>:<ask>:<total>:<lazy>
#   mcp-client:OK                                  (unchanged)
#
# allow/ask/total = tools advertised by default (allow = usable without a
# prompt, ask = on-the-fly approval; Vibe/Pi would deny these). lazy = tools
# available on demand via curator_enable_group (not in the model's tool list yet). The
# counts come from ~/.config/sandbox-kit/mcp-policy.json, generated from
# permissions.yaml.
#
# set +e: a failure of the enrichment must never abort the reachability report.
set +e

POLICY="$HOME/.config/sandbox-kit/mcp-policy.json"
HELPER="$HOME/.config/sandbox-kit/mcp-tool-counts.py"

base="$(bash "$HOME/.local/bin/mcp-check.sh")"

out=""
if [ -f "$POLICY" ] && [ -f "$HELPER" ]; then
  out=$(python3 "$HELPER" "$POLICY" "$base" 2>/dev/null)
fi

printf '%s\n' "${out:-$base}"
