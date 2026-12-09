// Shortcuts: the Glass home screen + dock (with wiggle edit mode) and the Minimal link list.
import { state, saveApps, $, $$, esc, DOCK, normalizeUrl } from "./core.js";
import { tile, hydrateIcons } from "./icons.js";

const GEAR = `<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8zm8.4 4.3-.1-1.8 2-1.6-2-3.4-2.4.9a8 8 0 0 0-1.6-.9L16 3.6h-4l-.4 2.5a8 8 0 0 0-1.6.9l-2.4-.9-2 3.4 2 1.6-.1.9.1.9-2 1.6 2 3.4 2.4-.9c.5.4 1 .7 1.6.9l.4 2.5h4l.4-2.5c.6-.2 1.1-.5 1.6-.9l2.4.9 2-3.4-2-1.6z"/></svg>`;

let openSettings = () => {};
export function onOpenSettings(fn) { openSettings = fn; }

function appEl([name, url], i) {
  const a = document.createElement("a");
  a.className = "app";
  a.href = url;
  a.dataset.i = i;
  a.innerHTML = `<button class="minus" aria-label="Remove ${esc(name)}">−</button>${tile(name, url)}<span class="label">${esc(name)}</span>`;
  return a;
}

export function renderApps() {
  const grid = $("#grid"), dock = $("#dock"), list = $("#m-links");
  grid.innerHTML = dock.innerHTML = list.innerHTML = "";

  state.apps.forEach((app, i) => (i < DOCK ? dock : grid).appendChild(appEl(app, i)));

  const settings = document.createElement("a");
  settings.className = "app sys";
  settings.href = "#";
  settings.innerHTML = `<div class="tile settings">${GEAR}</div><span class="label">Settings</span>`;
  settings.onclick = (e) => { e.preventDefault(); if (!state.editing) openSettings(); };
  grid.appendChild(settings);

  list.innerHTML = state.apps
    .map(([name, url], i) =>
      `<li><a href="${esc(url)}"><span class="n">${i < 9 ? i + 1 : "·"}</span>${esc(name.toLowerCase())}</a><button data-i="${i}" aria-label="Remove">×</button></li>`)
    .join("");
  $$("button", list).forEach((b) => (b.onclick = () => removeApp(+b.dataset.i)));

  hydrateIcons();
  wireGlassApps();
}

async function removeApp(i) {
  state.apps.splice(i, 1);
  await saveApps();
  renderApps();
}

async function moveApp(from, to) {
  if (from === to) return;
  const [m] = state.apps.splice(from, 1);
  state.apps.splice(to, 0, m);
  await saveApps();
  renderApps();
}

function wireGlassApps() {
  $$("#glass .app:not(.sys)").forEach((el) => {
    let timer, longPressed = false;
    el.draggable = state.editing;

    el.addEventListener("pointerdown", () => {
      longPressed = false;
      timer = setTimeout(() => { longPressed = true; setEditing(true); }, 550);
    });
    ["pointerup", "pointerleave"].forEach((ev) => el.addEventListener(ev, () => clearTimeout(timer)));
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); setEditing(true); });

    el.addEventListener("click", (e) => {
      if (e.target.classList.contains("minus")) {
        e.preventDefault();
        el.classList.add("removing");
        setTimeout(() => removeApp(+el.dataset.i), 220);
        return;
      }
      if (state.editing || longPressed) e.preventDefault();
    });

    el.addEventListener("dragstart", (e) => { el.classList.add("dragging"); e.dataTransfer.setData("text/plain", el.dataset.i); });
    el.addEventListener("dragend", () => el.classList.remove("dragging"));
    el.addEventListener("dragover", (e) => { if (state.editing) { e.preventDefault(); el.classList.add("drop-target"); } });
    el.addEventListener("dragleave", () => el.classList.remove("drop-target"));
    el.addEventListener("drop", (e) => {
      e.preventDefault();
      el.classList.remove("drop-target");
      moveApp(+e.dataTransfer.getData("text/plain"), +el.dataset.i);
    });
  });
}

export function setEditing(on) {
  state.editing = on;
  document.body.classList.toggle("editing", on);
  $$("#glass .app:not(.sys)").forEach((el) => (el.draggable = on));
}

// ---- "Add Website" alert ----
export function openAddDialog() {
  $("#a-name").value = "";
  $("#a-url").value = "";
  $("#alert-backdrop").classList.add("show");
  setTimeout(() => $("#a-name").focus(), 50);
}
export function closeAddDialog() { $("#alert-backdrop").classList.remove("show"); }
export const addDialogOpen = () => $("#alert-backdrop").classList.contains("show");

export function initApps() {
  $("#a-cancel").onclick = closeAddDialog;
  $("#alert").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#a-name").value.trim();
    const url = $("#a-url").value.trim();
    if (!name || !url) return;
    state.apps.push([name, normalizeUrl(url)]);
    await saveApps();
    closeAddDialog();
    renderApps();
  });
  $("#done-btn").onclick = () => setEditing(false);
  $("#glass .stage").addEventListener("click", (e) => {
    if (state.editing && !e.target.closest(".app")) setEditing(false);
  });
}
