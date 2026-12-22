import type { Proc, Snapshot } from "../types.ts";
import { addTo, pushTo, run } from "./exec.ts";

// Services live in session 0, so matching our own session keeps them out.
const SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$epoch = [DateTime]::new(1970, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)
$procs = @(Get-CimInstance Win32_Process | ForEach-Object {
  @{ pid = $_.ProcessId; ppid = $_.ParentProcessId; name = $_.Name; command = $_.CommandLine; rss = $_.WorkingSetSize; session = $_.SessionId
     started = if ($_.CreationDate) { [long]($_.CreationDate.ToUniversalTime() - $epoch).TotalMilliseconds } else { 0 } }
})
$sockets = @(Get-NetTCPConnection -State Listen,Established | ForEach-Object {
  @{ pid = $_.OwningProcess; port = $_.LocalPort; state = [string]$_.State }
})
@{ procs = $procs; sockets = $sockets } | ConvertTo-Json -Depth 3 -Compress
`;

interface Raw {
  procs: { pid: number; ppid: number; name: string; command: string | null; rss: number; session: number; started: number }[];
  sockets: { pid: number; port: number; state: string }[];
}

export function parseWindows(json: string, takenAt: number, selfPid: number): Snapshot {
  const raw = JSON.parse(json.replace(/^\uFEFF/, "")) as Raw;
  const session = raw.procs.find((p) => p.pid === selfPid)?.session;
  const procs = new Map<number, Proc>();
  const own = new Set<number>();
  for (const p of raw.procs) {
    procs.set(p.pid, {
      pid: p.pid,
      ppid: p.ppid,
      name: p.name.replace(/\.exe$/i, ""),
      command: p.command ?? p.name,
      rssBytes: p.rss,
      startedAt: p.started,
    });
    // Without a command line the process belongs to someone we may not touch.
    if (p.session === session && p.command) own.add(p.pid);
  }
  // Windows keeps the parent id after the parent exits and may reuse it.
  for (const proc of procs.values()) {
    const parent = procs.get(proc.ppid);
    if (!parent || parent.startedAt > proc.startedAt) proc.ppid = 0;
  }
  const listening = new Map<number, Set<number>>();
  const established = new Map<number, number[]>();
  for (const s of raw.sockets) {
    if (s.state === "Listen") addTo(listening, s.pid, s.port);
    else pushTo(established, s.pid, s.port);
  }
  return { takenAt, procs, own, listening, established, cwds: new Map(), cwdDeleted: new Set(), managed: new Set() };
}

export async function collectWindows(): Promise<Snapshot> {
  const encoded = Buffer.from(SCRIPT, "utf16le").toString("base64");
  const json = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded]);
  return parseWindows(json, Date.now(), process.pid);
}
