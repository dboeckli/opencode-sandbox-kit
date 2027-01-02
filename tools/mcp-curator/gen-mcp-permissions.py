#!/usr/bin/env python3
"""Generate the per-agent MCP permission configs from the canonical policy.

Single source of truth: ``permissions.yaml`` (agent-neutral tool globs).
Tool inventory: ``tools/mcp-curator/mcp-tools.json`` (sorted gateway tool names; refresh
with ``--snapshot``). Every agent gets the SAME effective permissions; only the
rendering differs (native permission block vs. explicit allow/ask/deny lists vs.
a hook allow-list that turns ``ask`` into ``deny`` for agents without a prompt).

Modes:
  --snapshot  query the sbx MCP gateway and rewrite tools/mcp-curator/mcp-tools.json
  --generate  rewrite the six agent configs + the deny report
  --check     fail (exit 1) if the checked-in files differ from a fresh render

The generator also writes ``docs/operations/mcp/permissions-report.md`` listing every tool
that is effectively ``deny`` — new tools that show up in the inventory land there
(and make ``--check`` fail), so a new tool never silently becomes reachable.
"""
from __future__ import annotations

import argparse
import fnmatch
import json
import os
import subprocess
import sys
import urllib.request

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.exit("PyYAML required: python3 -m pip install pyyaml")

PKG = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(PKG))
POLICY = os.path.join(PKG, "permissions.yaml")
INVENTORY = os.path.join(PKG, "mcp-tools.json")
REPORT = os.path.join(REPO, "docs", "operations", "mcp", "permissions-report.md")
CATALOG = os.path.join(PKG, "mcp-policy.json")
CURATOR_SRC = os.path.join(PKG, "curator.mjs")
START_SRC = os.path.join(PKG, "start.sh")
KITS = ("opencode-v3-agent", "opencode2-v3-agent", "claude-v3-agent",
        "mammouth-agent", "mistral-vibe-agent", "pi-agent")
KIT_CURATOR = "files/home/.local/bin/sbx-mcp-curator.mjs"
KIT_START = "files/home/.local/bin/sbx-mcp-curator-start.sh"
KIT_POLICY = "files/home/.config/sandbox-kit/mcp-policy.json"

OPENCODE_V3 = os.path.join(REPO, "opencode-v3-agent", "files", "home", ".config", "opencode", "opencode.jsonc")
MAMMOUTH = os.path.join(REPO, "mammouth-agent", "files", "home", ".config", "mammouth", "opencode.jsonc")
OPENCODE2 = os.path.join(REPO, "opencode2-v3-agent", "files", "home", ".config", "opencode", "opencode.jsonc")
CLAUDE_SETTINGS = os.path.join(REPO, "claude-v3-agent", "files", "home", ".claude", "settings.json")
CLAUDE_KIT = os.path.join(REPO, "claude-v3-agent", "files", "home", ".claude", "settings.kit.json")
VIBE_GUARD = os.path.join(REPO, "mistral-vibe-agent", "files", "home", ".config", "sandbox-kit", "vibe-mcp-guard.py")
PI_POLICY = os.path.join(REPO, "pi-agent", "files", "home", ".pi", "agent", "lib", "mcp-guard-policy.ts")

VIBE_BEGIN = "# >>> GENERATED ALLOW (tools/mcp-curator/gen-mcp-permissions.py) >>>"
VIBE_END = "# <<< GENERATED ALLOW <<<"
PI_BEGIN = "// >>> GENERATED ALLOW (tools/mcp-curator/gen-mcp-permissions.py) >>>"
PI_END = "// <<< GENERATED ALLOW <<<"

# Curator proxy meta-tools (see tools/mcp-curator/curator.mjs) are NOT part of the
# gateway tool inventory, so the inventory-based effect map misses them. The
# enumerated-list agents (Claude/Vibe/Pi) render from that map, so add them
# explicitly (effect from the policy rules) -> lazy-group lifecycle
# (enable/disable), discovery (search/list) and introspection (status/explain/
# refresh) stay callable on those agents too. Issue #230 extended the set.
CURATOR_META_TOOLS = (
    "curator_search_tools",
    "curator_enable_group",
    "curator_disable_group",
    "curator_status",
    "curator_list_groups",
    "curator_explain_tool",
    "curator_refresh",
)

