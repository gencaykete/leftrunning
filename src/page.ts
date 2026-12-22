import type { Lang, Messages } from "./i18n.ts";

const STYLE = `
:root {
  color-scheme: light dark;
  --sky: #1a2444; --wall: #33426b; --frame: #222d4f; --lamp: #ffd05f; --cool: #86a6cf; --off: #141c36; --moon: #f3f5fb; --haze: #b9c4de;
  --ground: #eef1f7; --ink: #1a2444; --soft: #55607d; --line: #cfd6e4; --press: #dfe5f0; --focus: #2f5fd0;
}
@media (prefers-color-scheme: dark) {
  :root { --sky: #141c36; --wall: #2b3860; --frame: #1b2546; --off: #10172d;
    --ground: #1c2542; --ink: #eef1f9; --soft: #aab5d1; --line: #364268; --press: #2d395f; --focus: #9dbcff; }
}
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; background: var(--ground); color: var(--ink);
  font: 400 1rem/1.5 "Avenir Next", "Segoe UI Variable Text", Cantarell, Ubuntu, system-ui, sans-serif; font-variant-numeric: tabular-nums; }
.inner { max-width: 64rem; margin: 0 auto; padding: 0 1.75rem; }
.night { background: var(--sky); color: var(--moon); padding-top: 3rem; }
.lead { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1.25rem 2rem; min-height: 6.5rem; }
h1 { margin: 0; font-size: clamp(2rem, 5vw, 3.1rem); line-height: 1.1; font-weight: 600; letter-spacing: -.022em; text-wrap: balance; }
.over { background: var(--sky); }
.lead p { max-width: 60ch; margin: .5rem 0 0; color: var(--haze); font-size: 1.125rem; }
.wall { background: var(--wall); margin-top: 2.25rem; padding: 2rem 2rem 1.25rem; border-top: .5rem solid var(--frame); }
.windows { display: flex; flex-wrap: wrap; gap: 1.5rem 1.25rem; }
.window { flex: var(--bytes) 1 0; min-width: 4.75rem; }
.glass { height: 7.5rem; border: 4px solid var(--frame); border-bottom-width: 9px; border-right-width: 1px; background-color: var(--off);
  background-image: linear-gradient(to right, transparent calc(100% - 3px), var(--frame) 0), linear-gradient(to bottom, transparent calc(50% - 2px), var(--frame) 0, var(--frame) calc(50% + 1px), transparent 0);
  background-size: 2.5rem 100%, 100% 100%; background-repeat: round, no-repeat; transition: background-color .5s, box-shadow .5s; }
.forgotten .glass { background-color: var(--lamp); box-shadow: 0 0 1.4rem rgb(255 208 95 / .38); }
.running .glass, .in-use .glass { background-color: var(--cool); }
.window span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .875rem; line-height: 1.35; }
.window span:nth-of-type(1) { margin-top: .6rem; }
.window span:nth-of-type(2) { color: var(--haze); }
.key { margin: 1.25rem 0 0; font-size: .875rem; color: var(--haze); }
main { padding-top: 1rem; padding-bottom: 4rem; }
h2 { margin: 2rem 0 .25rem; font-size: 1.25rem; font-weight: 600; letter-spacing: -.01em; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: grid; grid-template-columns: minmax(0, 1fr) 8rem 5.5rem auto; gap: .25rem 1.5rem; align-items: center; padding: 1.1rem 0; }
li + li { border-top: 1px solid var(--line); }
.name { font-size: 1.125rem; font-weight: 600; overflow-wrap: anywhere; }
.name small { font-size: .9375rem; font-weight: 400; color: var(--soft); margin-left: .5rem; }
.path { color: var(--soft); font-size: .9375rem; overflow-wrap: anywhere; }
.path a { color: var(--ink); text-underline-offset: .2em; margin-right: .75rem; }
.why { margin-top: .2rem; max-width: 65ch; }
.age, .memory { text-align: right; white-space: nowrap; }
.age { color: var(--soft); }
.memory { font-weight: 600; }
.ask { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; margin-top: .5rem; }
.ask p { margin: 0; flex: 1 1 18rem; }
button { font: inherit; font-weight: 600; padding: .5rem 1.1rem; border: 1.5px solid currentColor; border-radius: .3rem; background: none; color: var(--ink); cursor: pointer; }
button:hover { background: var(--press); }
button.lamp { background: var(--lamp); border-color: var(--lamp); color: #1a2444; padding: .7rem 1.35rem; }
button.lamp:hover { background: #ffdd8b; }
button[aria-disabled=true] { opacity: .55; cursor: default; }
:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
.night :focus-visible { outline-color: var(--moon); }
#notice { min-height: 1.5rem; margin: 1.25rem 0 0; font-weight: 600; }
#notice:empty { min-height: 0; margin: 0; }
code { font: 1rem ui-monospace, Menlo, Consolas, monospace; user-select: all; }
.away { visibility: hidden; }
[hidden] { display: none !important; }
@media (max-width: 40rem) {
  .inner { padding: 0 1.1rem; }
  .night { padding-top: 2rem; }
  .wall { padding: 1.25rem 1.1rem 1rem; }
  .window { flex: 0 0 max(4.5rem, calc(var(--share) * 55%)); }
  .windows { gap: 1rem; }
  .glass { height: 3.75rem; }
  li { grid-template-columns: minmax(0, 1fr) auto; }
  .what { grid-column: 1 / -1; }
  .age { grid-row: 2; grid-column: 1; text-align: left; }
  .memory { grid-row: 3; grid-column: 1; text-align: left; }
  li > button { grid-row: 2 / 4; grid-column: 2; }
}
@media (prefers-reduced-motion: reduce) { .glass { transition: none; } }
`;

