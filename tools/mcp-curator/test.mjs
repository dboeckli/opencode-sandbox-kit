// Self-test for the sbx MCP curation proxy (Issue #378, extended #230).
//
// Starts a fake upstream MCP gateway + a curator child process pointed at it,
// then drives a real MCP Streamable-HTTP client handshake and asserts the
// curated surface, the lazy-group lifecycle (enable/disable via list_changed),
// introspection (status/list_groups/explain_tool/refresh), search filters, and
// policy enforcement. Dependency-free (node:assert + global fetch), so it runs
// in CI without network or sbx.
//
// Run: node tools/mcp-curator/test.mjs
import http from "node:http";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CURATOR = resolve(HERE, "curator.mjs");
const POLICY = resolve(HERE, "..", "mcp-policy.json");

// Tool fixture: names match the real permissions.yaml globs so the test also
// validates the generated policy, not a hand-tuned one.
const TOOLS = [
  { name: "get_symbol_info", description: "core read" },
  { name: "read_file", description: "core read" },
  { name: "search_text", description: "core search" },
  { name: "apply_patch", description: "core edit (denied by policy)" },
  { name: "xdebug_get_stack", description: "debugger allow" },
  { name: "xdebug_control_session", description: "debugger ask" },
  { name: "preview_table_data", description: "db allow" },
  { name: "lint_files", description: "inspections allow" },
  { name: "pods_list", description: "k8s allow" },
  { name: "docker_status", description: "docker allow" },
  { name: "read_notebook", description: "notebook (never)" },
  { name: "take_profile", description: "profiler (never)" },
  { name: "get_chrome_connect_cli", description: "chrome (never)" },
  { name: "mcp-exec", description: "gateway meta (never)" },
].map((t) => ({
  ...t,
  inputSchema: { type: "object", properties: {}, additionalProperties: true },
}));

function startFakeUpstream() {
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      let msg;
      try {
        msg = JSON.parse(body);
      } catch {
        res.writeHead(400).end();
        return;
      }
      const reply = (obj) => {
        const b = JSON.stringify(obj);
        res.writeHead(200, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(b) });
        res.end(b);
      };
      if (msg.method === "initialize") {
        res.setHeader("Mcp-Session-Id", "fake-upstream");
        return reply({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            protocolVersion: "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "fake-upstream", version: "1" },
          },
        });
      }
      if (msg.method === "notifications/initialized") {
        res.writeHead(202).end();
        return;
      }
      if (msg.method === "tools/list") {
        return reply({ jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } });
      }
      if (msg.method === "tools/call") {
        return reply({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            content: [{ type: "text", text: `upstream-called ${msg.params.name}` }],
            structuredContent: { forwarded: msg.params.name, args: msg.params.arguments || {} },
          },
        });
      }
      return reply({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "nf" } });
    });
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r({ server, port: server.address().port })));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpc(url, sid, method, params, id = Math.floor(Math.random() * 1e6)) {
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
  if (sid) headers["mcp-session-id"] = sid;
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) });
  const nsid = res.headers.get("mcp-session-id") || sid;
  const text = await res.text();
  const ct = res.headers.get("content-type") || "";
  let msg;
  if (ct.includes("text/event-stream")) {
    const data = text.split(/\r?\n\r?\n/).flatMap((e) =>
      e.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()),
    ).find(Boolean);
    msg = JSON.parse(data);
  } else {
    msg = JSON.parse(text);
  }
  return { msg, sid: nsid, status: res.status };
}

async function openSse(url, sid) {
  const ctrl = new AbortController();
  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "text/event-stream", "mcp-session-id": sid },
    signal: ctrl.signal,
  });
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  return {
    async next(timeoutMs = 3000) {
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        for (;;) {
          const m = buf.match(/\r?\n\r?\n/);
          if (m) {
            const evt = buf.slice(0, m.index);
            buf = buf.slice(m.index + m[0].length);
            const data = evt.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n");
            if (data) return JSON.parse(data);
          }
          const { value, done } = await reader.read();
          if (done) return null;
          buf += dec.decode(value, { stream: true });
        }
      } finally {
        clearTimeout(timer);
      }
    },
    close() {
      ctrl.abort();
    },
  };
}

async function waitHealth(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch {
      /* not up yet */
    }
    await sleep(100);
  }
  throw new Error("curator did not become healthy");
}

