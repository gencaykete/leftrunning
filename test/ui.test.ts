import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { messages } from "../src/i18n.ts";
import { isAlive } from "../src/stop.ts";
import { startUi, type Ui } from "../src/ui.ts";

let ui: Ui;
let origin: string;
let token: string;
before(async () => {
  ui = await startUi("en");
  origin = new URL(ui.url).origin;
});
after(() => ui.close());

const post = (path: string, body: unknown, auth = token) =>
  fetch(origin + path, { method: "POST", headers: { authorization: `Bearer ${auth}` }, body: JSON.stringify(body) });

test("the launch code works once, and nothing works without a token", async () => {
  const code = new URL(ui.url).hash.slice(1);
  assert.equal((await post("/api/session", { code: "wrong" }, "")).status, 401);
  const res = await post("/api/session", { code }, "");
  assert.equal(res.status, 200);
  token = (await res.json()).token;
  assert.equal((await post("/api/session", { code }, "")).status, 401);

  assert.equal((await fetch(origin + "/api/servers")).status, 401);
  assert.equal((await post("/api/stop", { ids: ["1.1"] }, "wrong")).status, 401);
  assert.equal((await fetch(origin + "/api/servers", { headers: { authorization: `Bearer ${token}` } })).status, 200);
});

test("requests under another host name are refused", async () => {
  const { port } = new URL(origin);
  for (const host of [`evil.example:${port}`, `localhost:${port}`]) {
    const req = request({ host: "127.0.0.1", port, path: "/", headers: { host } }).end();
    const [res] = await once(req, "response");
    res.resume();
    assert.equal(res.statusCode, 403);
  }
});

test("the page is locked down and carries no secret", async () => {
  const res = await fetch(origin);
  const html = await res.text();
  const csp = res.headers.get("content-security-policy")!;
  const nonce = /script-src 'nonce-([^']+)'/.exec(csp)![1]!;
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.ok(html.includes(`<script type="module" nonce="${nonce}">`));
  assert.ok(!html.includes(token));
  assert.equal(res.headers.get("access-control-allow-origin"), null);
  assert.equal(res.headers.get("set-cookie"), null);
  const other = await fetch(origin);
  assert.ok(!other.headers.get("content-security-policy")!.includes(nonce));
});

test("bad and oversized bodies are refused", async () => {
  assert.equal((await post("/api/stop", { ids: "1.1" })).status, 400);
  assert.equal((await post("/api/stop", { ids: ["x".repeat(20_000)] })).status, 400);
  assert.equal((await fetch(origin + "/nope", { headers: { authorization: `Bearer ${token}` } })).status, 404);
  assert.deepEqual((await (await post("/api/stop", { ids: ["999.1", "constructor"] })).json()).results.map((r: { result: string }) => r.result), ["gone", "gone"]);
});

test("stops a real server, but asks first when someone is connected", { timeout: 60_000 }, async () => {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "leftrunning-ui-")));
  const script = join(dir, "node_modules", "demo", "server.js");
  mkdirSync(join(dir, "node_modules", "demo"), { recursive: true });
  writeFileSync(join(dir, "package.json"), "{}");
  writeFileSync(script, `const s = require("net").createServer((c) => c.on("error", () => {}).write("hi")).listen(0, "127.0.0.1", () => process.stdout.write(String(s.address().port)));`);
  const child = spawn(process.execPath, [script], { cwd: dir, stdio: ["ignore", "pipe", "inherit"] });
  try {
    const port = Number(String((await once(child.stdout, "data"))[0]));
    const list = await (await fetch(origin + "/api/servers", { headers: { authorization: `Bearer ${token}` } })).json();
    const server = list.servers.find((s: { ports: number[] }) => s.ports.includes(port));
    assert.equal(server.key, String(child.pid));
    assert.ok(!list.servers.some((s: { key: string }) => s.key === String(process.pid)), "does not list itself");

    const socket = connect(port, "127.0.0.1");
    socket.on("error", () => {});
    // Not "connect": the system completes that before the server has accepted, and so owns, the connection.
    await once(socket, "data");
    const refused = await (await post("/api/stop", { ids: [server.id] })).json();
    assert.deepEqual(refused.results, [{ id: server.id, result: "in-use" }]);
    assert.ok(isAlive(child.pid!));

    const exited = once(child, "exit");
    const done = await (await post("/api/stop", { ids: [server.id], inUse: true })).json();
    assert.deepEqual(done.results, [{ id: server.id, result: "stopped" }]);
    assert.match(done.notice, /^Stopped 1 server/);
    await exited;
    socket.destroy();
  } finally {
    child.kill("SIGKILL");
    rmSync(dir, { recursive: true, force: true });
  }
});

test("quits by itself when nobody is looking", async () => {
  const idle = await startUi("en", { idleMs: 60, tickMs: 20 });
  await idle.closed;
  await assert.rejects(fetch(new URL(idle.url).origin));
});

test("both languages have every text for the page", () => {
  assert.deepEqual(Object.keys(messages.tr.web), Object.keys(messages.en.web));
});
