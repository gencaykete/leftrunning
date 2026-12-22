#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { analyze } from "./analyze.ts";
import { collect } from "./collect/index.ts";
import { clean, color, memory, rows } from "./format.ts";
import { detectLang, messages, type Lang } from "./i18n.ts";
import { openBrowser } from "./open.ts";
import { pick } from "./picker.ts";
import { stillSame, stop } from "./stop.ts";
import { startUi } from "./ui.ts";

async function main(): Promise<number> {
  let lang: Lang = detectLang(process.env);
  let options;
  try {
    options = parseArgs({
      options: {
        ui: { type: "boolean" },
        list: { type: "boolean" },
        json: { type: "boolean" },
        lang: { type: "string" },
        version: { type: "boolean", short: "v" },
        help: { type: "boolean", short: "h" },
      },
    }).values;
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  if (options.lang !== undefined) {
    if (options.lang !== "en" && options.lang !== "tr") {
      console.error(messages[lang].badOption(`--lang ${options.lang}`));
      return 2;
    }
    lang = options.lang;
  }
  const t = messages[lang];
  if (options.help) {
    console.log(t.help);
    return 0;
  }
  if (options.version) {
    console.log(JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version);
    return 0;
  }

  if (options.ui) {
    const ui = await startUi(lang);
    process.once("SIGINT", ui.close);
    process.once("SIGTERM", ui.close);
    console.log(t.uiOpen(ui.url));
    openBrowser(ui.url);
    await ui.closed;
    console.log("\n" + t.uiClosed);
    return 0;
  }

  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY && !options.list && !options.json);
  if (interactive) process.stdout.write(color("dim", t.scanning));
  const before = await collect();
  const servers = analyze(before);
  if (interactive) process.stdout.write("\r\x1b[K");

  if (options.json) {
    console.log(JSON.stringify(servers, null, 2));
    return 0;
  }
  if (!servers.length) {
    console.log(t.none);
    return 0;
  }
  const total = (list: typeof servers) => memory(list.reduce((sum, s) => sum + s.rssBytes, 0), lang);
  const forgotten = servers.filter((s) => s.status === "forgotten");
  console.log(color("bold", forgotten.length ? t.summary(forgotten.length, total(forgotten)) : t.noneForgotten(servers.length)) + "\n");

  if (!interactive) {
    console.log(rows(servers, t, lang, process.stdout.columns || 200).join("\n"));
    return 0;
  }

  const chosen = await pick(servers, t, lang);
  if (!chosen.length) {
    console.log("\n" + t.nothing);
    return 0;
  }

  console.log("\n" + color("dim", t.stopping));
  const now = await collect();
  const results = await Promise.all(
    chosen.map(async (server) => {
      const pids = stillSame(server, before, now);
      return { server, found: pids.length > 0, alive: await stop(pids, false) };
    }),
  );

  const stopped = [];
  let failures = 0;
  for (const { server, found, alive } of results) {
    const name = `${clean(server.project)} (:${server.ports.join(", :")})`;
    if (!found) {
      console.log(t.changed(name));
      continue;
    }
    let left = alive;
    if (left.length && process.platform !== "win32") {
      const prompt = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await prompt.question(t.stubborn(name));
      prompt.close();
      if (answer.trim().toLowerCase() === t.yes) {
        // Check identity again: the question may have been open for a while.
        const same = stillSame(server, before, await collect());
        left = await stop(left.filter((pid) => same.includes(pid)), true);
      }
    }
    if (left.length) {
      failures++;
      console.log(t.failed(name));
    } else stopped.push(server);
  }
  if (stopped.length) console.log(color("green", t.stopped(stopped.length, total(stopped))));
  return failures ? 1 : 0;
}

process.exitCode = await main().catch((error: Error) => {
  console.error(`leftrunning: ${error.message}`);
  return 1;
});