K8S_PREFIXES = ("pods_", "namespaces_", "events_", "resources_", "nodes_", "helm_",
                "api_resources_", "projects_", "configuration_", "vm_", "tekton_",
                "kiali_", "netobserv_", "kcp_",
                # kubernetes-mcp-server 0.2.0 observability/korrel8r toolsets
                # (prefixed ones; the metrics/alert-management tools have no shared
                # prefix and are listed as exact names below)
                "korrel8r_", "loki_", "tempo_", "otelcol_",
                "get_alerts", "get_silences", "get_label_names", "get_label_values",
                "get_series", "list_metrics", "show_timeseries",
                "execute_instant_query", "execute_range_query",
                "list_alerts", "list_alert_rules", "preview_alert_rule",
                "create_alert_rule", "update_alert_rule", "delete_alert_rules",
                "create_silence", "update_silence", "delete_silence")


def server_of(tool: str) -> str:
    if tool.startswith("docker_"):
        return "Docker"
    if tool.startswith("browser_"):
        return "Browser"
    if tool.startswith(K8S_PREFIXES):
        return "Kubernetes"
    return "IntelliJ/IDE"


def _validate_patterns(policy: dict) -> None:
    """Guard against pattern constructs where Python fnmatch and the curator's
    globRe diverge (character classes: `[seq]`/`[!seq]`). None are used today;
    this fails fast if one is introduced (Issue #205)."""
    bad = []
    for rule in policy.get("rules", []):
        match = rule.get("match", "")
        if "[" in match or "]" in match:
            bad.append(f"rule match {match!r}")
    for name, group in policy.get("groups", {}).items():
        for match in group.get("match", []):
            if "[" in match or "]" in match:
                bad.append(f"group {name} match {match!r}")
    if bad:
        raise SystemExit(
            "MCP permission policy: character-class patterns are unsupported "
            "(Python fnmatch vs curator globRe diverge): " + "; ".join(bad)
        )


def load_policy() -> dict:
    with open(POLICY, encoding="utf-8") as f:
        policy = yaml.safe_load(f)
    _validate_patterns(policy)
    return policy


