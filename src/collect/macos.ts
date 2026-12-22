import { stat } from "node:fs/promises";
import { basename } from "node:path";
import type { Proc, Snapshot } from "../types.ts";
import { addTo, pushTo, run } from "./exec.ts";

/** ps etime: [[dd-]hh:]mm:ss */
export function parseEtime(text: string): number {
  const [clock = "", days = "0"] = text.trim().split("-").reverse();
  const seconds = clock.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  return (Number(days) * 86_400 + seconds) * 1000;
}

export function parsePs(output: string, now: number): { procs: Map<number, Proc>; uids: Map<number, number> } {
  const procs = new Map<number, Proc>();
  const uids = new Map<number, number>();
  for (const line of output.split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    if (!m) continue;
    const pid = Number(m[1]);
    const command = m[6]!.trim();
    procs.set(pid, {
      pid,
      ppid: Number(m[2]),
      name: basename(command.split(" ")[0] ?? ""),
      command,
      rssBytes: Number(m[4]) * 1024,
      startedAt: now - parseEtime(m[5]!),
    });
    uids.set(pid, Number(m[3]));
  }
  return { procs, uids };
}

/** Parses `lsof -F pcnT`. */
export function parseSockets(output: string) {
  const listening = new Map<number, Set<number>>();
  const established = new Map<number, number[]>();
  const names = new Map<number, string>();
  let pid = 0;
  let address = "";
  for (const line of output.split("\n")) {
    const value = line.slice(1);
    if (line[0] === "p") pid = Number(value);
    else if (line[0] === "c") names.set(pid, value.replace(/\\x20/g, " "));
    else if (line[0] === "n") address = value;
    else if (line.startsWith("TST=")) {
      const port = Number(/:(\d+)$/.exec(address.split("->")[0] ?? "")?.[1]);
      if (!port) continue;
      if (value === "ST=LISTEN") addTo(listening, pid, port);
      else if (value === "ST=ESTABLISHED") pushTo(established, pid, port);
    }
  }
  return { listening, established, names };
}

export interface Cwd {
  path: string;
  device: string;
  inode: string;
}

/** Parses `lsof -d cwd -F pDin`. */
export function parseCwds(output: string): Map<number, Cwd> {
  const cwds = new Map<number, Cwd>();
  let current: Cwd | undefined;
  for (const line of output.split("\n")) {
    const value = line.slice(1);
    if (line[0] === "p") cwds.set(Number(value), (current = { path: "", device: "", inode: "" }));
    else if (!current) continue;
    else if (line[0] === "D") current.device = value;
    else if (line[0] === "i") current.inode = value;
    else if (line[0] === "n") current.path = value;
  }
  return cwds;
}

/** lsof keeps reporting the old path after a folder is deleted, so compare identities to notice a replacement. */
async function isDeleted(cwd: Cwd): Promise<boolean> {
  try {
    const now = await stat(cwd.path, { bigint: true });
    // Only trust the inode on the same volume: some network file systems number files differently.
    return Boolean(cwd.device && cwd.inode) && BigInt(cwd.device) === now.dev && BigInt(cwd.inode) !== now.ino;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
  }
}

export async function collectMacos(): Promise<Snapshot> {
  const [ps, sockets, launchd] = await Promise.all([
    run("ps", ["-axww", "-o", "pid=,ppid=,uid=,rss=,etime=,command="]),
    run("lsof", ["-nP", "+c", "0", "-iTCP", "-F", "pcnT"]),
    run("launchctl", ["list"]).catch(() => ""),
  ]);
  const takenAt = Date.now();
  const { procs, uids } = parsePs(ps, takenAt);
  const { listening, established, names } = parseSockets(sockets);
  for (const [pid, name] of names) {
    const proc = procs.get(pid);
    if (proc) proc.name = name;
  }
  const cwds = listening.size
    ? parseCwds(await run("lsof", ["-a", "-d", "cwd", "-p", [...listening.keys()].join(","), "-F", "pDin"]))
    : new Map<number, Cwd>();
  const cwdDeleted = new Set<number>();
  await Promise.all(
    [...cwds].map(async ([pid, cwd]) => {
      if (await isDeleted(cwd)) cwdDeleted.add(pid);
    }),
  );
  const uid = process.getuid!();
  return {
    takenAt,
    procs,
    own: new Set([...uids].filter(([, owner]) => owner === uid).map(([pid]) => pid)),
    listening,
    established,
    cwds: new Map([...cwds].map(([pid, cwd]) => [pid, cwd.path])),
    cwdDeleted,
    managed: new Set([...launchd.matchAll(/^(\d+)\t/gm)].map((m) => Number(m[1]))),
  };
}
