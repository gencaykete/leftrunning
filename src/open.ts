import { spawn } from "node:child_process";

/** Opens the default browser. Failing is fine: the address is printed as well. */
export function openBrowser(url: string): void {
  const [file, args] =
    process.platform === "darwin" ? ["open", [url]] as const
    : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] as const
    : ["xdg-open", [url]] as const;
  const child = spawn(file, args, { stdio: "ignore", detached: true });
  child.on("error", () => {});
  child.unref();
}