// Runs in the browser. It only ever writes text through textContent: names and paths come from other programs.
const SCRIPT = `
const text = JSON.parse(document.getElementById("text").textContent);
const $ = (id) => document.getElementById(id);
const el = (tag, className, content) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
};
const state = { data: null, asking: new Map(), busy: new Set(), dark: new Map(), over: false };
const panes = new Map();
let token = null;
let timer = 0;
let failures = 0;
let generation = 0;

async function call(path, body) {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: token ? { authorization: "Bearer " + token } : {},
    body: body && JSON.stringify(body),
  });
  if (res.status === 401) throw new Error("denied");
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

function end(title, detail) {
  state.over = true;
  document.body.className = "over";
  clearTimeout(timer);
  $("headline").textContent = title;
  $("detail").textContent = detail;
  for (const id of ["all", "wall", "lists", "notice"]) $(id).hidden = true;
  $("again").hidden = false;
}

function button(label, key, onClick, className) {
  const node = el("button", className, label);
  node.type = "button";
  node.dataset.key = key;
  node.addEventListener("click", () => { if (node.getAttribute("aria-disabled") !== "true") onClick(); });
  return node;
}

function row(s) {
  const li = el("li");
  const what = el("div", "what");
  const name = el("div", "name", s.name);
  if (s.framework) name.append(el("small", "", s.framework));
  const path = el("div", "path");
  for (const port of s.ports) {
    const link = el("a", "", "localhost:" + port);
    link.href = "http://localhost:" + port;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.dataset.key = s.key + ":" + port;
    path.append(link);
  }
  path.append(el("span", "", s.path));
  what.append(name, path);
  if (s.reasons.length) what.append(el("div", "why", s.reasons.join(" ")));
  li.append(what, el("div", "age", s.age), el("div", "memory", s.memory));

  const asking = state.asking.get(s.key);
  const busy = state.busy.has(s.key);
  const main = button(busy ? text.stopping : text.stop, s.key + ":stop", () => {
    if (s.status === "in-use") ask(s.key, "in-use");
    else stop([s.key], {});
  });
  main.setAttribute("aria-label", (busy ? text.stopping : text.stop) + " " + s.name);
  if (busy) main.setAttribute("aria-disabled", "true");
  if (asking && !busy) main.classList.add("away");
  li.append(main);
  if (asking && !busy) {
    const box = el("div", "ask");
    const force = asking === "alive";
    box.append(
      el("p", "", asking === "failed" ? text.failed : force ? text.stubborn : text.askInUse),
      button(text.keep, s.key + ":keep", () => { state.asking.delete(s.key); draw(); focus(s.key + ":stop"); }),
    );
    if (asking !== "failed") box.append(button(force ? text.force : text.stopAnyway, s.key + ":sure", () => stop([s.key], { inUse: true, force })));
    li.append(box);
  }
  return li;
}

function focus(key) {
  const node = [...document.querySelectorAll("[data-key]")].find((n) => n.dataset.key === key && !n.hidden);
  if (node) node.focus({ preventScroll: true });
  return Boolean(node);
}

function ask(key, why) {
  state.asking.set(key, why);
  draw();
  focus(key + ":keep");
}

function drawWindows(servers) {
  const all = [...servers, ...[...state.dark.values()].filter((d) => !servers.some((s) => s.key === d.key))]
    .sort((a, b) => a.ports[0] - b.ports[0]);
  const most = Math.max(1, ...all.map((s) => s.bytes));
  for (const [key, node] of panes) if (!all.some((s) => s.key === key)) { node.remove(); panes.delete(key); }
  all.forEach((s, i) => {
    let node = panes.get(s.key);
    if (!node) {
      node = el("div");
      node.append(el("div", "glass"), el("span"), el("span"));
      panes.set(s.key, node);
    }
    node.className = "window " + (state.dark.has(s.key) ? "off" : s.status);
    node.style.setProperty("--bytes", Math.max(1, Math.round(s.bytes / 1048576)));
    node.style.setProperty("--share", (s.bytes / most).toFixed(3));
    node.children[1].textContent = s.name;
    node.children[2].textContent = state.dark.has(s.key) ? text.off : s.memory;
    if ($("windows").children[i] !== node) $("windows").insertBefore(node, $("windows").children[i] || null);
  });
  $("wall").hidden = all.length === 0;
}

function draw() {
  if (state.over || !state.data) return;
  const { servers, headline, detail, stopAll } = state.data;
  const held = document.activeElement && document.activeElement.dataset.key;
  $("headline").textContent = headline;
  $("detail").textContent = detail;
  $("all").hidden = !stopAll;
  $("all").textContent = stopAll || "";
  $("all").setAttribute("aria-disabled", String(state.busy.size > 0));
  drawWindows(servers);
  const forgotten = servers.filter((s) => s.status === "forgotten");
  const others = servers.filter((s) => s.status !== "forgotten");
  $("forgotten").replaceChildren(...forgotten.map(row));
  $("others").replaceChildren(...others.map(row));
  $("forgotten-part").hidden = !forgotten.length;
  $("others-part").hidden = !others.length;
  if (held && !focus(held)) $("headline").focus({ preventScroll: true });
}

async function refresh() {
  if (state.over) return;
  clearTimeout(timer);
  const mine = ++generation;
  const started = performance.now();
  try {
    const data = await call("/api/servers");
    failures = 0;
    if (mine !== generation) return;
    state.data = data;
    for (const key of state.asking.keys()) if (!data.servers.some((s) => s.key === key)) state.asking.delete(key);
    draw();
  } catch (error) {
    if (mine !== generation) return;
    if (error.message === "denied") return end(text.usedTitle, text.usedBody);
    if (++failures > 1) return end(text.closedTitle, text.closedBody);
  }
  const took = performance.now() - started;
  timer = setTimeout(refresh, document.hidden ? 60000 : failures ? 1000 : Math.max(5000, took * 6));
}

async function stop(keys, options) {
  const targets = state.data.servers.filter((s) => keys.includes(s.key));
  // A refresh already on its way would describe the time before this.
  generation++;
  clearTimeout(timer);
  for (const s of targets) { state.busy.add(s.key); state.asking.delete(s.key); }
  $("notice").textContent = "";
  draw();
  try {
    const { results, notice } = await call("/api/stop", { ids: targets.map((s) => s.id), ...options });
    for (const { id, result } of results) {
      const s = targets.find((target) => target.id === id);
      if (result === "stopped" || result === "gone") state.dark.set(s.key, s);
      else state.asking.set(s.key, result);
    }
    $("notice").textContent = notice;
  } catch (error) {
    $("notice").textContent = text.error;
  }
  for (const s of targets) state.busy.delete(s.key);
  await refresh();
  const asked = targets.find((s) => state.asking.has(s.key));
  if (asked) focus(asked.key + ":keep");
}

$("all").addEventListener("click", () => {
  if ($("all").getAttribute("aria-disabled") !== "true") stop(state.data.servers.filter((s) => s.status === "forgotten").map((s) => s.key), {});
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && token && !state.busy.size) refresh(); });

(async () => {
  const code = location.hash.slice(1);
  history.replaceState(null, "", "/");
  try {
    token = sessionStorage.getItem("token");
    if (code) {
      token = null;
      token = (await call("/api/session", { code })).token;
      sessionStorage.setItem("token", token);
    }
  } catch {}
  if (!token) return end(text.usedTitle, text.usedBody);
  refresh();
})();
`;

