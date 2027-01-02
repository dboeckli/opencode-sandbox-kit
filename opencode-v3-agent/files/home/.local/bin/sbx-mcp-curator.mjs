#!/usr/bin/env node
// sbx MCP curation proxy — Issue #378.
//
// A small, dependency-free MCP server (Streamable HTTP + sessions) that sits
// between an agent and the sbx MCP gateway. It reads tools/mcp-curator/mcp-policy.json
// (generated from tools/mcp-curator/permissions.yaml by tools/mcp-curator/gen-mcp-permissions.py), queries the
// live gateway tools/list and advertises only the curated surface:
//
//   - default groups : always advertised
//   - lazy groups    : advertised after curator_enable_group(name)
//   - never groups   : never advertised
//   - effective deny : never advertised (a tool we refuse to run must not cost
//                      schema tokens)
//
// It also enforces the policy on tools/call (allow/ask/deny) and exposes meta-
// tools (Issue #230): curator_search_tools / curator_enable_group /
// curator_disable_group / curator_status / curator_list_groups /
// curator_explain_tool / curator_refresh.
//
// The proxy is an agent guardrail, not a sandbox boundary (Issue #229): the
// gateway stays directly reachable, so direct JSON-RPC can bypass it.
//
// Env:
//   CURATOR_UPSTREAM    upstream MCP URL (default: http://mcp-gateway.docker.internal/mcp)
//   CURATOR_AUTH        Authorization header value (default: "Bearer proxy-managed")
//   CURATOR_POLICY      path to mcp-policy.json (default: mcp-policy.json next to this file)
//   CURATOR_AGENT       agent key for ask_mode (opencode|opencode2|claude|mammouth|vibe|pi)
//   CURATOR_PORT        listen port (default: 7337)
//   CURATOR_HOST        listen host (default: 127.0.0.1)
//   CURATOR_REFRESH_MS  catalog refresh interval in ms (default: 300000, 0 = off)
//   CURATOR_SESSION_TTL_MS  reap client sessions idle longer than this (default 900000)
//
// Node >= 20 (global fetch). In the sandbox the sbx-set NODE_USE_ENV_PROXY=1 and
// NO_PROXY=gateway.docker.internal let fetch reach the gateway; do not force a
// proxy here.
import http from "node:http";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const HERE = dirname(fileURLToPath(import.meta.url));
const PROTO = "2025-06-18";
const VERSION = "0.1.0";

const log = (...a) => console.error("[mcp-curator]", ...a);

