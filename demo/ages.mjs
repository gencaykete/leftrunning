// Recording only: makes the sample servers look days old by shifting their start time in /proc/<pid>/stat.
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";

const HOURS = { "next.js dev": 98, "vite.js": 51, "astro.js": 75 };
const read = fs.promises.readFile;
fs.promises.readFile = async (path, ...rest) => {
  const text = await read(path, ...rest);
  const pid = /^\/proc\/(\d+)\/stat$/.exec(path)?.[1];
  if (!pid) return text;
  const command = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").replaceAll("\0", " ");
  const cwd = command.startsWith("node node_modules") ? fs.readlinkSync(`/proc/${pid}/cwd`) : "";
  const hours = cwd.endsWith("/shop") ? 3 : Object.entries(HOURS).find(([name]) => cwd && command.includes(name))?.[1];
  if (!hours) return text;
  const at = text.lastIndexOf(")") + 2;
  const fields = text.slice(at).split(" ");
  fields[19] = String(Number(fields[19]) - hours * 360_000);
  return text.slice(0, at) + fields.join(" ");
};
syncBuiltinESMExports();