function escape(text: string): string {
  return text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function page(lang: Lang, t: Messages, nonce: string): string {
  // Functions are for the server's use and drop out here.
  const text = JSON.stringify(t.web).replaceAll("<", "\\u003c");
  const w = t.web;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>leftrunning</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%231a2444' d='M0 0h16v16H0z'/%3E%3Cpath fill='%23ffd05f' d='M3 3h4v4H3zm6 0h4v4H9zM3 9h4v4H3zm6 0h4v4H9z'/%3E%3C/svg%3E">
<style nonce="${nonce}">${STYLE}</style>
</head>
<body>
<header class="night"><div class="inner">
  <div class="lead">
    <div><h1 id="headline" tabindex="-1">${escape(w.loading)}</h1><p id="detail"></p><p id="again" hidden><code>npx leftrunning --ui</code></p></div>
    <button id="all" type="button" class="lamp" data-key="all" hidden></button>
  </div>
  <div id="wall" class="wall" hidden aria-hidden="true"><div id="windows" class="windows"></div><p class="key">${escape(w.key)}</p></div>
</div></header>
<main class="inner">
  <p id="notice" role="status"></p>
  <div id="lists">
    <section id="forgotten-part" hidden><h2>${escape(w.forgotten)}</h2><ul id="forgotten"></ul></section>
    <section id="others-part" hidden><h2>${escape(w.others)}</h2><ul id="others"></ul></section>
  </div>
</main>
<script type="application/json" id="text" nonce="${nonce}">${text}</script>
<script type="module" nonce="${nonce}">${SCRIPT}</script>
</body>
</html>`;
}
