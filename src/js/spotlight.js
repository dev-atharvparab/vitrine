// Spotlight: start typing anywhere to search shortcuts, your browser and the web, or give a command.
import { store, state, $, $$, esc, ENGINES, QUICK_ENGINES, defaultEngine, go, looksLikeUrl, normalizeUrl, host } from "./core.js";
import { hydrateIcons } from "./icons.js";
import { parseCommand, dueLabel } from "./commands.js";
import { openLibrary, closeLibrary, searchLibrary, switchToTab, browserIcon } from "./library.js";
import { exchange } from "./rates.js";
import { startTimer, pauseTimer } from "./timer.js";

// Rows are found by element, not by position, so results that arrive late never move the selection.
const actions = new WeakMap();
let selected = null;
let turn = 0;     // grows with every keystroke; late answers to an older one are dropped
let lookup = 0;   // waits for a pause in typing before asking the browser
let busy = false; // a command is finishing, so a second Enter doesn't repeat it

export const spotlightOpen = () => document.body.classList.contains("spot");

export function openSpotlight(initial = "") {
  if (document.body.classList.contains("sheet-open")) return;
  document.body.classList.add("spot");
  busy = false;
  openLibrary();
  const q = $("#spot-q");
  q.value = initial;
  q.focus();
  $("#spot-results").innerHTML = "";
  render();
}

export function closeSpotlight() {
  document.body.classList.remove("spot");
  turn++;
  clearTimeout(lookup);
  closeLibrary();
  $("#spot-q").blur();
}

// ---- rows and groups ----
/** icon: { site } a shortcut-style logo, { custom } an image, { local } the browser's own icon, { glyph } a symbol. */
function row(label, sub, icon, action) {
  const el = document.createElement("div");
  el.className = "spot-row";
  const cls = icon.custom ? " custom" : icon.glyph ? " glyph" : "";
  const inner = icon.glyph ? esc(icon.glyph)
    : icon.custom ? `<img data-c="${esc(icon.custom)}" alt="">`
      : icon.local ? `<img src="${esc(browserIcon(icon.local))}" alt="">`
        : `<img data-u="${esc(icon.site)}" alt="">`;
  el.innerHTML = `<div class="mini${cls}" data-letter="${esc(label[0] || "?")}">${inner}</div><span class="spot-label">${esc(label)}</span><span class="sub">${esc(sub)}</span>`;
  actions.set(el, action);
  return el;
}

function group(title, rows) {
  const el = document.createElement("div");
  el.className = "spot-group";
  if (title) el.innerHTML = `<div class="spot-title">${esc(title)}</div>`;
  el.append(...rows);
  return el;
}

const setText = (el, label, sub) => {
  if (label != null) $(".spot-label", el).textContent = label;
  if (sub != null) $(".sub", el).textContent = sub;
};

// ---- commands ----
/** Shows the outcome on the row for a moment, then closes. */
function finish(el, message) {
  busy = true;
  const mine = turn;
  setText(el, null, message);
  setTimeout(() => { busy = false; if (mine === turn) closeSpotlight(); }, 650);
}

const pretty = (n, max = 10) => n.toLocaleString("en-US", { maximumFractionDigits: max });

async function copy(el, value) {
  try { await navigator.clipboard.writeText(String(value)); finish(el, "Copied"); }
  catch { setText(el, null, "Couldn't copy"); }
}

