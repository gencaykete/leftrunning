import { homedir } from "node:os";
import { styleText } from "node:util";
import type { Lang, Messages } from "./i18n.ts";
import type { Server } from "./types.ts";

/** Names and paths come from other processes, so strip anything that could drive the terminal. */
export function clean(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
}

export function duration(ms: number, t: Messages): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes}${t.units.m}`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}${t.units.h}`;
  return `${Math.floor(minutes / 1440)}${t.units.d}`;
}

export function memory(bytes: number, lang: Lang): string {
  const mb = bytes / 1024 ** 2;
  const [value, unit, digits] = mb >= 1000 ? [mb / 1024, "GB", 1] : [mb, "MB", 0];
  return `${value.toLocaleString(lang, { maximumFractionDigits: digits, useGrouping: false })} ${unit}`;
}

export function why(s: Server, t: Messages): string {
  if (s.status === "in-use") return t.inUse(s.connections);
  const reasons = s.reasons.map((r) => {
    if (r.kind === "old") return t.old(duration(r.ms, t));
    if (r.kind === "untouched") return t.untouched(duration(r.ms, t));
    return t[r.kind];
  });
  return reasons.join(" · ") || t.running;
}

export function shortPath(s: Server, t: Messages): string {
  if (!s.path) return t.unknownPath;
  const home = homedir();
  return clean(s.path.startsWith(home) ? "~" + s.path.slice(home.length) : s.path);
}

function cell(text: string, width: number, right = false): string {
  const cut = text.length > width ? text.slice(0, width - 1) + "…" : text;
  return right ? cut.padStart(width) : cut.padEnd(width);
}

/** One line per server, aligned, at most `width` columns. */
export function rows(servers: Server[], t: Messages, lang: Lang, width: number): string[] {
  const table = servers.map((s) => ({
    port: s.ports.slice(0, 2).map((p) => `:${p}`).join(" ") + (s.ports.length > 2 ? "…" : ""),
    name: clean(s.project),
    framework: clean(s.framework),
    age: duration(s.ageMs, t),
    mem: memory(s.rssBytes, lang),
    why: why(s, t),
  }));
  const max = (key: keyof (typeof table)[number], limit: number) => Math.min(limit, Math.max(...table.map((r) => r[key].length)));
  const w = { port: max("port", 14), name: max("name", 24), framework: max("framework", 16), age: max("age", 6), mem: max("mem", 8) };
  return table.map((r) =>
    [cell(r.port, w.port), cell(r.name, w.name), cell(r.framework, w.framework), cell(r.age, w.age, true), cell(r.mem, w.mem, true), r.why]
      .join("  ")
      .slice(0, Math.max(20, width)),
  );
}

export function color(style: Parameters<typeof styleText>[0], text: string): string {
  return process.stdout.isTTY && !process.env.NO_COLOR ? styleText(style, text) : text;
}