async function spawnCurator(port, upstreamUrl, agent, policy = POLICY) {
  const child = spawn(process.execPath, [CURATOR], {
    env: {
      ...process.env,
      CURATOR_UPSTREAM: upstreamUrl,
      CURATOR_AUTH: "",
      CURATOR_POLICY: policy,
      CURATOR_AGENT: agent,
      CURATOR_PORT: String(port),
      CURATOR_REFRESH_MS: "0",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let err = "";
  child.stderr.on("data", (d) => (err += d));
  await waitHealth(`http://127.0.0.1:${port}/healthz`);
  return { child, err: () => err };
}

const names = (tools) => tools.map((t) => t.name).sort();
const jsonOf = (res) => JSON.parse(res.msg.result.content[0].text);
const healthOf = async (base) => (await fetch(`${base}/healthz`)).json();

async function run() {
  const { server, port: upPort } = await startFakeUpstream();
  const upUrl = `http://127.0.0.1:${upPort}/mcp`;
  const port = 18081;
  const url = `http://127.0.0.1:${port}/mcp`;
  const { child, err } = await spawnCurator(port, upUrl, "opencode");
  try {
    const init = await rpc(url, null, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    const sid = init.sid;
    assert.ok(sid, "initialize must return a session id");
    assert.equal(init.msg.result.capabilities.tools.listChanged, true, "listChanged capability");
    await rpc(url, sid, "notifications/initialized", undefined);

    // Default surface: core allowed + all meta-tools, no lazy/never/deny.
    const list = await rpc(url, sid, "tools/list", {});
    const got = names(list.msg.result.tools);
    assert.deepEqual(
      got,
      [
        "curator_disable_group",
        "curator_enable_group",
        "curator_explain_tool",
        "curator_list_groups",
        "curator_refresh",
        "curator_search_tools",
        "curator_status",
        "get_symbol_info",
        "read_file",
        "search_text",
      ],
      `default surface wrong: ${got}`,
    );

    // /healthz live pass-through counts (Issue #234): default core tools advertised,
    // no lazy group enabled yet.
    const h0 = await healthOf(`http://127.0.0.1:${port}`);
    assert.equal(h0.advertised, 3, "/healthz advertised = default core tools");
    assert.equal(h0.enabled_lazy, 0, "/healthz enabled_lazy = 0 before enabling a group");

    // Deny / never tools are rejected even by direct call.
    const deny = await rpc(url, sid, "tools/call", { name: "apply_patch", arguments: {} });
    assert.equal(deny.msg.result.isError, true, "deny tool must be rejected");
    const never = await rpc(url, sid, "tools/call", { name: "read_notebook", arguments: {} });
    assert.equal(never.msg.result.isError, true, "never tool must be rejected");

    // Lazy group not yet enabled -> rejected.
    const lazyBlocked = await rpc(url, sid, "tools/call", { name: "pods_list", arguments: {} });
    assert.equal(lazyBlocked.msg.result.isError, true, "lazy tool before enable must be rejected");

    // Enable debugger while an SSE stream is open -> list_changed + new tools.
    const sse = await openSse(url, sid);
    await sleep(150);
    const enableDbg = await rpc(url, sid, "tools/call", { name: "curator_enable_group", arguments: { name: "debugger" } });
    assert.equal(enableDbg.msg.result.isError, undefined, "curator_enable_group(debugger) ok");
    const note = await sse.next(3000);
    assert.equal(note.method, "notifications/tools/list_changed", "list_changed notification");
    sse.close();

    const list2 = names((await rpc(url, sid, "tools/list", {})).msg.result.tools);
    assert.ok(list2.includes("xdebug_get_stack"), "debugger allow tool advertised after enable");
    assert.ok(list2.includes("xdebug_control_session"), "debugger ask tool advertised (passthrough)");

    // ask + passthrough -> forwarded to upstream.
    const ask = await rpc(url, sid, "tools/call", { name: "xdebug_control_session", arguments: {} });
    assert.equal(ask.msg.result.structuredContent.forwarded, "xdebug_control_session", "ask tool forwarded (passthrough)");

    // enable k8s (also lazy) -> pods_list now callable.
    await rpc(url, sid, "tools/call", { name: "curator_enable_group", arguments: { name: "k8s" } });
    const pods = await rpc(url, sid, "tools/call", { name: "pods_list", arguments: {} });
    assert.equal(pods.msg.result.structuredContent.forwarded, "pods_list", "k8s tool forwarded after enable");

    // /healthz advertised grows with the enabled lazy groups (debugger 2 + k8s 1).
    const h1 = await healthOf(`http://127.0.0.1:${port}`);
    assert.equal(h1.advertised, 6, "/healthz advertised = core 3 + debugger 2 + k8s 1");
    assert.equal(h1.enabled_lazy, 3, "/healthz enabled_lazy = debugger 2 + k8s 1");

    // curator_search_tools exposes lazy/never metadata.
    const search = await rpc(url, sid, "tools/call", { name: "curator_search_tools", arguments: { query: "notebook" } });
    assert.match(search.msg.result.content[0].text, /read_notebook/, "curator_search_tools finds notebook");
    assert.match(search.msg.result.content[0].text, /"visibility": "never"/, "curator_search_tools reports never");

    // curator_search_tools: filter by group + enabled/advertised fields.
    const byGroup = jsonOf(
      await rpc(url, sid, "tools/call", { name: "curator_search_tools", arguments: { group: "k8s" } }),
    );
    assert.equal(byGroup.length, 1, "group filter returns only k8s tools");
    assert.equal(byGroup[0].name, "pods_list", "group filter -> pods_list");
    assert.equal(byGroup[0].enabled, true, "k8s tool enabled (group enabled)");
    assert.equal(byGroup[0].advertised, true, "k8s tool advertised after enable");

    // curator_list_groups: visibility + enabled + counts.
    const groups = jsonOf(await rpc(url, sid, "tools/call", { name: "curator_list_groups", arguments: {} }));
    const grp = (n) => groups.find((g) => g.name === n);
    assert.equal(grp("k8s").enabled, true, "list_groups: k8s enabled");
    assert.equal(grp("k8s").visibility, "lazy", "list_groups: k8s lazy");
    assert.equal(grp("debugger").enabled, true, "list_groups: debugger enabled");
    assert.equal(grp("browser").enabled, false, "list_groups: browser not enabled");
    assert.equal(grp("notebook").visibility, "never", "list_groups: notebook never");

    // curator_status: runtime introspection.
    const status = jsonOf(await rpc(url, sid, "tools/call", { name: "curator_status", arguments: {} }));
    assert.equal(status.agent, "opencode", "status agent");
    assert.equal(status.upstream, true, "status upstream connected");
    assert.equal(status.tools, TOOLS.length, "status tool count");
    assert.equal(status.enabled_groups.debugger, 2, "status enabled debugger count");
    assert.equal(status.enabled_groups.k8s, 1, "status enabled k8s count");
    assert.equal(typeof status.last_refresh_age_ms, "number", "status refresh age");

    // curator_explain_tool: reason + matched rule.
    const explainLazy = jsonOf(
      await rpc(url, sid, "tools/call", { name: "curator_explain_tool", arguments: { name: "pods_list" } }),
    );
    assert.equal(explainLazy.advertised, true, "explain: pods_list advertised (k8s enabled)");
    assert.equal(explainLazy.reason, "advertised", "explain: pods_list reason");
    const explainDeny = jsonOf(
      await rpc(url, sid, "tools/call", { name: "curator_explain_tool", arguments: { name: "apply_patch" } }),
    );
    assert.equal(explainDeny.reason, "deny", "explain: apply_patch denied");
    assert.equal(explainDeny.effect, "deny", "explain: apply_patch effect");
    assert.ok(explainDeny.matched_rule, "explain: deny has matched rule");
    const explainNever = jsonOf(
      await rpc(url, sid, "tools/call", { name: "curator_explain_tool", arguments: { name: "read_notebook" } }),
    );
    assert.equal(explainNever.reason, "never", "explain: notebook never");

    // curator_disable_group: enable/disable lifecycle + list_changed.
    const sse2 = await openSse(url, sid);
    await sleep(150);
    const disableDbg = await rpc(url, sid, "tools/call", { name: "curator_disable_group", arguments: { name: "debugger" } });
    assert.equal(disableDbg.msg.result.isError, undefined, "curator_disable_group(debugger) ok");
    const note2 = await sse2.next(3000);
    assert.equal(note2.method, "notifications/tools/list_changed", "disable sends list_changed");
    sse2.close();
    const list3 = names((await rpc(url, sid, "tools/list", {})).msg.result.tools);
    assert.ok(!list3.includes("xdebug_get_stack"), "debugger tools gone after disable");
    const blockedAgain = await rpc(url, sid, "tools/call", { name: "xdebug_get_stack", arguments: {} });
    assert.equal(blockedAgain.msg.result.isError, true, "debugger tool blocked after disable");

    // /healthz advertised shrinks after disabling debugger (k8s still enabled).
    const h2 = await healthOf(`http://127.0.0.1:${port}`);
    assert.equal(h2.advertised, 4, "/healthz advertised = core 3 + k8s 1 after disabling debugger");
    assert.equal(h2.enabled_lazy, 1, "/healthz enabled_lazy = k8s 1 after disabling debugger");
    const explainOff = jsonOf(
      await rpc(url, sid, "tools/call", { name: "curator_explain_tool", arguments: { name: "xdebug_get_stack" } }),
    );
    assert.equal(explainOff.reason, "lazy-not-enabled", "explain: disabled lazy group");

    // disable idempotent (no-op) + non-lazy rejected.
    const disableAgain = await rpc(url, sid, "tools/call", { name: "curator_disable_group", arguments: { name: "debugger" } });
    assert.match(disableAgain.msg.result.content[0].text, /no-op/, "disable idempotent");
    const badDisable = await rpc(url, sid, "tools/call", { name: "curator_disable_group", arguments: { name: "core" } });
    assert.equal(badDisable.msg.result.isError, true, "curator_disable_group(core) rejected");

    // curator_refresh: forced catalog refresh reports the diff.
    const refresh = jsonOf(await rpc(url, sid, "tools/call", { name: "curator_refresh", arguments: {} }));
    assert.equal(refresh.before, TOOLS.length, "refresh before count");
    assert.equal(refresh.total, TOOLS.length, "refresh total");
    assert.deepEqual(refresh.added, [], "refresh no added");
    assert.deepEqual(refresh.removed, [], "refresh no removed");

    // curator_enable_group on a non-lazy group is rejected.
    const bad = await rpc(url, sid, "tools/call", { name: "curator_enable_group", arguments: { name: "core" } });
    assert.equal(bad.msg.result.isError, true, "curator_enable_group(core) rejected");
  } finally {
    child.kill("SIGKILL");
    server.close();
    if (err()) process.stderr.write(err());
  }
}

async function runAskDeny() {
  // ask_mode=deny (custom policy) rejects ask tools instead of forwarding.
  const { server, port: upPort } = await startFakeUpstream();
  const upUrl = `http://127.0.0.1:${upPort}/mcp`;
  const { writeFileSync, rmSync } = await import("node:fs");
  const tmpPolicy = resolve(HERE, ".tmp-ask-deny-policy.json");
  const pol = JSON.parse((await import("node:fs")).readFileSync(POLICY, "utf8"));
  pol.ask_mode = { default: "deny" };
  writeFileSync(tmpPolicy, JSON.stringify(pol));
  const port = 18082;
  const url = `http://127.0.0.1:${port}/mcp`;
  const { child } = await spawnCurator(port, upUrl, "opencode", tmpPolicy);
  try {
    const sid = (await rpc(url, null, "initialize", { protocolVersion: "2025-06-18" })).sid;
    await rpc(url, sid, "notifications/initialized");
    await rpc(url, sid, "tools/call", { name: "curator_enable_group", arguments: { name: "debugger" } });
    const ask = await rpc(url, sid, "tools/call", { name: "xdebug_control_session", arguments: {} });
    assert.equal(ask.msg.result.isError, true, "ask_mode=deny must reject ask tools");
  } finally {
    child.kill("SIGKILL");
    server.close();
    rmSync(tmpPolicy, { force: true });
  }
}

async function runSessionRetry() {
  // Simulate the gateway dropping the session: the first tools/call returns an
  // id-less "session not found" SSE error; the curator must re-init and retry.
  let failOnce = true;
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const msg = JSON.parse(body);
      const reply = (obj, ct = "application/json") => {
        const b = JSON.stringify(obj);
        res.writeHead(200, { "Content-Type": ct, "Content-Length": Buffer.byteLength(b) });
        res.end(b);
      };
      if (msg.method === "initialize") {
        res.setHeader("Mcp-Session-Id", "sess-" + Math.random());
        return reply({
          jsonrpc: "2.0",
          id: msg.id,
          result: { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "fake", version: "1" } },
        });
      }
      if (msg.method === "notifications/initialized") return res.writeHead(202).end();
      if (msg.method === "tools/list") return reply({ jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } });
      if (msg.method === "tools/call") {
        if (failOnce) {
          failOnce = false;
          res.writeHead(200, { "Content-Type": "text/event-stream" });
          return res.end(
            'event: message\ndata: {"jsonrpc":"2.0","error":{"code":-32000,"message":"session not found"}}\n\n',
          );
        }
        return reply({
          jsonrpc: "2.0",
          id: msg.id,
          result: { content: [{ type: "text", text: "retried ok" }], structuredContent: { forwarded: msg.params.name } },
        });
      }
      return reply({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "nf" } });
    });
  });
  const upPort = await new Promise((r) => server.listen(0, "127.0.0.1", () => r(server.address().port)));
  const port = 18083;
  const { child } = await spawnCurator(port, `http://127.0.0.1:${upPort}/mcp`, "opencode");
  try {
    const url = `http://127.0.0.1:${port}/mcp`;
    const sid = (await rpc(url, null, "initialize", { protocolVersion: "2025-06-18" })).sid;
    await rpc(url, sid, "notifications/initialized");
    const call = await rpc(url, sid, "tools/call", { name: "get_symbol_info", arguments: {} });
    assert.equal(call.msg.result.structuredContent.forwarded, "get_symbol_info", "retried after session-not-found");
  } finally {
    child.kill("SIGKILL");
    server.close();
  }
}

run()
  .then(runAskDeny)
  .then(runSessionRetry)
  .then(() => {
    console.log("mcp-curator self-test: OK");
  })
  .catch((e) => {
    console.error("mcp-curator self-test: FAIL");
    console.error(e);
    process.exit(1);
  });