function commandRow(c) {
  let el;
  if (c.kind === "copy") {
    const shown = c.value !== 0 && Math.abs(c.value) < 1e-6 ? String(c.value) : pretty(c.value);
    el = row(`${shown}${c.unit ? ` ${c.unit}` : ""}`, `${c.sub} · Enter to copy`, { glyph: c.unit ? "⇄" : "=" }, () => copy(el, c.value));
  } else if (c.kind === "money") {
    const from = `${pretty(c.amount)} ${c.from}`;
    let value = null;
    el = row(`${from} in ${c.to}`, "Getting today's rate…", { glyph: "⇄" }, () => { if (value != null) copy(el, value); });
    exchange(c.amount, c.from, c.to).then((x) => {
      value = +x.value.toFixed(Math.abs(x.value) < 1 ? 4 : 2);
      const day = new Date(`${x.date}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      setText(el, `${pretty(value, 4)} ${c.to}`, `${from} · rate from ${day}`);
    }, (err) => setText(el, null, err.message));
  } else if (c.kind === "timer") {
    el = row(c.label, "Timer", { glyph: "◷" }, () => { startTimer(c.ms); finish(el, "Started"); });
  } else if (c.kind === "timer-pause") {
    el = row("Pause the timer", "Timer", { glyph: "◷" }, () => { pauseTimer(); finish(el, "Paused"); });
  } else {
    const due = dueLabel(c.task, state.S.h24);
    el = row(c.task.text, due ? `Remind me · ${due}` : "Add to Reminders", { glyph: "✓" }, async () => {
      busy = true;
      await store.set("tasks", [...await store.get("tasks", []), c.task]);
      document.dispatchEvent(new Event("tasks"));
      finish(el, "Added");
    });
  }
  return group("", [el]);
}

// ---- drawing ----
function render() {
  const mine = ++turn;
  clearTimeout(lookup);
  const value = $("#spot-q").value.trim();
  const box = $("#spot-results");
  if (!value) {
    box.innerHTML = `<p class="spot-tips">Try <b>25*18</b><b>10 km in miles</b><b>50 usd in inr</b><b>timer 15</b><b>remind me to call mum tomorrow 5pm</b></p>`;
    selected = null;
    return;
  }

  let engine = null, query = value;
  const m = value.match(/^(\w+)\s+(.+)$/);
  if (m && Object.hasOwn(ENGINES, m[1].toLowerCase())) { engine = m[1].toLowerCase(); query = m[2]; }

  const groups = [];
  const shown = []; // addresses already listed, so the browser's results don't repeat them
  const command = engine ? null : parseCommand(value);
  if (command) groups.push(commandRow(command));
  if (!engine && !command) {
    if (looksLikeUrl(value)) {
      const url = normalizeUrl(value);
      groups.push(group("", [row(`Open ${value}`, "Website", { local: url }, (n) => go(url, n))]));
      shown.push(url);
    }
    const needle = value.toLowerCase();
    const hits = state.apps
      .filter(([n, u]) => n.toLowerCase().includes(needle) || u.toLowerCase().includes(needle))
      .slice(0, 5);
    if (hits.length) {
      groups.push(group("Top Hits", hits.map(([n, u, ic]) => row(n, host(u), ic ? { custom: ic } : { site: u }, (nt) => go(u, nt)))));
      shown.push(...hits.map(([, u]) => u));
    }
  }

  // The default engine first; then your tabs, bookmarks and history; then a few quick engines.
  // A typed prefix narrows it to that one engine.
  const def = defaultEngine();
  const web = (k) => {
    const [name, base, home] = ENGINES[k];
    return row(query, engine || k === def ? name : `${name} · ${k}`, { site: home }, (nt) => go(base + encodeURIComponent(query), nt));
  };
  groups.push(group("Search", [web(engine || def)]));

  // The previous browser results stay until the new ones arrive a moment later, so the list doesn't flicker.
  const local = !engine && !command;
  const old = $("#spot-local", box);
  const slot = document.createElement("div");
  slot.id = "spot-local";
  if (local && old) slot.append(...old.children);
  groups.push(slot);
  if (!engine) groups.push(group("Ask Elsewhere", QUICK_ENGINES.filter((k) => k !== def).map(web)));

  box.replaceChildren(...groups);
  hydrateIcons(box);
  select($(".spot-row", box));
  if (local) lookup = setTimeout(() => {
    searchLibrary(value, shown, (found, done) => { if (mine === turn) showLocal(slot, found, done); }).catch(() => {});
  }, 120);
}

function showLocal(slot, found, done) {
  const waiting = done ? null : $('[data-group="History"]', slot); // stays put until the new history arrives
  const kept = slot.contains(selected) ? selected.dataset.url : null;
  slot.replaceChildren(...found.map(({ title, items }) => {
    const box = group(title, items.map((x) => {
      const el = row(x.name, x.tab ? "Switch to tab" : host(x.url), { local: x.url },
        (nt) => (x.tab && !nt ? switchToTab(x.tab).catch(() => go(x.url)) : go(x.url, nt)));
      el.dataset.url = x.url;
      return el;
    }));
    box.dataset.group = title;
    return box;
  }), ...(waiting ? [waiting] : []));
  if (kept != null) select($$(".spot-row", slot).find((r) => r.dataset.url === kept) || $("#spot-results .spot-row"));
}

function select(el, scroll = true) {
  selected?.classList.remove("sel");
  selected = el || null;
  selected?.classList.add("sel");
  if (scroll) selected?.scrollIntoView({ block: "nearest" });
}

function run(el, newTab) {
  if (el && !busy) actions.get(el)?.(newTab);
}

export function initSpotlight() {
  $$("[data-spotlight]").forEach((b) => (b.onclick = () => openSpotlight()));
  const q = $("#spot-q"), box = $("#spot-results");
  q.addEventListener("input", render);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const rows = $$(".spot-row", box);
      select(rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(selected) + (e.key === "ArrowDown" ? 1 : -1)))]);
    } else if (e.key === "Enter" && !e.isComposing) run(selected, e.ctrlKey || e.metaKey);
  });
  box.addEventListener("mousemove", (e) => {
    const r = e.target.closest(".spot-row");
    if (r && r !== selected) select(r, false);
  });
  box.addEventListener("click", (e) => run(e.target.closest(".spot-row"), e.ctrlKey || e.metaKey));
  $("#spotlight").addEventListener("click", (e) => { if (e.target.id === "spotlight") closeSpotlight(); });
}
