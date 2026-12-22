import { emitKeypressEvents } from "node:readline";
import { color, memory, rows, shortPath } from "./format.ts";
import type { Lang, Messages } from "./i18n.ts";
import type { Server } from "./types.ts";

export interface State {
  cursor: number;
  selected: Set<number>;
}

export type Outcome = "continue" | "accept" | "cancel";

/** Applies one key press. Nothing starts selected. */
export function press(state: State, key: { name?: string; ctrl?: boolean }, servers: Server[]): Outcome {
  if (key.name === "q" || key.name === "escape" || (key.ctrl && key.name === "c")) return "cancel";
  if (key.name === "return" || key.name === "enter") return "accept";
  if (key.name === "up" || key.name === "k") state.cursor = (state.cursor + servers.length - 1) % servers.length;
  if (key.name === "down" || key.name === "j") state.cursor = (state.cursor + 1) % servers.length;
  if (key.name === "space" && !state.selected.delete(state.cursor)) state.selected.add(state.cursor);
  if (key.name === "a") {
    const forgotten = servers.flatMap((s, i) => (s.status === "forgotten" ? [i] : []));
    const all = forgotten.every((i) => state.selected.has(i));
    for (const i of forgotten) all ? state.selected.delete(i) : state.selected.add(i);
  }
  return "continue";
}

export function pick(servers: Server[], t: Messages, lang: Lang): Promise<Server[]> {
  const { stdin, stdout } = process;
  const state: State = { cursor: 0, selected: new Set() };
  let drawn = 0;

  const draw = () => {
    const width = stdout.columns || 80;
    const visible = Math.max(3, (stdout.rows || 24) - 7);
    const start = Math.max(0, Math.min(state.cursor - Math.floor(visible / 2), servers.length - visible));
    const lines = rows(servers, t, lang, width - 7).map((row, i) => {
      const line = `${i === state.cursor ? "❯" : " "} [${state.selected.has(i) ? "x" : " "}] ${row}`;
      if (i === state.cursor) return color("bold", line);
      return servers[i]!.status === "forgotten" ? line : color("dim", line);
    });
    const chosen = servers.filter((_, i) => state.selected.has(i));
    const mem = memory(chosen.reduce((sum, s) => sum + s.rssBytes, 0), lang);
    const frame = [
      ...lines.slice(start, start + visible),
      "",
      color("dim", shortPath(servers[state.cursor]!, t).slice(0, width - 1)),
      (chosen.length ? t.selected(chosen.length, mem) : t.keys).slice(0, width - 1),
    ];
    stdout.write((drawn ? `\x1b[${drawn}A` : "") + "\x1b[J" + frame.join("\n") + "\n");
    drawn = frame.length;
  };

  return new Promise((resolve) => {
    const finish = (result: Server[]) => {
      stdin.off("keypress", onKey);
      stdout.off("resize", draw);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\x1b[?25h");
      resolve(result);
    };
    const onKey = (_: string, key: { name?: string; ctrl?: boolean }) => {
      const outcome = press(state, key, servers);
      if (outcome === "continue") draw();
      else finish(outcome === "accept" ? servers.filter((_, i) => state.selected.has(i)) : []);
    };
    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("keypress", onKey);
    stdout.on("resize", draw);
    stdout.write("\x1b[?25l");
    draw();
  });
}
