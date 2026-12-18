// Shortcuts: the Glass home screen + dock (with wiggle edit mode) and the Minimal link list.
// Each shortcut is [name, url] or [name, url, icon], where icon is a custom image the user chose.
import { state, saveApps, $, $$, esc, DOCK, normalizeUrl, looksLikeUrl } from "./core.js";
import { tile, hydrateIcons, iconFromFile } from "./icons.js";

const GEAR = `<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8zm8.4 4.3-.1-1.8 2-1.6-2-3.4-2.4.9a8 8 0 0 0-1.6-.9L16 3.6h-4l-.4 2.5a8 8 0 0 0-1.6.9l-2.4-.9-2 3.4 2 1.6-.1.9.1.9-2 1.6 2 3.4 2.4-.9c.5.4 1 .7 1.6.9l.4 2.5h4l.4-2.5c.6-.2 1.1-.5 1.6-.9l2.4.9 2-3.4-2-1.6z"/></svg>`;

let openSettings = () => {};
export function onOpenSettings(fn) { openSettings = fn; }

function appEl([name, url, icon], i) {
  const a = document.createElement("a");
  a.className = "app";
  a.href = url;
  a.dataset.i = i;
  a.title = name;
  a.innerHTML = `<button class="minus" aria-label="Remove ${esc(name)}">−</button>${tile(name, url, "tile", icon)}<span class="label">${esc(name)}</span>`;
  return a;
}

