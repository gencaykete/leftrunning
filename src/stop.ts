import { setTimeout as sleep } from "node:timers/promises";
import { run } from "./collect/exec.ts";
import type { Server, Snapshot } from "./types.ts";

/** Start times are derived from elapsed seconds on some platforms, so allow for rounding. */
const START_TOLERANCE_MS = 3000;

/** The pids of a server that are still the same processes as when it was listed. Ids can be reused. */
export function stillSame(server: Server, before: Snapshot, now: Snapshot): number[] {
  return server.pids.filter((pid) => {
    const a = before.procs.get(pid);
    const b = now.procs.get(pid);
    return a && b && now.own.has(pid) && Math.abs(a.startedAt - b.startedAt) <= START_TOLERANCE_MS;
  });
}

export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Stops processes and returns those still alive afterwards. */
export async function stop(pids: number[], force: boolean, waitMs = 5000): Promise<number[]> {
  if (process.platform === "win32") {
    // Console programs on Windows have no equivalent of SIGTERM, so this is always forced.
    await Promise.all(pids.map((pid) => run("taskkill", ["/F", "/PID", String(pid)]).catch(() => "")));
  } else {
    for (const pid of pids) {
      try {
        process.kill(pid, force ? "SIGKILL" : "SIGTERM");
      } catch {}
    }
  }
  const deadline = Date.now() + waitMs;
  let alive = pids.filter(isAlive);
  while (alive.length && Date.now() < deadline) {
    await sleep(100);
    alive = alive.filter(isAlive);
  }
  return alive;
}
