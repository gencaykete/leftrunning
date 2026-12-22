export interface Proc {
  pid: number;
  ppid: number;
  /** Executable name, without path. */
  name: string;
  command: string;
  rssBytes: number;
  startedAt: number;
}

export interface Snapshot {
  takenAt: number;
  /** Every process, so that parents and children can be followed. */
  procs: Map<number, Proc>;
  /** Processes belonging to the current user. */
  own: Set<number>;
  /** pid -> listening ports */
  listening: Map<number, Set<number>>;
  /** pid -> local ports with an established connection, one entry per connection */
  established: Map<number, number[]>;
  /** pid -> working directory, where the platform exposes it */
  cwds: Map<number, string>;
  /** Processes whose working directory was deleted, even if a new one now has the same path. */
  cwdDeleted: Set<number>;
  /** Processes started by launchd or systemd, which would restart them. */
  managed: Set<number>;
}

export type Reason =
  | { kind: "gone" }
  | { kind: "orphaned" }
  | { kind: "old"; ms: number }
  | { kind: "untouched"; ms: number };

export type Status = "forgotten" | "running" | "in-use";

export interface Server {
  /** Topmost process to stop. */
  rootPid: number;
  /** The root and everything below it. */
  pids: number[];
  ports: number[];
  project: string;
  path: string | null;
  framework: string;
  command: string;
  ageMs: number;
  rssBytes: number;
  connections: number;
  status: Status;
  score: number;
  reasons: Reason[];
}