const GRID_ICON = `<svg viewBox="0 0 24 24"><g fill="#fff">${[4, 10, 16].flatMap((y) => [4, 10, 16].map((x) => `<rect x="${x}" y="${y}" width="4" height="4" rx="1.2"/>`)).join("")}</g></svg>`;
const PLUS = `<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;

/** A system button styled like an app (All Apps, Settings, Add). */
function sysEl(cls, icon, label, onClick) {
  const a = document.createElement("a");
  a.className = `app sys ${cls}`;
  a.href = "#";
  a.title = label;
  a.innerHTML = `<div class="tile sys-tile">${icon}</div><span class="label">${label}</span>`;
  a.onclick = (e) => { e.preventDefault(); if (!state.editing) onClick(); };
  return a;
}

export function renderApps() {
  const grid = $("#grid"), dock = $("#dock"), list = $("#m-links");
  grid.innerHTML = dock.innerHTML = list.innerHTML = "";

  // The dock holds your first few shortcuts; All Apps holds every one of them.
  state.apps.forEach((app, i) => {
    if (i < DOCK) dock.appendChild(appEl(app, i));
    grid.appendChild(appEl(app, i));
  });
  const sep = document.createElement("span");
  sep.className = "dock-sep";
  dock.append(
    sep,
    sysEl("all", GRID_ICON, "All Apps", openLaunch),
    sysEl("gear", GEAR, "Settings", () => openSettings()), // late-bound: set by main.js after the first render
  );
  grid.appendChild(sysEl("add", PLUS, "Add", () => openAppDialog(-1)));

  list.innerHTML = state.apps
    .map(([name, url], i) =>
      `<li><a href="${esc(url)}"><span class="n">${i < 9 ? i + 1 : "·"}</span>${esc(name.toLowerCase())}</a><button class="ed" data-i="${i}" aria-label="Edit ${esc(name)}" title="Edit">✎</button><button class="rm" data-i="${i}" aria-label="Remove ${esc(name)}" title="Remove">×</button></li>`)
    .join("");
  $$("button.rm", list).forEach((b) => (b.onclick = () => removeApp(+b.dataset.i)));
  $$("button.ed", list).forEach((b) => (b.onclick = () => openAppDialog(+b.dataset.i)));

  // Focus: a quiet row of your first few shortcuts under the search field
  $("#f-links").innerHTML = state.apps.slice(0, DOCK)
    .map(([name, url, icon]) => `<a href="${esc(url)}" title="${esc(name)}">${tile(name, url, "tile", icon)}</a>`)
    .join("");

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
      if (state.editing && !longPressed) { e.preventDefault(); return openAppDialog(+el.dataset.i); }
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

// ---- All Apps overlay ----
export const launchOpen = () => document.body.classList.contains("launch");
export function openLaunch(edit = false) {
  document.body.classList.add("launch");
  if (edit) setTimeout(() => setEditing(true), 250);
}
export function closeLaunch() {
  setEditing(false);
  document.body.classList.remove("launch");
}

// ---- "Add Website" / "Edit Website" alert ----
let editing = -1; // index being edited, -1 when adding
let icon = "";    // custom icon chosen in the dialog ("" = the site's own logo)

function showPreview() {
  const name = $("#a-name").value.trim() || "?";
  const url = normalizeUrl($("#a-url").value.trim() || "example.com");
  $("#a-preview").innerHTML = tile(name, url, "tile", icon);
  hydrateIcons($("#a-preview"));
  $("#a-icon-reset").classList.toggle("hide", !icon);
}

/** Opens the dialog to add a shortcut, or to edit shortcut `i`. */
export function openAppDialog(i = -1) {
  editing = i;
  const [name = "", url = "", ic = ""] = state.apps[i] || [];
  icon = ic;
  $("#a-title").textContent = i < 0 ? "Add Website" : "Edit Website";
  $("#a-text").textContent = i < 0 ? "It will appear in your shortcuts." : "Change its name, link or icon.";
  $("#a-submit").textContent = i < 0 ? "Add" : "Save";
  $("#a-name").value = name;
  $("#a-url").value = url;
  $("#a-icon").value = ic.startsWith("http") ? ic : "";
  $("#a-err").textContent = "";
  showPreview();
  $("#alert-backdrop").classList.add("show");
  setTimeout(() => $("#a-name").focus(), 50);
}
export const openAddDialog = () => openAppDialog(-1);
export function closeAddDialog() {
  $("#alert-backdrop").classList.remove("show");
  $("#a-preview").innerHTML = ""; // let go of a large preview image
}
export const addDialogOpen = () => $("#alert-backdrop").classList.contains("show");

export function initApps() {
  $("#a-cancel").onclick = closeAddDialog;
  $("#a-name").addEventListener("input", showPreview);
  $("#a-url").addEventListener("change", showPreview);
  $("#a-icon").addEventListener("change", (e) => {
    const v = e.target.value.trim();
    $("#a-err").textContent = v && !/^https?:\/\//i.test(v) ? "The icon link should start with https://" : "";
    icon = /^https?:\/\//i.test(v) ? v : "";
    showPreview();
  });
  $("#a-icon-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      icon = await iconFromFile(file);
      $("#a-icon").value = "";
      $("#a-err").textContent = "";
    } catch (err) {
      $("#a-err").textContent = err.message;
    }
    showPreview();
  });
  $("#a-icon-reset").onclick = () => { icon = ""; $("#a-icon").value = ""; showPreview(); };

  $("#alert").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#a-name").value.trim();
    const raw = $("#a-url").value.trim();
    if (!name || !raw) return;
    if (!looksLikeUrl(raw) && !/^https?:\/\/\S+$/i.test(raw)) {
      $("#a-err").textContent = "That doesn't look like a web address";
      return;
    }
    const app = icon ? [name, normalizeUrl(raw), icon] : [name, normalizeUrl(raw)];
    if (editing >= 0 && state.apps[editing]) state.apps[editing] = app;
    else state.apps.push(app);
    await saveApps();
    closeAddDialog();
    renderApps();
  });
  $("#done-btn").onclick = () => setEditing(false);
  $("#glass .stage").addEventListener("click", (e) => {
    if (state.editing && !e.target.closest(".app")) setEditing(false);
  });
  $("#launch-done").onclick = () => (state.editing ? setEditing(false) : closeLaunch());
  // a click on the backdrop (not the panel) closes All Apps
  $("#launch").addEventListener("click", (e) => {
    if (e.target.id !== "launch") return;
    state.editing ? setEditing(false) : closeLaunch();
  });
}