def load_inventory() -> list[str]:
    with open(INVENTORY, encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = data.get("tools", data)
    return sorted(set(data))


def effect_for(tool: str, policy: dict) -> str:
    effect = policy.get("default", "deny")
    for rule in policy["rules"]:
        if fnmatch.fnmatchcase(tool, rule["match"]):
            effect = rule["effect"]
    return effect


def effect_map(policy: dict, inventory: list[str]) -> dict[str, str]:
    return {tool: effect_for(tool, policy) for tool in inventory}


def prefix_rule(policy: dict, prefix: str) -> list[tuple[str, str]]:
    rules = []
    seen: dict[str, str] = {}
    for rule in policy["rules"]:
        key = prefix + rule["match"]
        if key in seen and seen[key] != rule["effect"]:
            raise SystemExit(
                f"MCP permission policy: duplicate match {key!r} with different effects "
                f"({seen[key]} vs {rule['effect']}) — last-match-wins would be ambiguous"
            )
        seen[key] = rule["effect"]
        rules.append((key, rule["effect"]))
    return rules


# --------------------------------------------------------------------------- #
# Curation catalog (proxy runtime policy; Issue #378)
# --------------------------------------------------------------------------- #
# Visibility is resolved in this order so that the broad `core` globs
# (get_*/list_*) never steal a tool that belongs to a narrower group. An
# effective `deny` is forced to `never`: a tool we refuse to run must not cost
# schema tokens either.
VIS_ORDER = ("never", "lazy", "default")


def group_of(tool: str, policy: dict) -> tuple[str | None, str]:
    for vis in VIS_ORDER:
        for name, group in policy.get("groups", {}).items():
            if group.get("visibility") != vis:
                continue
            if any(fnmatch.fnmatchcase(tool, pat) for pat in group.get("match", [])):
                return name, vis
    return None, "never"


def server_key(tool: str) -> str:
    """Map a tool to the TUI counter server bucket (idea/k8s/docker/browser)."""
    return {"Docker": "docker", "Kubernetes": "k8s", "Browser": "browser"}.get(server_of(tool), "idea")


def build_counts(resolved: dict) -> dict:
    """Per-server curation counts for the TUI (Issue #378).

    Visibility is the effective one (deny already folded to `never`):
    `default` = advertised now, `lazy` = available via curator_enable_group,
    `never` = hidden. `gateway` is the sum over all servers.
    """
    vis = ("default", "lazy", "never")
    servers = {k: {v: {"allow": 0, "ask": 0, "deny": 0, "total": 0} for v in vis}
               for k in ("idea", "k8s", "docker", "browser")}
    gateway = {v: {"allow": 0, "ask": 0, "deny": 0, "total": 0} for v in vis}
    for group in resolved.values():
        for tool in group["tools"]:
            bucket_vis = tool["visibility"]
            eff = tool["effect"]
            for bucket in (servers[server_key(tool["name"])][bucket_vis], gateway[bucket_vis]):
                bucket["total"] += 1
                if eff in bucket:
                    bucket[eff] += 1
    return {"servers": servers, "gateway": gateway}


def build_catalog(policy: dict, inventory: list[str]) -> dict:
    effects = effect_map(policy, inventory)
    # `groups`/`rules` are the raw matchers the proxy evaluates against the live
    # gateway tools/list (so brand-new gateway tools are classified too).
    # `resolved` is the expanded form used by the report / drift check.
    raw_groups = {name: {"visibility": group["visibility"],
                         "match": list(group.get("match", []))}
                  for name, group in policy.get("groups", {}).items()}
    resolved = {name: {"visibility": group["visibility"], "tools": []}
                for name, group in policy.get("groups", {}).items()}
    uncategorized = []
    for tool in inventory:
        name, vis = group_of(tool, policy)
        eff = effects[tool]
        eff_vis = "never" if eff == "deny" else vis
        if name is None:
            uncategorized.append(tool)
            continue
        resolved[name]["tools"].append({"name": tool, "effect": eff, "visibility": eff_vis})
    return {
        "version": policy.get("version", 1),
        "default": policy.get("default", "deny"),
        "ask_mode": policy.get("proxy", {}).get("ask_mode", {"default": "passthrough"}),
        "groups": raw_groups,
        "rules": [{"match": r["match"], "effect": r["effect"]} for r in policy.get("rules", [])],
        "resolved": resolved,
        "counts": build_counts(resolved),
        "uncategorized": sorted(uncategorized),
    }


def render_catalog(policy: dict, inventory: list[str]) -> str:
    return json.dumps(build_catalog(policy, inventory), indent=2, ensure_ascii=False) + "\n"


def render_runtime_policy(policy: dict, inventory: list[str]) -> str:
    # Shipped into every kit image. The proxy classifies the live gateway
    # tools/list against `groups`/`rules`, so the expanded `resolved` block is
    # only needed for the repo report and is dropped here.
    data = build_catalog(policy, inventory)
    data.pop("resolved", None)
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


# --------------------------------------------------------------------------- #
# Generic JSON/JSONC block replacement (splices one value, keeps comments).
# --------------------------------------------------------------------------- #
def _find_block(text: str, key_literal: str, open_ch: str, close_ch: str):
    if key_literal not in text:
        raise SystemExit(
            f"gen-mcp-permissions: key {key_literal} not found — the target config "
            "changed shape; adjust the renderer (Issue #205)"
        )
    start = text.index(key_literal)
    open_idx = text.index(open_ch, start)
    depth = 0
    in_str = False
    esc = False
    i = open_idx
    n = len(text)
    while i < n:
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        else:
            # Skip // line comments and /* */ block comments (JSONC) so that
            # braces/quotes inside comments don't corrupt the depth counting.
            if c == "/" and i + 1 < n and text[i + 1] == "/":
                nl = text.find("\n", i + 2)
                i = n if nl == -1 else nl
                continue
            if c == "/" and i + 1 < n and text[i + 1] == "*":
                end = text.find("*/", i + 2)
                i = n if end == -1 else end + 2
                continue
            if c == '"':
                in_str = True
            elif c == open_ch:
                depth += 1
            elif c == close_ch:
                depth -= 1
                if depth == 0:
                    return start, i + 1
        i += 1
    raise ValueError(f"unbalanced block after {key_literal}")


def replace_value(text: str, key_literal: str, open_ch: str, close_ch: str, value: str) -> str:
    start, end = _find_block(text, key_literal, open_ch, close_ch)
    line_start = text.rfind("\n", 0, start) + 1
    indent = " " * (start - line_start)
    value = value.replace("\n", "\n" + indent)
    return text[:start] + f"{key_literal}: {value}" + text[end:]


def render_array(items: list[dict], indent: str) -> str:
    inner = indent + "  "
    lines = ["["]
    for i, item in enumerate(items):
        comma = "," if i < len(items) - 1 else ""
        lines.append(inner + json.dumps(item, ensure_ascii=False) + comma)
    lines.append(indent + "]")
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
# Per-agent renderers
# --------------------------------------------------------------------------- #
def render_opencode(path: str, policy: dict) -> str:
    obj = {name: effect for name, effect in prefix_rule(policy, "mcp-gateway_")}
    text = open(path, encoding="utf-8").read()
    return replace_value(text, '"permission"', "{", "}", json.dumps(obj, indent=2, ensure_ascii=False))


def render_opencode2(path: str, policy: dict) -> str:
    items = [{"action": name, "resource": "*", "effect": effect}
             for name, effect in prefix_rule(policy, "mcp-gateway_")]
    text = open(path, encoding="utf-8").read()
    start, _ = _find_block(text, '"permissions"', "[", "]")
    line_start = text.rfind("\n", 0, start) + 1
    indent = " " * (start - line_start)
    return replace_value(text, '"permissions"', "[", "]", render_array(items, indent))


def render_claude(path: str, effects: dict[str, str]) -> str:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    perms = data.setdefault("permissions", {})
    name_prefix = "mcp__mcp-gateway__"
    generated = {k: sorted(name_prefix + t for t, e in effects.items() if e == k)
                 for k in ("allow", "ask", "deny")}
    for key in ("allow", "ask", "deny"):
        current = perms.get(key)
        if not isinstance(current, list):
            current = []
        kept = [x for x in current if not str(x).startswith(name_prefix)]
        perms[key] = kept + generated[key]
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def _replace_markers(text: str, begin: str, end: str, body: str) -> str:
    b = text.index(begin)
    e = text.index(end)
    return text[:b] + begin + "\n" + body + "\n" + text[e:]


def render_vibe(path: str, effects: dict[str, str]) -> str:
    allowed = sorted(t for t, e in effects.items() if e == "allow")
    lines = ["ALLOW = ("]
    for tool in allowed:
        lines.append(f'    "{tool}",')
    lines.append(")")
    text = open(path, encoding="utf-8").read()
    return _replace_markers(text, VIBE_BEGIN, VIBE_END, "\n".join(lines))


def render_pi(path: str, effects: dict[str, str]) -> str:
    allowed = sorted("mcp-gateway_" + t for t, e in effects.items() if e == "allow")
    lines = ["const ALLOWED = new Set<string>(["]
    for tool in allowed:
        lines.append(f'\t"{tool}",')
    lines.append("]);")
    text = open(path, encoding="utf-8").read()
    return _replace_markers(text, PI_BEGIN, PI_END, "\n".join(lines))


def render_report(policy: dict, effects: dict[str, str], catalog: dict) -> str:
    deny = [t for t, e in effects.items() if e == "deny"]
    ask = [t for t, e in effects.items() if e == "ask"]
    allow = [t for t, e in effects.items() if e == "allow"]
    lines = [
        "# MCP-Permission-Report (generiert)",
        "",
        "Quelle: `tools/mcp-curator/permissions.yaml` + `tools/mcp-curator/mcp-tools.json` (Gateway-Tool-Inventar).",
        "Generiert von `tools/mcp-curator/gen-mcp-permissions.py` — **nicht** manuell editieren.",
        "Refresh des Inventars: `python tools/mcp-curator/gen-mcp-permissions.py --snapshot`.",
        "",
        "## Zusammenfassung",
        "",
        f"- Tools im Inventar: **{len(effects)}**",
        f"- `allow`: **{len(allow)}**",
        f"- `ask`: **{len(ask)}** (auf Vibe/Pi ohne Prompt -> `deny`)",
        f"- `deny`: **{len(deny)}**",
        "",
        "> Neue Tools, die im Inventar auftauchen und auf keine `allow`/`ask`-Regel",
        "> passen, landen hier unter `deny` — das ist die Drift-Anzeige.",
        "",
    ]
    for server in ("Kubernetes", "Docker", "Browser", "IntelliJ/IDE"):
        group = sorted(t for t in deny if server_of(t) == server)
        lines.append(f"## Effektiv `deny` — {server} ({len(group)})")
        lines.append("")
        if group:
            lines.extend(f"- `{t}`" for t in group)
        else:
            lines.append("_keine_")
        lines.append("")
    lines.append("## `ask`-Tools (kein Prompt auf Vibe/Pi)")
    lines.append("")
    lines.extend(f"- `{t}`" for t in sorted(ask))
    lines.append("")

    # Curation catalog (Issue #378)
    default_advertised = sum(
        1 for group in catalog["resolved"].values() if group["visibility"] == "default"
        for tool in group["tools"] if tool["visibility"] == "default"
    )
    lines.append("## Katalog (Proxy-Curation)")
    lines.append("")
    lines.append("Quelle: `groups` in `tools/mcp-curator/permissions.yaml` + `tools/mcp-curator/mcp-tools.json`; "
                 "gerendert nach `tools/mcp-curator/mcp-policy.json`.")
    lines.append("Aufloesung: `never` -> `lazy` -> `default`; effektives `deny` -> nie beworben.")
    ask_mode = catalog.get("ask_mode", {})
    extra = "".join(f", {k}=`{v}`" for k, v in ask_mode.items() if k != "default")
    lines.append(f"`ask`-Mode: default=`{ask_mode.get('default')}`{extra} "
                 "(Vibe/Pi bleiben via lokalem Guard fail-closed).")
    lines.append("")
    lines.append("| Gruppe | Sichtbarkeit | Tools | default beworben |")
    lines.append("|---|---:|---:|---:|")
    for name, group in catalog["resolved"].items():
        advertised = sum(1 for tool in group["tools"] if tool["visibility"] == "default")
        lines.append(f"| `{name}` | {group['visibility']} | {len(group['tools'])} | {advertised} |")
    lines.append("")
    lines.append(f"**Default beworbene Tools insgesamt: {default_advertised}.** "
                 "`lazy`-Gruppen via `curator_enable_group`; `never`/`deny` werden nie beworben.")
    lines.append("")
    lines.append("## Unkategorisiert (fail-closed -> `never`, bitte zuordnen)")
    lines.append("")
    if catalog["uncategorized"]:
        lines.extend(f"- `{t}`" for t in catalog["uncategorized"])
    else:
        lines.append("_keine_")
    lines.append("")
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
# Snapshot
# --------------------------------------------------------------------------- #
def snapshot() -> None:
    url = os.environ.get("MCP_GATEWAY_URL", "http://mcp-gateway.docker.internal/mcp")
    try:
        out = subprocess.run(
            ["mcp-inspector", "--cli", url, "--transport", "http",
             "--header", "Authorization: Bearer proxy-managed",
             "--method", "tools/list", "--format", "json"],
            capture_output=True, text=True, timeout=120, check=True,
        ).stdout
        data = json.loads(out)
        tools = [t["name"] for t in data["result"]["tools"]]
    except Exception:
        body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}}).encode()
        req = urllib.request.Request(
            url, data=body,
            headers={"Content-Type": "application/json",
                     "Accept": "application/json, text/event-stream",
                     "Authorization": "Bearer proxy-managed"})
        with urllib.request.urlopen(req, timeout=60) as resp:  # type: ignore[attr-defined]
            raw = resp.read().decode()
        data = json.loads(raw.split("data: ")[-1]) if raw.lstrip().startswith("event:") else json.loads(raw)
        tools = [t["name"] for t in data["result"]["tools"]]
    with open(INVENTORY, "w", encoding="utf-8") as f:
        json.dump(sorted(set(tools)), f, indent=2)
        f.write("\n")
    print(f"snapshot: {len(set(tools))} tools -> {os.path.relpath(INVENTORY, REPO)}")


