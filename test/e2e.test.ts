import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { analyze } from "../src/analyze.ts";
import { collect } from "../src/collect/index.ts";
import { isAlive, stillSame, stop } from "../src/stop.ts";

const windows = process.platform === "win32";

test("finds a real server, notices a visitor and a deleted folder, and stops it", { timeout: 60_000 }, async () => {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), "leftrunning-e2e-")));
  const script = join(dir, "node_modules", "demo", "server.js");
  mkdirSync(join(dir, "node_modules", "demo"), { recursive: true });
  writeFileSync(join(dir, "package.json"), "{}");
  writeFileSync(script, `const s = require("net").createServer((c) => c.write("hi")).listen(0, "127.0.0.1", () => process.stdout.write(String(s.address().port)));`);
  const child = spawn(process.execPath, [script], { cwd: dir, stdio: ["ignore", "pipe", "inherit"] });
  try {
    const port = Number(String((await once(child.stdout, "data"))[0]));
    assert.ok(port > 0, "server reported its port");
    const look = async () => {
      const snap = await collect();
      return { snap, server: analyze(snap, -1).find((s) => s.ports.includes(port)) };
    };

    const { snap, server } = await look();
    assert.ok(server, "server is listed");
    assert.equal(server.rootPid, child.pid);
    assert.equal(server.connections, 0);
    assert.ok(server.rssBytes > 1024 ** 2);
    assert.ok(server.ageMs < 60_000);
    // Temp folders live in AppData on Windows, which is deliberately not treated as a project.
    if (!windows) assert.equal(server.path, dir);

    const socket = connect(port, "127.0.0.1");
    // Not "connect": the system completes that before the server has accepted, and so owns, the connection.
    await once(socket, "data");
    assert.equal((await look()).server?.status, "in-use");
    socket.destroy();

    if (!windows) {
      rmSync(dir, { recursive: true });
      assert.deepEqual((await look()).server?.reasons, [{ kind: "gone" }]);
      // A new folder with the same name, such as a recreated worktree, is not the one the server runs in.
      mkdirSync(dir);
      writeFileSync(join(dir, "package.json"), "{}");
      assert.deepEqual((await look()).server?.reasons, [{ kind: "gone" }]);
    }

    const pids = stillSame(server, snap, await collect());
    assert.deepEqual(pids, [child.pid]);
    const exited = once(child, "exit");
    assert.deepEqual(await stop(pids, false), []);
    await exited;
    assert.equal(isAlive(child.pid!), false);
  } finally {
    child.kill("SIGKILL");
    rmSync(dir, { recursive: true, force: true });
  }
});
