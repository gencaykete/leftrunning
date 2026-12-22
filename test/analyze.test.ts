import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { analyze, score } from "../src/analyze.ts";
import { clean } from "../src/format.ts";
import { detectLang, messages } from "../src/i18n.ts";
import { press, type State } from "../src/picker.ts";
import { findProject, pathFromCommand } from "../src/project.ts";
import { stillSame } from "../src/stop.ts";
import type { Server, Snapshot } from "../src/types.ts";

const HOUR = 3_600_000;
const base = realpathSync(mkdtempSync(join(tmpdir(), "leftrunning-")));
const app = join(base, "blog");
mkdirSync(app);
writeFileSync(join(app, "package.json"), "{}");
after(() => rmSync(base, { recursive: true, force: true }));

type Row = [pid: number, ppid: number, command: string, extra?: { port?: number; cwd?: string; name?: string; connected?: boolean }];
function snapshot(rows: Row[], ageMs = 2 * HOUR): Snapshot {
  const takenAt = 1e12;
  const s: Snapshot = { takenAt, procs: new Map(), own: new Set(), listening: new Map(), established: new Map(), cwds: new Map(), cwdDeleted: new Set(), managed: new Set() };
  for (const [pid, ppid, command, x = {}] of rows) {
    const name = x.name ?? command.split(" ")[0]!.split("/").at(-1)!;
    s.procs.set(pid, { pid, ppid, name, command, rssBytes: 100, startedAt: takenAt - ageMs });
    s.own.add(pid);
    if (x.port) {
      s.listening.set(pid, new Set([x.port]));
      s.cwds.set(pid, x.cwd ?? app);
    }
    if (x.connected) s.established.set(pid, [x.port!]);
  }
  return s;
}

test("stopping covers the npm and sh wrappers but never the user's shell", () => {
  const [s] = analyze(snapshot([[10, 1, "-zsh"], [11, 10, "npm run dev"], [12, 11, "sh -c vite"], [13, 12, "node node_modules/.bin/vite", { port: 5173 }], [14, 13, "esbuild --service"]]), -1);
  assert.equal(s!.rootPid, 11);
  assert.deepEqual(s!.pids, [11, 12, 13, 14]);
  assert.equal(s!.rssBytes, 400);
  assert.equal(s!.framework, "Vite");
  assert.equal(s!.status, "running");
});

test("servers under one shared launcher stay separate", () => {
  const found = analyze(snapshot([[11, 1, "npm run dev"], [12, 11, "node a.js", { port: 3000 }], [13, 11, "node b.js", { port: 3001 }]]), -1);
  assert.deepEqual(found.map((s) => s.pids).sort(), [[12], [13]]);
});

test("databases, service managers, editors and our own process tree are never listed", () => {
  const snap = snapshot([
    [2, 1, "/opt/homebrew/bin/mysqld", { port: 3306 }],
    [3, 1, "node /Users/a/.vscode/extensions/x/server.js", { port: 4000 }],
    [4, 1, "PM2 v5: God Daemon"], [5, 4, "node api.js", { port: 4001 }],
    [6, 1, "node service.js", { port: 4002 }],
    [9, 1, "node /a/node_modules/.bin/leftrunning --ui", { port: 4004 }],
    [7, 1, "node wrapper.js", { port: 4003 }], [8, 7, "node leftrunning"],
  ]);
  snap.managed.add(6);
  assert.deepEqual(analyze(snap, 8), []);
});

test("a deleted folder is forgotten, unless someone is connected", () => {
  const cwd = join(base, "deleted");
  const idle = analyze(snapshot([[5, 1, "node x.js", { port: 3000, cwd }]]), -1)[0]!;
  assert.equal(idle.status, "forgotten");
  assert.equal(idle.project, "deleted");
  const used = analyze(snapshot([[5, 1, "node x.js", { port: 3000, cwd, connected: true }]]), -1)[0]!;
  assert.equal(used.status, "in-use");
});

test("no single weak sign is enough", () => {
  const none = { gone: false, orphaned: false, ageMs: HOUR, untouchedMs: null, connections: 0 };
  assert.equal(score(none).status, "running");
  assert.equal(score({ ...none, orphaned: true }).status, "running");
  assert.equal(score({ ...none, ageMs: 100 * HOUR }).status, "running");
  assert.equal(score({ ...none, orphaned: true, ageMs: 9 * HOUR }).status, "forgotten");
  assert.equal(score({ ...none, ageMs: 100 * HOUR, untouchedMs: 100 * HOUR }).status, "forgotten");
});

test("projects", () => {
  mkdirSync(join(base, "shop/.git"), { recursive: true });
  mkdirSync(join(base, "shop/apps/web/src"), { recursive: true });
  writeFileSync(join(base, "shop/apps/web/package.json"), "{}");
  assert.equal(findProject(join(base, "shop/apps/web/src"))!.name, "shop/web");
  assert.equal(findProject(base, base), null);
  assert.equal(findProject(join(base, ".config/thing"), base), null);
  assert.equal(findProject(join(base, ".agent/worktrees/x"), base)!.gone, true);
  assert.equal(pathFromCommand(String.raw`"C:\Program Files\nodejs\node.exe" "C:\dev\my app\node_modules\vite\bin\vite.js"`), String.raw`C:\dev\my app`);
  assert.equal(pathFromCommand(String.raw`node C:\Users\a\AppData\Roaming\npm\node_modules\serve\main.js`), null);
});

test("a reused process id is not stopped", () => {
  const before = snapshot([[5, 1, "node x.js", { port: 3000 }], [6, 5, "node y.js"]]);
  const now = snapshot([[5, 1, "node x.js", { port: 3000 }], [6, 1, "vim"]]);
  now.procs.get(6)!.startedAt += HOUR;
  assert.deepEqual(stillSame({ pids: [5, 6, 7] } as Server, before, now), [5]);
});

test("picker starts empty and 'a' only takes forgotten servers", () => {
  const servers = [{ status: "forgotten" }, { status: "running" }, { status: "in-use" }] as Server[];
  const state: State = { cursor: 0, selected: new Set() };
  assert.equal(press(state, { name: "return" }, servers), "accept");
  assert.equal(state.selected.size, 0);
  press(state, { name: "a" }, servers);
  assert.deepEqual([...state.selected], [0]);
  press(state, { name: "a" }, servers);
  assert.equal(state.selected.size, 0);
  press(state, { name: "up" }, servers);
  press(state, { name: "space" }, servers);
  assert.deepEqual([...state.selected], [2]);
  assert.equal(press(state, { name: "c", ctrl: true }, servers), "cancel");
});

test("language and terminal safety", () => {
  assert.equal(detectLang({ LANG: "tr_TR.UTF-8" }, "en-US"), "tr");
  assert.equal(detectLang({ LANG: "C.UTF-8" }, "tr-TR"), "tr");
  assert.equal(detectLang({ LANG: "en_US.UTF-8" }, "tr-TR"), "en");
  assert.deepEqual(Object.keys(messages.tr), Object.keys(messages.en));
  assert.equal(clean("a\x1b[2Jb\u202e"), "a[2Jb");
});
