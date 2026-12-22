import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { analyze } from "./analyze.ts";
import { collect } from "./collect/index.ts";
import { clean, memory, shortPath } from "./format.ts";
import { messages, type Lang, type Messages } from "./i18n.ts";
import { page } from "./page.ts";
import { stillSame, stop } from "./stop.ts";
import type { Server, Snapshot } from "./types.ts";

const MAX_BODY = 16 * 1024;
const KEPT_SCANS = 20;

type Result = "stopped" | "gone" | "alive" | "failed" | "in-use";

export interface Ui {
  url: string;
  closed: Promise<void>;
  close(): void;
}

function same(a: string, b: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown> | null> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) return null;
  }
  try {
    const value = JSON.parse(body);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

/** A duration in words, for sentences. */
function span(ms: number, t: Messages): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return t.web.minutes(minutes);
  if (minutes < 1440) return t.web.hours(Math.floor(minutes / 60));
  return t.web.days(Math.floor(minutes / 1440));
}

function reasons(s: Server, t: Messages): string[] {
  if (s.status === "in-use") return [t.web.inUse(s.connections)];
  return s.reasons.flatMap((r) => {
    if (r.kind === "gone") return [t.web.gone];
    if (r.kind === "orphaned") return [t.web.orphaned];
    if (r.kind === "untouched") return [t.web.untouched(span(r.ms, t))];
    return []; // The age has a place of its own.
  });
}

/** Everything the page shows, already worded and formatted. */
function view(scan: number, servers: Server[], t: Messages, lang: Lang) {
  const forgotten = servers.filter((s) => s.status === "forgotten");
  const freed = memory(forgotten.reduce((sum, s) => sum + s.rssBytes, 0), lang);
  return {
    headline: forgotten.length ? t.web.headline(forgotten.length) : servers.length ? t.web.headlineNone : t.web.headlineEmpty,
    detail: forgotten.length ? t.web.detail(forgotten.length, freed) : servers.length ? t.web.detailNone(servers.length) : t.web.detailEmpty,
    stopAll: forgotten.length > 1 ? t.web.stopAll(forgotten.length) : null,
    servers: servers.map((s) => ({
      id: `${scan}.${s.rootPid}`,
      key: String(s.rootPid),
      name: s.path ? clean(s.project) : clean(s.framework),
      framework: s.path ? clean(s.framework) : "",
      path: shortPath(s, t),
      ports: s.ports,
      age: t.web.up(span(s.ageMs, t)),
      memory: memory(s.rssBytes, lang),
      bytes: s.rssBytes,
      status: s.status,
      reasons: reasons(s, t),
    })),
  };
}

export async function startUi(lang: Lang, { idleMs = 180_000, tickMs = 10_000 } = {}): Promise<Ui> {
  const t = messages[lang];
  const token = randomBytes(32).toString("base64url");
  let launch: string | null = randomBytes(32).toString("base64url");
  let quietTicks = 0;
  let scans = 0;
  let scanning: Promise<{ scan: number; servers: Server[] }> | null = null;
  const kept = new Map<number, { snap: Snapshot; servers: Server[] }>();

  const scan = () =>
    (scanning ??= (async () => {
      try {
        const snap = await collect();
        const servers = analyze(snap);
        const id = ++scans;
        kept.set(id, { snap, servers });
        kept.delete(id - KEPT_SCANS);
        return { scan: id, servers };
      } finally {
        scanning = null;
      }
    })());

  async function stopServers(ids: string[], force: boolean, inUseToo: boolean) {
    const now = await collect();
    const current = analyze(now);
    let freed = 0;
    let count = 0;
    const results = await Promise.all(
      ids.map(async (id): Promise<{ id: string; result: Result }> => {
        const [scanId, rootPid] = id.split(".").map(Number);
        const before = kept.get(scanId!);
        const server = before?.servers.find((s) => s.rootPid === rootPid);
        const pids = before && server ? stillSame(server, before.snap, now) : [];
        if (!server || !pids.length) return { id, result: "gone" };
        // Someone may have connected since the page was drawn.
        if (!inUseToo && current.find((s) => s.rootPid === rootPid)?.status === "in-use") return { id, result: "in-use" };
        if ((await stop(pids, force)).length) {
          return { id, result: force || process.platform === "win32" ? "failed" : "alive" };
        }
        freed += server.rssBytes;
        count++;
        return { id, result: "stopped" };
      }),
    );
    return { results, notice: count ? t.stopped(count, memory(freed, lang)) : "" };
  }

  async function handle(req: IncomingMessage, res: ServerResponse, host: string): Promise<void> {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(body));
    };
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("referrer-policy", "no-referrer");
    res.setHeader("cross-origin-opener-policy", "same-origin");
    res.setHeader("cross-origin-resource-policy", "same-origin");

    // A site that points its own name at 127.0.0.1 still sends that name here.
    if (req.headers.host !== host) return send(403, { error: "host" });

    const route = `${req.method} ${req.url}`;
    if (route === "GET /") {
      const nonce = randomBytes(16).toString("base64");
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy":
          `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data:; connect-src 'self'; ` +
          "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      });
      res.end(page(lang, t, nonce));
      return;
    }
    if (route === "POST /api/session") {
      const code = (await readJson(req))?.code;
      if (typeof code !== "string" || !launch || !same(code, launch)) return send(401, { error: "code" });
      launch = null;
      quietTicks = 0;
      return send(200, { token });
    }
    if (!same(req.headers.authorization ?? "", `Bearer ${token}`)) return send(401, { error: "token" });
    quietTicks = 0;
    if (route === "GET /api/servers") {
      const found = await scan();
      return send(200, view(found.scan, found.servers, t, lang));
    }
    if (route === "POST /api/stop") {
      const body = await readJson(req);
      const ids = body?.ids;
      if (!body || !Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return send(400, { error: "body" });
      return send(200, await stopServers([...new Set(ids)], body.force === true, body.inUse === true));
    }
    send(404, { error: "route" });
  }

  const http = createServer((req, res) => {
    handle(req, res, `127.0.0.1:${(http.address() as AddressInfo | null)?.port}`).catch((error: Error) => {
      if (res.headersSent) res.destroy();
      else res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ error: error.message }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(0, "127.0.0.1", resolve);
  });

  const closed = new Promise<void>((resolve) => http.once("close", resolve));
  const close = () => {
    clearInterval(timer);
    http.close();
    http.closeAllConnections();
  };
  // Counts ticks rather than reading the clock, so waking a sleeping laptop does not look like hours of silence.
  const timer = setInterval(() => {
    if (++quietTicks * tickMs >= idleMs) close();
  }, tickMs);
  return { url: `http://127.0.0.1:${(http.address() as AddressInfo).port}/#${launch}`, closed, close };
}
