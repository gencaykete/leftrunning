import { execFile } from "node:child_process";

/** Resolves with stdout. lsof exits 1 when it could only see part of the system, so output wins over exit code. */
export function run(file: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { maxBuffer: 64 * 1024 * 1024, timeout: 30_000, windowsHide: true, env: { ...process.env, LC_ALL: "C" } },
      (error, stdout) => {
        if (error && (error.killed || !stdout) && error.code !== 1) reject(error);
        else resolve(stdout);
      },
    );
  });
}

export function addTo(map: Map<number, Set<number>>, key: number, value: number): void {
  const set = map.get(key);
  if (set) set.add(value);
  else map.set(key, new Set([value]));
}

export function pushTo(map: Map<number, number[]>, key: number, value: number): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
