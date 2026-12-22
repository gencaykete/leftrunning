import type { Snapshot } from "../types.ts";
import { collectLinux } from "./linux.ts";
import { collectMacos } from "./macos.ts";
import { collectWindows } from "./windows.ts";

export function collect(): Promise<Snapshot> {
  switch (process.platform) {
    case "darwin":
      return collectMacos();
    case "linux":
      return collectLinux();
    case "win32":
      return collectWindows();
    default:
      return Promise.reject(new Error(`Unsupported platform: ${process.platform}`));
  }
}