function env(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

const UPSTREAM_URL = env("CURATOR_UPSTREAM", "http://mcp-gateway.docker.internal/mcp");
const UPSTREAM_AUTH = env("CURATOR_AUTH", "Bearer proxy-managed");
const POLICY_PATH = resolve(env("CURATOR_POLICY", resolve(HERE, "mcp-policy.json")));
const AGENT = env("CURATOR_AGENT", "default");
const PORT = Number(env("CURATOR_PORT", "7337"));
const HOST = env("CURATOR_HOST", "127.0.0.1");
const REFRESH_MS = Number(env("CURATOR_REFRESH_MS", "300000"));
const SESSION_TTL_MS = Number(env("CURATOR_SESSION_TTL_MS", "900000"));

// --------------------------------------------------------------------------- //
// Policy
// --------------------------------------------------------------------------- //
let policy;
try {
  policy = JSON.parse(readFileSync(POLICY_PATH, "utf8"));
} catch (e) {
  log(`cannot read policy ${POLICY_PATH}: ${e.message}`);
  process.exit(2);
}

const GROUPS = policy.groups || {};
const RULES = policy.rules || [];
const DEFAULT_EFFECT = policy.default || "deny";
const ASK_MODES = policy.ask_mode || { default: "passthrough" };
const ASK_MODE = ASK_MODES[AGENT] ?? ASK_MODES.default ?? "passthrough";
const VIS_ORDER = ["never", "lazy", "default"];

const reCache = new Map();
function globRe(pat) {
  let re = reCache.get(pat);
  if (!re) {
    let s = "^";
    for (const ch of pat) {
      if (ch === "*") s += ".*";
      else if (ch === "?") s += ".";
      else if ("\\^$.|+()[]{}".includes(ch)) s += "\\" + ch;
      else s += ch;
    }
    re = new RegExp(s + "$");
    reCache.set(pat, re);
  }
  return re;
}
const matches = (tool, pat) => globRe(pat).test(tool);

// Same resolution as the Python generator: never -> lazy -> default; first
// matching group in that precedence wins.
function classify(tool) {
  for (const vis of VIS_ORDER) {
    for (const [name, g] of Object.entries(GROUPS)) {
      if (g.visibility !== vis) continue;
      if ((g.match || []).some((p) => matches(tool, p))) return { group: name, vis };
    }
  }
  return { group: null, vis: "never" };
}

function effectOf(tool) {
  let eff = DEFAULT_EFFECT;
  for (const r of RULES) if (matches(tool, r.match)) eff = r.effect;
  return eff;
}

// --------------------------------------------------------------------------- //
// Upstream gateway client (Streamable HTTP; handles JSON and SSE bodies)
// --------------------------------------------------------------------------- //
function extractRpc(ct, text, id) {
  if (!ct.includes("text/event-stream")) {
    const obj = JSON.parse(text);
    const arr = Array.isArray(obj) ? obj : [obj];
    return arr.find((m) => m.id === id) ?? arr[0];
  }
  const candidates = [];
  for (const evt of text.split(/\r?\n\r?\n/)) {
    const data = evt
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    try {
      const obj = JSON.parse(data);
      for (const m of Array.isArray(obj) ? obj : [obj]) candidates.push(m);
    } catch {
      /* ignore non-JSON keepalives */
    }
  }
  const hit = candidates.find((m) => m.id === id);
  if (hit) return hit;
  // Expired sessions come back as an id-less JSON-RPC error; surface it so the
  // caller can re-init and retry instead of treating it as a parse failure.
  const err = candidates.find((m) => m.error);
  if (err) return err;
  const res = candidates.find((m) => m.result !== undefined);
  if (res) return res;
  const e = new Error("no matching JSON-RPC response in upstream SSE");
  e.retryable = true;
  throw e;
}

class Upstream {
  constructor(url, auth) {
    this.url = url;
    this.auth = auth;
    this.sid = null;
    this.nextId = 1;
    this.tools = new Map();
  }

  headers() {
    const h = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (this.auth) h.Authorization = this.auth;
    if (this.sid) h["mcp-session-id"] = this.sid;
    return h;
  }

  async post(body) {
    const res = await fetch(this.url, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    });
    const sid = res.headers.get("mcp-session-id");
    if (sid) this.sid = sid;
    if (res.status === 202 || res.status === 204) {
      return { status: res.status, ct: "", text: "" };
    }
    const ct = res.headers.get("content-type") || "";
    const text = await res.text();
    if (!res.ok) {
      const err = new Error(`upstream HTTP ${res.status}: ${text.slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return { status: res.status, ct, text };
  }

  async rpc(method, params, allowRetry = true) {
    const id = this.nextId++;
    const canRetry = allowRetry && method !== "initialize";
    let msg;
    try {
      const { ct, text } = await this.post({ jsonrpc: "2.0", id, method, params });
      msg = extractRpc(ct, text, id);
    } catch (e) {
      // The gateway drops idle sessions (HTTP 404, an id-less "session not
      // found" error, or an empty stream). Re-init once and retry so a
      // long-lived proxy stays usable across idle periods.
      if (canRetry && (e.status === 404 || e.retryable)) {
        this.sid = null;
        await this.init();
        return this.rpc(method, params, false);
      }
      throw e;
    }
    if (msg.error) {
      const message = msg.error.message || "upstream JSON-RPC error";
      if (canRetry && /session/i.test(message)) {
        this.sid = null;
        await this.init();
        return this.rpc(method, params, false);
      }
      const err = new Error(message);
      err.rpc = msg.error;
      throw err;
    }
    return msg.result;
  }

  async notify(method, params) {
    await this.post({ jsonrpc: "2.0", method, params });
  }

  async init() {
    const result = await this.rpc("initialize", {
      protocolVersion: PROTO,
      capabilities: {},
      clientInfo: { name: "sbx-mcp-curator", version: VERSION },
    });
    await this.notify("notifications/initialized");
    return result;
  }

  async refresh() {
    if (!this.sid) await this.init();
    const tools = new Map();
    let cursor;
    do {
      const r = await this.rpc("tools/list", cursor ? { cursor } : {});
      for (const t of r.tools || []) tools.set(t.name, t);
      cursor = r.nextCursor;
    } while (cursor);
    this.tools = tools;
    return tools;
  }

  async call(name, args) {
    return await this.rpc("tools/call", { name, arguments: args || {} });
  }
}

const upstream = new Upstream(UPSTREAM_URL, UPSTREAM_AUTH);

let lastRefreshAt = 0;
// Refresh the upstream catalog and report the diff by tool name. Notifies all
// sessions via tools/list_changed only when the tool set actually changed.
async function doRefresh() {
  const prev = new Set(upstream.tools.keys());
  const tools = await upstream.refresh();
  lastRefreshAt = Date.now();
  const next = new Set(tools.keys());
  const added = [...next].filter((n) => !prev.has(n));
  const removed = [...prev].filter((n) => !next.has(n));
  const changed = added.length > 0 || removed.length > 0;
  if (changed) {
    log(`catalog: ${next.size} tools (+${added.length}/-${removed.length}) from ${UPSTREAM_URL}`);
    notifyAll("notifications/tools/list_changed", {});
  }
  return { before: prev.size, total: next.size, added, removed, changed };
}

async function safeRefresh() {
  try {
    await doRefresh();
  } catch (e) {
    log(`refresh failed: ${e.message}`);
    upstream.sid = null; // force re-init on the next attempt
  }
}

// --------------------------------------------------------------------------- //
// Sessions + advertised surface
// --------------------------------------------------------------------------- //
const sessions = new Map(); // sid -> { enabled:Set<string>, sseRes, lastSeen }

function reapSessions() {
  const now = Date.now();
  for (const [sid, sess] of sessions) {
    if (!sess.sseRes && now - (sess.lastSeen || 0) > SESSION_TTL_MS) {
      sessions.delete(sid);
    }
  }
}

const SEARCH_TOOL = {
  name: "curator_search_tools",
  description:
    "Search the MCP tool catalog by name/description and/or filter by group, visibility, " +
    "effect. Each hit reports whether it is currently enabled and advertised. Use it to " +
    "discover which group a tool belongs to before curator_enable_group.",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "substring to match in name/description (optional if a filter is set)",
      },
      group: { type: "string", description: "only tools of this curation group" },
      visibility: {
        type: "string",
        enum: ["default", "lazy", "never"],
        description: "filter by effective visibility",
      },
      effect: {
        type: "string",
        enum: ["allow", "ask", "deny"],
        description: "filter by effective effect",
      },
    },
    required: [],
  },
};

const ENABLE_TOOL = {
  name: "curator_enable_group",
  description:
    "Enable a lazy tool group for this session (debugger, db, inspections, k8s, " +
    "docker, browser). New tools appear via notifications/tools/list_changed. " +
    "Undo with curator_disable_group.",
  inputSchema: {
    type: "object",
    properties: { name: { type: "string", description: "lazy group name" } },
    required: ["name"],
  },
};

const DISABLE_TOOL = {
  name: "curator_disable_group",
  description:
    "Disable a previously enabled lazy tool group for this session (debugger, db, " +
    "inspections, k8s, docker, browser). Its tools disappear via " +
    "notifications/tools/list_changed. No-op if the group is not enabled.",
  inputSchema: {
    type: "object",
    properties: { name: { type: "string", description: "lazy group name" } },
    required: ["name"],
  },
};

const STATUS_TOOL = {
  name: "curator_status",
  description:
    "Report curator runtime status: upstream connectivity, tool/session counts, agent, " +
    "ask_mode, the enabled lazy groups (with tool counts), and catalog freshness.",
  inputSchema: { type: "object", properties: {} },
};

const LIST_GROUPS_TOOL = {
  name: "curator_list_groups",
  description:
    "List all curation groups with visibility, whether enabled in this session, total tool " +
    "count, and how many are advertised right now.",
  inputSchema: { type: "object", properties: {} },
};

const EXPLAIN_TOOL = {
  name: "curator_explain_tool",
  description:
    "Explain why an MCP tool is or is not available: group, visibility, effect, the last " +
    "matching rule, and whether it is advertised (and why not: deny / never / lazy-not-enabled).",
  inputSchema: {
    type: "object",
    properties: { name: { type: "string", description: "tool name" } },
    required: ["name"],
  },
};

const REFRESH_TOOL = {
  name: "curator_refresh",
  description:
    "Force a refresh of the upstream MCP catalog. Sends notifications/tools/list_changed " +
    "when tools were added/removed. Returns the total and the added/removed tool names.",
  inputSchema: { type: "object", properties: {} },
};

const META_TOOLS = [
  SEARCH_TOOL,
  ENABLE_TOOL,
  DISABLE_TOOL,
  STATUS_TOOL,
  LIST_GROUPS_TOOL,
  EXPLAIN_TOOL,
  REFRESH_TOOL,
];

function advertisedTools(sess) {
  const out = [];
  for (const [name, def] of upstream.tools) {
    if (effectOf(name) === "deny") continue;
    const { group, vis } = classify(name);
    if (vis === "never") continue;
    if (vis === "lazy" && !sess.enabled.has(group)) continue;
    out.push(def);
  }
  out.push(...META_TOOLS);
  return out;
}

function errorResult(text) {
  return { content: [{ type: "text", text }], isError: true };
}

function matchedRule(tool) {
  let hit = null;
  for (const r of RULES) if (matches(tool, r.match)) hit = r;
  return hit;
}

function countGroupTools(name) {
  let n = 0;
  for (const t of upstream.tools.keys()) {
    const c = classify(t);
    if (c.group === name && effectOf(t) !== "deny") n++;
  }
  return n;
}

// Live pass-through counts for /healthz (Issue #234): tools currently advertised
// to a session = default groups + enabled lazy groups. Uses the union of enabled
// groups across sessions (typically one agent session) and excludes meta-tools.
function healthCounts() {
  const enabledLazy = new Set();
  for (const sess of sessions.values()) for (const g of sess.enabled) enabledLazy.add(g);
  let defaultAdvertised = 0;
  let enabledLazyTools = 0;
  for (const [name, g] of Object.entries(GROUPS)) {
    if (g.visibility === "default") defaultAdvertised += countGroupTools(name);
    else if (g.visibility === "lazy" && enabledLazy.has(name)) enabledLazyTools += countGroupTools(name);
  }
  return { advertised: defaultAdvertised + enabledLazyTools, enabled_lazy: enabledLazyTools };
}

// Effective state of a tool for this session; advertised == currently in tools/list.
function toolState(sess, name) {
  const eff = effectOf(name);
  const { group, vis } = classify(name);
  const visFinal = eff === "deny" || vis === "never" ? "never" : vis;
  const enabled = visFinal === "lazy" ? sess.enabled.has(group) : visFinal === "default";
  const advertised = visFinal !== "never" && (visFinal !== "lazy" || sess.enabled.has(group));
  return { eff, group, vis, visFinal, enabled, advertised };
}

function searchTools(sess, args) {
  const q = String(args.query ?? "").toLowerCase();
  const group = args.group ? String(args.group) : null;
  const visibility = args.visibility ? String(args.visibility) : null;
  const effect = args.effect ? String(args.effect) : null;
  const hits = [];
  for (const [name, def] of upstream.tools) {
    const st = toolState(sess, name);
    const hay = (name + " " + (def.description || "")).toLowerCase();
    if (q && !hay.includes(q)) continue;
    if (group && st.group !== group) continue;
    if (visibility && st.visFinal !== visibility) continue;
    if (effect && st.eff !== effect) continue;
    hits.push({
      name,
      group: st.group,
      visibility: st.visFinal,
      effect: st.eff,
      enabled: st.enabled,
      advertised: st.advertised,
      description: def.description || "",
    });
  }
  hits.sort((a, b) => a.name.localeCompare(b.name));
  return { content: [{ type: "text", text: JSON.stringify(hits, null, 2) }] };
}

function enableGroup(sess, name) {
  const g = GROUPS[name];
  if (!g) return errorResult(`unknown group '${name}'`);
  if (g.visibility !== "lazy") {
    return errorResult(`group '${name}' is '${g.visibility}', not lazy (nothing to enable)`);
  }
  sess.enabled.add(name);
  const count = countGroupTools(name);
  notifySession(sess, "notifications/tools/list_changed", {});
  return {
    content: [{ type: "text", text: `enabled group '${name}' (${count} tools); tools/list_changed sent` }],
  };
}

function disableGroup(sess, name) {
  const g = GROUPS[name];
  if (!g) return errorResult(`unknown group '${name}'`);
  if (g.visibility !== "lazy") {
    return errorResult(`group '${name}' is '${g.visibility}', not lazy (nothing to disable)`);
  }
  if (!sess.enabled.has(name)) {
    return { content: [{ type: "text", text: `group '${name}' was not enabled (no-op)` }] };
  }
  sess.enabled.delete(name);
  const count = countGroupTools(name);
  notifySession(sess, "notifications/tools/list_changed", {});
  return {
    content: [{ type: "text", text: `disabled group '${name}' (${count} tools removed); tools/list_changed sent` }],
  };
}

function listGroups(sess) {
  const out = [];
  for (const [name, g] of Object.entries(GROUPS)) {
    const total = countGroupTools(name);
    const enabled = g.visibility === "lazy" ? sess.enabled.has(name) : g.visibility === "default";
    const advertised =
      g.visibility === "default" ? total : g.visibility === "lazy" && sess.enabled.has(name) ? total : 0;
    out.push({ name, visibility: g.visibility, enabled, tools: total, advertised });
  }
  return { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
}

function explainTool(sess, name) {
  if (!name) return errorResult("missing 'name'");
  const known = upstream.tools.has(name);
  const st = toolState(sess, name);
  let reason;
  if (!known) reason = "unknown-tool";
  else if (st.vis === "never") reason = "never";
  else if (st.eff === "deny") reason = "deny";
  else if (st.visFinal === "lazy" && !sess.enabled.has(st.group)) reason = "lazy-not-enabled";
  else reason = "advertised";
  const rule = matchedRule(name);
  const body = {
    name,
    known,
    group: st.group,
    visibility: st.visFinal,
    effect: st.eff,
    enabled: st.enabled,
    advertised: st.advertised,
    reason,
    matched_rule: rule ? { match: rule.match, effect: rule.effect } : null,
  };
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }] };
}

function statusResult(sess) {
  const enabledGroups = {};
  for (const name of sess.enabled) enabledGroups[name] = countGroupTools(name);
  const body = {
    upstream: Boolean(upstream.sid),
    tools: upstream.tools.size,
    sessions: sessions.size,
    agent: AGENT,
    ask_mode: ASK_MODE,
    enabled_groups: enabledGroups,
    last_refresh_age_ms: lastRefreshAt ? Date.now() - lastRefreshAt : null,
  };
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }] };
}

async function refreshResult() {
  try {
    const r = await doRefresh();
    return { content: [{ type: "text", text: JSON.stringify(r, null, 2) }] };
  } catch (e) {
    return errorResult(`refresh failed: ${e.message}`);
  }
}

function toolAllowed(sess, name) {
  if (effectOf(name) === "deny") return `tool '${name}' is not available`;
  const { group, vis } = classify(name);
  if (vis === "never") return `tool '${name}' is not available`;
  if (vis === "lazy" && !sess.enabled.has(group)) {
    return `tool '${name}' is in lazy group '${group}'; call curator_enable_group('${group}') first`;
  }
  if (effectOf(name) === "ask" && ASK_MODE === "deny") {
    return `tool '${name}' requires approval and ask_mode=deny for agent '${AGENT}'`;
  }
  return null;
}

// --------------------------------------------------------------------------- //
// HTTP / Streamable-HTTP server
// --------------------------------------------------------------------------- //
function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 8_000_000) req.destroy(new Error("body too large"));
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

async function handleMessage(msg, req) {
  const { id, method, params } = msg || {};
  const isNotification = id === undefined || id === null;

  if (method === "initialize") {
    const sid = randomUUID();
    sessions.set(sid, { enabled: new Set(), sseRes: null, lastSeen: Date.now() });
    const result = {
      protocolVersion: (params && params.protocolVersion) || PROTO,
      capabilities: { tools: { listChanged: true } },
      serverInfo: { name: "sbx-mcp-curator", version: VERSION },
    };
    return { response: { jsonrpc: "2.0", id, result }, sessionId: sid };
  }

  if (isNotification) return { response: null }; // notifications/initialized, cancelled, ...

  const sid = req.headers["mcp-session-id"];
  const sess = sid ? sessions.get(sid) : null;
  if (sess) sess.lastSeen = Date.now();

  if (method === "ping") return { response: { jsonrpc: "2.0", id, result: {} } };

  if (method === "tools/list") {
    if (!sess) return { response: rpcError(id, -32600, "unknown or missing session") };
    return { response: { jsonrpc: "2.0", id, result: { tools: advertisedTools(sess) } } };
  }

  if (method === "tools/call") {
    if (!sess) return { response: rpcError(id, -32600, "unknown or missing session") };
    const name = params && params.name;
    const args = (params && params.arguments) || {};

    if (name === SEARCH_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: searchTools(sess, args) } };
    }
    if (name === ENABLE_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: enableGroup(sess, args.name) } };
    }
    if (name === DISABLE_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: disableGroup(sess, args.name) } };
    }
    if (name === STATUS_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: statusResult(sess) } };
    }
    if (name === LIST_GROUPS_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: listGroups(sess) } };
    }
    if (name === EXPLAIN_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: explainTool(sess, args.name) } };
    }
    if (name === REFRESH_TOOL.name) {
      return { response: { jsonrpc: "2.0", id, result: await refreshResult() } };
    }

    const denied = toolAllowed(sess, name);
    if (denied) return { response: { jsonrpc: "2.0", id, result: errorResult(denied) } };

    try {
      const result = await upstream.call(name, args);
      return { response: { jsonrpc: "2.0", id, result } };
    } catch (e) {
      if (e.rpc) return { response: { jsonrpc: "2.0", id, error: e.rpc } };
      return { response: { jsonrpc: "2.0", id, result: errorResult(`upstream error: ${e.message}`) } };
    }
  }

  return { response: rpcError(id, -32601, `method not found: ${method}`) };
}

async function dispatch(req, res) {
  let msg;
  try {
    msg = JSON.parse(await readBody(req));
  } catch {
    return json(res, 400, rpcError(null, -32700, "parse error"));
  }
  const messages = Array.isArray(msg) ? msg : [msg];
  const responses = [];
  let sessionId = null;
  for (const m of messages) {
    const r = await handleMessage(m, req);
    if (r.sessionId) sessionId = r.sessionId;
    if (r.response) responses.push(r.response);
  }
  if (sessionId) res.setHeader("Mcp-Session-Id", sessionId);
  if (responses.length === 0) {
    res.writeHead(202);
    res.end();
    return;
  }
  json(res, 200, Array.isArray(msg) ? responses : responses[0]);
}

function openSse(req, res) {
  const sid = req.headers["mcp-session-id"];
  const sess = sid ? sessions.get(sid) : null;
  if (!sess) return json(res, 404, { error: "unknown or missing session" });
  sess.lastSeen = Date.now();
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  res.write(": connected\n\n");
  sess.sseRes = res;
  const ping = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      /* ignore */
    }
  }, 15000);
  ping.unref?.();
  req.on("close", () => {
    clearInterval(ping);
    if (sess.sseRes === res) sess.sseRes = null;
  });
}

function deleteSession(req, res) {
  const sid = req.headers["mcp-session-id"];
  const sess = sid ? sessions.get(sid) : null;
  if (sess) {
    try {
      sess.sseRes?.end();
    } catch {
      /* ignore */
    }
    sessions.delete(sid);
  }
  res.writeHead(204);
  res.end();
}

function notifySession(sess, method, params) {
  if (!sess || !sess.sseRes) return;
  try {
    sess.sseRes.write(
      `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", method, params })}\n\n`,
    );
  } catch {
    /* ignore */
  }
}

function notifyAll(method, params) {
  for (const sess of sessions.values()) notifySession(sess, method, params);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET" && url.pathname === "/healthz") {
      return json(res, 200, {
        ok: true,
        upstream: Boolean(upstream.sid),
        tools: upstream.tools.size,
        sessions: sessions.size,
        agent: AGENT,
        ask_mode: ASK_MODE,
        ...healthCounts(),
      });
    }
    if (url.pathname !== "/mcp" && url.pathname !== "/") {
      return json(res, 404, rpcError(null, -32601, "not found"));
    }
    if (req.method === "GET") return openSse(req, res);
    if (req.method === "DELETE") return deleteSession(req, res);
    if (req.method === "POST") return dispatch(req, res);
    return json(res, 405, rpcError(null, -32600, "method not allowed"));
  } catch (e) {
    log(`request error: ${e.message}`);
    if (!res.headersSent) json(res, 500, rpcError(null, -32603, "internal error"));
    else res.end();
  }
});

// --------------------------------------------------------------------------- //
// Main
// --------------------------------------------------------------------------- //
async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(
      [
        "sbx-mcp-curator — curated MCP proxy (Issue #378)",
        "",
        "Env: CURATOR_UPSTREAM CURATOR_AUTH CURATOR_POLICY CURATOR_AGENT",
        "     CURATOR_PORT CURATOR_HOST CURATOR_REFRESH_MS",
        "",
        `policy : ${POLICY_PATH}`,
        `agent  : ${AGENT} (ask_mode=${ASK_MODE})`,
        `listen : http://${HOST}:${PORT}/mcp`,
      ].join("\n"),
    );
    return;
  }

  await safeRefresh();
  if (REFRESH_MS > 0) {
    const timer = setInterval(safeRefresh, REFRESH_MS);
    timer.unref?.();
  }
  const reaper = setInterval(reapSessions, Math.min(60_000, SESSION_TTL_MS));
  reaper.unref?.();
  server.listen(PORT, HOST, () => {
    log(`listening on http://${HOST}:${PORT}/mcp (upstream ${UPSTREAM_URL})`);
    log(`advertising default(lazy-enabled)+meta; policy ${POLICY_PATH}`);
  });
}

main();
