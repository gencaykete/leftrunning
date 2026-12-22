import { findProject, lastGitActivity, pathFromCommand, type Project } from "./project.ts";
import type { Proc, Reason, Server, Snapshot, Status } from "./types.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const FORGOTTEN_SCORE = 50;

const RUNTIMES =
  /^(node|nodejs|bun|deno|python[\d.]*|ruby|php[\d.]*|java|dotnet|beam\.smp|next-server.*|vite|esbuild|workerd|hugo|caddy|uvicorn|gunicorn|puma.*|air)$/i;
/** Things that stay up on purpose, and editor helpers. */
const NOT_DEV = /(^|[\\/])(mysqld|mariadbd|postgres|mongod|redis-server|valkey-server|memcached|nginx|httpd)\b|php-fpm|leftrunning\S*"? .*--ui|PM2 v|God Daemon|[\\/]\.(vscode|cursor|windsurf)[^\\/]*[\\/]extensions[\\/]|\.app\/Contents\/(Resources|Frameworks)\//;
const LAUNCHERS =
  /^(npm|npx|pnpm|yarn|bun|bunx) |^(\S*\/)?(ba|z|da)?sh -c |cmd(\.exe)?"? .*\/c |(npm|npx|pnpm|yarn)(-cli)?(\.c?js)?"? |nodemon|ts-node-dev|tsx[ "].*watch/i;

const FRAMEWORKS: [RegExp, string][] = [
  [/next-server|next(\.js)?"? (dev|start)|[\\/]next[\\/]dist/, "Next.js"],
  [/nuxt|nuxi/, "Nuxt"],
  [/astro/, "Astro"],
  [/storybook/, "Storybook"],
  [/react-scripts/, "Create React App"],
  [/ng(\.js)?"? serve/, "Angular"],
  [/remix|react-router/, "React Router"],
  [/expo|metro/, "Expo"],
  [/webpack/, "webpack"],
  [/vite/, "Vite"],
  [/manage\.py runserver/, "Django"],
  [/flask/, "Flask"],
  [/uvicorn|fastapi/, "Uvicorn"],
  [/gunicorn/, "Gunicorn"],
  [/jupyter/, "Jupyter"],
  [/http\.server/, "http.server"],
  [/rails|puma/, "Rails"],
  [/artisan serve/, "Laravel"],
  [/php\S* .*-S /, "PHP"],
  [/hugo/, "Hugo"],
];

function childrenOf(procs: Map<number, Proc>): Map<number, number[]> {
  const children = new Map<number, number[]>();
  for (const { pid, ppid } of procs.values()) {
    if (pid === ppid) continue;
    const list = children.get(ppid);
    if (list) list.push(pid);
    else children.set(ppid, [pid]);
  }
  return children;
}

function treeOf(root: number, children: Map<number, number[]>): number[] {
  const tree = [root];
  for (let i = 0; i < tree.length; i++) {
    for (const child of children.get(tree[i]!) ?? []) if (!tree.includes(child)) tree.push(child);
  }
  return tree;
}

/**
 * Climbs from a listener through `npm run dev` -> `sh -c vite`, so that stopping it does not leave the wrapper behind.
 * Never climbs past a parent with other children: they may be unrelated servers.
 */
function findRoot(proc: Proc, snap: Snapshot, children: Map<number, number[]>, selfPid: number): Proc {
  let root = proc;
  for (;;) {
    const parent = snap.procs.get(root.ppid);
    if (!parent || parent.pid <= 1 || parent.pid === selfPid || !snap.own.has(parent.pid)) return root;
    const sameServer = snap.listening.has(parent.pid) && RUNTIMES.test(parent.name) && !NOT_DEV.test(parent.command);
    const wrapper = LAUNCHERS.test(parent.command) && children.get(parent.pid)?.length === 1;
    if (!sameServer && !wrapper) return root;
    root = parent;
  }
}

function isOrphan(root: Proc, procs: Map<number, Proc>): boolean {
  const parent = procs.get(root.ppid);
  return !parent || parent.pid === 1 || /systemd"? --user/.test(parent.command);
}

export function score(input: { gone: boolean; orphaned: boolean; ageMs: number; untouchedMs: number | null; connections: number }): {
  score: number;
  reasons: Reason[];
  status: Status;
} {
  const reasons: Reason[] = [];
  let total = 0;
  if (input.gone) {
    total += 100;
    reasons.push({ kind: "gone" });
  }
  if (input.orphaned) {
    total += 40;
    reasons.push({ kind: "orphaned" });
  }
  if (input.untouchedMs !== null && input.untouchedMs >= 3 * DAY) {
    total += 30;
    reasons.push({ kind: "untouched", ms: input.untouchedMs });
  }
  if (input.ageMs >= 8 * HOUR) {
    total += input.ageMs >= DAY ? 30 : 15;
    reasons.push({ kind: "old", ms: input.ageMs });
  }
  // Someone is connected right now, usually an open browser tab. That outweighs every other sign.
  const status = input.connections > 0 ? "in-use" : total >= FORGOTTEN_SCORE ? "forgotten" : "running";
  return { score: total, reasons, status };
}

const ORDER: Record<Status, number> = { forgotten: 0, running: 1, "in-use": 2 };

export function analyze(snap: Snapshot, selfPid = process.pid): Server[] {
  const children = childrenOf(snap.procs);
  const listenersByRoot = new Map<number, Proc[]>();

  for (const pid of snap.listening.keys()) {
    const proc = snap.procs.get(pid);
    if (!proc || !snap.own.has(pid) || NOT_DEV.test(proc.command)) continue;
    const root = findRoot(proc, snap, children, selfPid);
    listenersByRoot.set(root.pid, [...(listenersByRoot.get(root.pid) ?? []), proc]);
  }

  const servers: Server[] = [];
  for (const [rootPid, listeners] of listenersByRoot) {
    const root = snap.procs.get(rootPid)!;
    const pids = treeOf(rootPid, children);
    if (pids.includes(selfPid)) continue;
    if (snap.managed.has(rootPid) || listeners.some((l) => snap.managed.has(l.pid))) continue;
    if (/PM2 v|God Daemon/.test(snap.procs.get(root.ppid)?.command ?? "")) continue;

    const commands = [...listeners, root].map((p) => p.command).join("\n");
    let project: Project | null = null;
    for (const { pid } of listeners) {
      const cwd = snap.cwds.get(pid) ?? pathFromCommand(commands);
      project ??= cwd ? findProject(cwd, undefined, snap.cwdDeleted.has(pid)) : null;
    }
    const cwdKnown = listeners.some((l) => snap.cwds.has(l.pid));
    const isRuntime = listeners.some((l) => RUNTIMES.test(l.name));
    // `go run` and `cargo run` produce binaries with arbitrary names, inside the project.
    const isBuilt = project !== null && listeners.some((l) => l.command.startsWith(project.path) || /^(\.\/|\S*\/go-build)/.test(l.command));
    if (!isRuntime && !isBuilt) continue;
    if (!project && cwdKnown) continue;

    const ports = [...new Set(listeners.flatMap((l) => [...snap.listening.get(l.pid)!]))].sort((a, b) => a - b);
    const connections = listeners.reduce(
      (n, l) => n + (snap.established.get(l.pid) ?? []).filter((port) => ports.includes(port)).length,
      0,
    );
    const ageMs = Math.max(0, snap.takenAt - root.startedAt);
    const activity = project && !project.gone ? lastGitActivity(project.path) : null;
    servers.push({
      rootPid,
      pids,
      ports,
      project: project?.name ?? "?",
      path: project?.path ?? null,
      framework: FRAMEWORKS.find(([pattern]) => pattern.test(commands))?.[1] ?? listeners[0]!.name,
      command: listeners[0]!.command,
      ageMs,
      rssBytes: pids.reduce((sum, pid) => sum + (snap.procs.get(pid)?.rssBytes ?? 0), 0),
      connections,
      ...score({
        gone: project?.gone ?? false,
        orphaned: isOrphan(root, snap.procs),
        ageMs,
        untouchedMs: activity === null ? null : snap.takenAt - activity,
        connections,
      }),
    });
  }
  return servers.sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.rssBytes - a.rssBytes);
}
