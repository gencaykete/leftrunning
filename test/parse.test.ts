import assert from "node:assert/strict";
import { test } from "node:test";
import { parseNetTcp, parseStartTicks, parseUnit } from "../src/collect/linux.ts";
import { parseCwds, parseEtime, parsePs, parseSockets } from "../src/collect/macos.ts";
import { parseWindows } from "../src/collect/windows.ts";

test("ps elapsed time", () => {
  assert.equal(parseEtime("01:05"), 65_000);
  assert.equal(parseEtime("02:45:47"), 9_947_000);
  assert.equal(parseEtime("103-21:02:05"), (103 * 86_400 + 21 * 3600 + 125) * 1000);
});

test("ps rows keep the whole command", () => {
  const { procs, uids } = parsePs("  612     1   501  7216    01:00 node server.js --port 3000\n", 100_000);
  assert.deepEqual(procs.get(612), {
    pid: 612, ppid: 1, name: "node", command: "node server.js --port 3000", rssBytes: 7216 * 1024, startedAt: 40_000,
  });
  assert.equal(uids.get(612), 501);
});

test("lsof separates listeners from connections and ignores outgoing ports", () => {
  const out = ["p10", "cnode", "f1", "n[::1]:3000", "TST=LISTEN", "f2", "n127.0.0.1:3000->127.0.0.1:52000", "TST=ESTABLISHED",
    "p11", "cCode\\x20Helper", "f3", "n10.0.0.2:50000->1.1.1.1:443", "TST=ESTABLISHED"].join("\n");
  const r = parseSockets(out);
  assert.deepEqual([...r.listening.get(10)!], [3000]);
  assert.deepEqual(r.established.get(10), [3000]);
  assert.deepEqual(r.established.get(11), [50000]);
  assert.equal(r.names.get(11), "Code Helper");
  assert.deepEqual(parseCwds("p10\nfcwd\nD0x100000d\ni42\nn/Users/a/my app\n").get(10), { path: "/Users/a/my app", device: "0x100000d", inode: "42" });
});

test("/proc parsing", () => {
  const tcp = "header\n 0: 0100007F:0BB8 00000000:0000 0A 0:0 00:0 0 1000 0 4242 1\n 1: 0100007F:0BB8 0100007F:CB20 01 0:0 00:0 0 1000 0 4243 1\n";
  assert.deepEqual(parseNetTcp(tcp).get("4242"), { port: 3000, listening: true });
  assert.deepEqual(parseNetTcp(tcp).get("4243"), { port: 3000, listening: false });
  assert.equal(parseStartTicks("12 (a) b) S 1 1 1 0 -1 0 0 0 0 0 0 0 0 0 20 0 1 0 98765 0"), 98765);
  assert.deepEqual(parseUnit("0::/system.slice/blog.service\n"), { unit: "blog.service", user: false });
  assert.equal(parseUnit("0::/user.slice/user-1000.slice/session-3.scope\n"), null);
  assert.equal(parseUnit("0::/user.slice/user@1000.service/app.slice/app-kitty@1.service\n"), null);
});

test("Windows: other sessions are left out and reused parent ids are dropped", () => {
  const p = (pid: number, ppid: number, session: number, started: number) =>
    ({ pid, ppid, name: "node.exe", command: "node x.js", rss: 1, session, started });
  const snap = parseWindows(JSON.stringify({
    procs: [p(1, 0, 1, 10), p(2, 1, 1, 20), p(3, 4, 1, 30), p(4, 0, 1, 99), p(5, 0, 0, 10)],
    sockets: [{ pid: 2, port: 5173, state: "Listen" }, { pid: 2, port: 5173, state: "Established" }],
  }), 1000, 1);
  assert.deepEqual([...snap.own], [1, 2, 3, 4]);
  assert.equal(snap.procs.get(2)!.ppid, 1);
  assert.equal(snap.procs.get(3)!.ppid, 0);
  assert.equal(snap.procs.get(1)!.name, "node");
  assert.deepEqual(snap.established.get(2), [5173]);
});
