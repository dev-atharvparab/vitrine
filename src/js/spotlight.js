// Spotlight: start typing anywhere to search shortcuts and the web.
import { state, $, $$, esc, ENGINES, QUICK_ENGINES, defaultEngine, go, looksLikeUrl, normalizeUrl, host } from "./core.js";
import { hydrateIcons } from "./icons.js";

let actions = [];
let selected = 0;

export const spotlightOpen = () => document.body.classList.contains("spot");

export function openSpotlight(initial = "") {
  if (document.body.classList.contains("sheet-open")) return;
  document.body.classList.add("spot");
  const q = $("#spot-q");
  q.value = initial;
  q.focus();
  render();
}

export function closeSpotlight() {
  document.body.classList.remove("spot");
  $("#spot-q").blur();
}

function row(label, sub, iconUrl, action, custom = "") {
  actions.push(action);
  const i = actions.length - 1;
  const img = custom ? `<img data-c="${esc(custom)}" alt="">` : `<img data-u="${esc(iconUrl)}" alt="">`;
  return `<div class="spot-row" data-r="${i}"><div class="mini${custom ? " custom" : ""}" data-letter="${esc(label[0] || "?")}">${img}</div><span class="spot-label">${esc(label)}</span><span class="sub">${esc(sub)}</span></div>`;
}

function render() {
  const value = $("#spot-q").value.trim();
  const box = $("#spot-results");
  actions = [];
  if (!value) { box.innerHTML = ""; return; }

  let engine = null, query = value;
  const m = value.match(/^(\w+)\s+(.+)$/);
  if (m && ENGINES[m[1].toLowerCase()]) { engine = m[1].toLowerCase(); query = m[2]; }

  let html = "";
  if (!engine) {
    if (looksLikeUrl(value)) {
      const url = normalizeUrl(value);
      html += `<div class="spot-group">${row(`Open ${value}`, "Website", url, (n) => go(url, n))}</div>`;
    }
    const needle = value.toLowerCase();
    const hits = state.apps
      .filter(([n, u]) => n.toLowerCase().includes(needle) || u.toLowerCase().includes(needle))
      .slice(0, 5);
    if (hits.length) {
      html += `<div class="spot-group"><div class="spot-title">Top Hits</div>`;
      hits.forEach(([n, u, ic]) => (html += row(n, host(u), u, (nt) => go(u, nt), ic)));
      html += `</div>`;
    }
  }

  // The default engine first, then a few quick picks; a typed prefix narrows it to that one engine.
  const def = defaultEngine();
  const keys = engine ? [engine] : [def, ...QUICK_ENGINES.filter((k) => k !== def)];
  html += `<div class="spot-group"><div class="spot-title">Search</div>`;
  keys.forEach((k) => {
    const [name, base, home] = ENGINES[k];
    const sub = engine || k === def ? name : `${name} · ${k}`;
    html += row(query, sub, home, (nt) => go(base + encodeURIComponent(query), nt));
  });
  html += `</div>`;

  box.innerHTML = html;
  hydrateIcons(box);
  selected = 0;
  mark();
  $$(".spot-row", box).forEach((r) => {
    r.onmousemove = () => { if (selected !== +r.dataset.r) { selected = +r.dataset.r; mark(); } };
    r.onclick = (e) => actions[+r.dataset.r](e.ctrlKey || e.metaKey);
  });
}

function mark() {
  $$(".spot-row").forEach((r) => r.classList.toggle("sel", +r.dataset.r === selected));
  $(".spot-row.sel")?.scrollIntoView({ block: "nearest" });
}

export function initSpotlight() {
  $$("[data-spotlight]").forEach((b) => (b.onclick = () => openSpotlight()));
  const q = $("#spot-q");
  q.addEventListener("input", render);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); selected = Math.min(selected + 1, actions.length - 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); selected = Math.max(selected - 1, 0); mark(); }
    else if (e.key === "Enter" && actions[selected]) actions[selected](e.ctrlKey || e.metaKey);
  });
  $("#spotlight").addEventListener("click", (e) => { if (e.target.id === "spotlight") closeSpotlight(); });
}