# --------------------------------------------------------------------------- #
# Orchestration
# --------------------------------------------------------------------------- #
def outputs() -> dict[str, str]:
    policy = load_policy()
    inventory = load_inventory()
    effects = effect_map(policy, inventory)
    # Enumerated-list agents (Claude/Vibe/Pi) render from `effects`; add the curator
    # meta-tools (not in the gateway inventory) so the lazy-group lifecycle/discovery/
    # introspection tools stay callable. The report/catalog keep the pure inventory
    # (`effects`/`inventory`).
    guard_effects = dict(effects)
    for meta in CURATOR_META_TOOLS:
        guard_effects[meta] = effect_for(meta, policy)
    catalog = build_catalog(policy, inventory)
    rendered = {
        OPENCODE_V3: render_opencode(OPENCODE_V3, policy),
        MAMMOUTH: render_opencode(MAMMOUTH, policy),
        OPENCODE2: render_opencode2(OPENCODE2, policy),
        CLAUDE_SETTINGS: render_claude(CLAUDE_SETTINGS, guard_effects),
        CLAUDE_KIT: render_claude(CLAUDE_KIT, guard_effects),
        VIBE_GUARD: render_vibe(VIBE_GUARD, guard_effects),
        PI_POLICY: render_pi(PI_POLICY, guard_effects),
        REPORT: render_report(policy, effects, catalog),
        CATALOG: render_catalog(policy, inventory),
    }
    # Ship the curation proxy + its runtime policy into every kit image.
    runtime_policy = render_runtime_policy(policy, inventory)
    curator = open(CURATOR_SRC, encoding="utf-8").read()
    starter = open(START_SRC, encoding="utf-8").read()
    for kit in KITS:
        base = os.path.join(REPO, kit)
        rendered[os.path.join(base, KIT_CURATOR)] = curator
        rendered[os.path.join(base, KIT_START)] = starter
        rendered[os.path.join(base, KIT_POLICY)] = runtime_policy
    return rendered


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--snapshot", action="store_true", help="refresh tools/mcp-curator/mcp-tools.json from the gateway")
    g.add_argument("--generate", action="store_true", help="write the agent configs + report")
    g.add_argument("--check", action="store_true", help="fail if checked-in files differ from a fresh render")
    args = ap.parse_args()

    if args.snapshot:
        snapshot()
        return 0

    rendered = outputs()
    drift = []
    for path, content in rendered.items():
        rel = os.path.relpath(path, REPO)
        if args.generate:
            old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
            if old != content:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w", encoding="utf-8", newline="\n") as f:
                    f.write(content)
                print(f"updated {rel}")
        else:  # --check
            old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
            if old != content:
                drift.append(rel)

    if args.check:
        if drift:
            print("MCP permission drift (run `python tools/mcp-curator/gen-mcp-permissions.py --generate`):")
            for rel in drift:
                print(f"  - {rel}")
            return 1
        print("MCP permissions: in sync")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
