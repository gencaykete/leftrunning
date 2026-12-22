import { readFile, readdir, readlink } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Proc, Snapshot } from "../types.ts";
import { addTo, pushTo, run } from "./exec.ts";

// The kernel reports start times in USER_HZ, which is 100 on every architecture Node supports.
const TICKS_PER_SECOND = 100;

/** Parses /proc/net/tcp: inode -> local port and state. */
export function parseNetTcp(text: string): Map<string, { port: number; listening: boolean }> {
  const sockets = new Map<string, { port: number; listening: boolean }>();
  for (const line of text.split("\n").slice(1)) {
    const f = line.trim().split(/\s+/);
    const state = f[3];
    if (state !== "0A" && state !== "01") continue;
    const port = parseInt(f[1]!.split(":")[1]!, 16);
    if (f[9]) sockets.set(f[9], { port, listening: state === "0A" });
  }
  return sockets;
}

/** Field 22 of /proc/pid/stat. The name in field 2 may itself contain spaces and parentheses. */
export function parseStartTicks(stat: string): number {
  return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]);
}

/** The systemd unit from /proc/pid/cgroup, ignoring desktop apps, which are also run as units. */
export function parseUnit(cgroup: string): { unit: string; user: boolean } | null {
  const path = cgroup.trim().split("\n").at(-1)?.split(":").slice(2).join(":") ?? "";
  const unit = path.split("/").at(-1) ?? "";
  if (!unit.endsWith(".service") || unit.startsWith("app-")) return null;
  return { unit, user: path.includes("/user@") };
}

async function isServiceMain(pid: number, root: string): Promise<boolean> {
  try {
    const found = parseUnit(await readFile(join(root, String(pid), "cgroup"), "utf8"));
    if (!found) return false;
    const args = ["show", found.unit, "-p", "MainPID", "--value"];
    return Number(await run("systemctl", found.user ? ["--user", ...args] : args)) === pid;
  } catch {
    return false;
  }
}

export async function collectLinux(root = "/proc"): Promise<Snapshot> {
  const takenAt = Date.now();
  const uid = process.getuid!();
  const [uptime, tcp, tcp6, entries] = await Promise.all([
    readFile(join(root, "uptime"), "utf8"),
    readFile(join(root, "net/tcp"), "utf8"),
    readFile(join(root, "net/tcp6"), "utf8").catch(() => ""),
    readdir(root),
  ]);
  const bootedAt = takenAt - Number(uptime.split(" ")[0]) * 1000;
  const sockets = new Map([...parseNetTcp(tcp), ...parseNetTcp(tcp6)]);

  const procs = new Map<number, Proc>();
  const own = new Set<number>();
  const listening = new Map<number, Set<number>>();
  const established = new Map<number, number[]>();
  const cwds = new Map<number, string>();
  const cwdDeleted = new Set<number>();

  // Processes can exit while we read them, and other users' details are unreadable.
  await Promise.all(
    entries.filter((e) => /^\d+$/.test(e)).map(async (entry) => {
      const dir = join(root, entry);
      const pid = Number(entry);
      try {
        const [status, stat, cmdline] = await Promise.all([
          readFile(join(dir, "status"), "utf8"),
          readFile(join(dir, "stat"), "utf8"),
          readFile(join(dir, "cmdline"), "utf8"),
        ]);
        const field = (key: string) => new RegExp(`^${key}:\\s+(.*)$`, "m").exec(status)?.[1] ?? "";
        // Not the Name field: that is the main thread's name, which Node.js sets to "MainThread".
        const name = basename(cmdline.split("\0")[0]!.split(" ")[0]!) || field("Name");
        procs.set(pid, {
          pid,
          ppid: Number(field("PPid")),
          name,
          command: cmdline.replace(/\0+$/, "").replaceAll("\0", " ").trim() || name,
          rssBytes: (parseInt(field("VmRSS"), 10) || 0) * 1024,
          startedAt: bootedAt + (parseStartTicks(stat) / TICKS_PER_SECOND) * 1000,
        });
        if (Number(field("Uid").split(/\s+/)[0]) !== uid) return;
        own.add(pid);
        for (const fd of await readdir(join(dir, "fd"))) {
          const target = await readlink(join(dir, "fd", fd)).catch(() => "");
          const socket = sockets.get(/^socket:\[(\d+)\]$/.exec(target)?.[1] ?? "");
          if (socket?.listening) addTo(listening, pid, socket.port);
          else if (socket) pushTo(established, pid, socket.port);
        }
        if (listening.has(pid)) {
          const cwd = await readlink(join(dir, "cwd"));
          if (cwd.endsWith(" (deleted)")) cwdDeleted.add(pid);
          cwds.set(pid, cwd.replace(/ \(deleted\)$/, ""));
        }
      } catch {}
    }),
  );

  const managed = new Set<number>();
  await Promise.all(
    [...listening.keys()].map(async (pid) => {
      if (await isServiceMain(pid, root)) managed.add(pid);
    }),
  );
  return { takenAt, procs, own, listening, established, cwds, cwdDeleted, managed };
}
