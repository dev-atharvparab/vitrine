// Sheets: Reminders, Notes and Settings.
import { store, state, saveSettings, applyStyle, $, $$, esc, applyGlass, ENGINES, DEFAULTS, defaultEngine, onStored } from "./core.js";
import { renderWidgets, dueTag, applyWidgets, WIDGETS, SLOTS, slotsUsed, batteryOk } from "./widgets.js";
import { SOURCES, available, enabled, setSource, onSourcesChanged, needsReload } from "./library.js";
import { addClock, removeClock, renderWorld, MAX_CLOCKS } from "./worldclock.js";
import { applyWallpaper, setUploadedWallpaper, hasUploadedWallpaper } from "./wallpaper.js";
import { loadWeather } from "./weather.js";
import { tick } from "./clock.js";
import { setEditing, openAddDialog, openLaunch } from "./apps.js";
import { closeSpotlight } from "./spotlight.js";
import { resetCalendarSheet } from "./calendar.js";

const TITLES = { tasks: "Reminders", notes: "Notes", calendar: "Calendar", timer: "Timer", settings: "Settings" };

export const sheetOpen = () => document.body.classList.contains("sheet-open");

export function openSheet(pane, focus) {
  closeSpotlight();
  setEditing(false);
  syncers.forEach((sync) => sync());
  if (pane === "calendar") resetCalendarSheet();
  $("#sheet-title").textContent = TITLES[pane];
  $$(".sheet-body section").forEach((s) => s.classList.toggle("active", s.dataset.pane === pane));
  document.body.classList.add("sheet-open");
  $("#sheet").classList.toggle("wide", pane === "settings");
  if (pane === "settings" && focus) showPart($(focus).closest(".set-part").dataset.part);
  const target = focus || { tasks: "#task-input", notes: "#notes" }[pane];
  if (target) setTimeout(() => { if (sheetOpen()) $(target).focus(); }, 350);
}

/** Shows one part of Settings; it stays chosen while the tab is open. */
function showPart(name) {
  $$("#set-nav button").forEach((b) => {
    b.classList.toggle("on", b.dataset.part === name);
    b.setAttribute("aria-current", b.dataset.part === name);
  });
  $$(".set-part").forEach((p) => p.classList.toggle("on", p.dataset.part === name));
  $(".sheet-body").scrollTop = 0;
}

export function closeSheet() {
  document.body.classList.remove("sheet-open");
  document.activeElement?.blur(); // or the next letters typed would go into the hidden field, not search
  renderWidgets();
}

// ---- Reminders ----
async function renderTasks() {
  const tasks = await store.get("tasks", []);
  const list = $("#task-list");
  list.innerHTML = "";
  tasks.forEach((task, i) => {
    const li = document.createElement("li");
    li.className = task.done ? "done" : "";
    li.innerHTML = `<span class="circle" role="button" aria-label="Toggle"></span><span></span><button class="del">Delete</button>`;
    li.children[1].textContent = task.text;
    if (task.due) li.children[1].after(dueTag(task));
    li.children[0].onclick = () => update((t) => { t[i].done = !t[i].done; });
    $(".del", li).onclick = () => update((t) => { t.splice(i, 1); });
    list.appendChild(li);
  });
}

async function update(change) {
  const tasks = await store.get("tasks", []);
  change(tasks);
  await store.set("tasks", tasks);
  renderTasks();
  renderWidgets();
}

function initTasks() {
  $("#task-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = $("#task-input").value.trim();
    if (!text) return;
    $("#task-input").value = "";
    update((t) => t.push({ text, done: false }));
  });
  $("#clear-done").onclick = () => update((t) => t.splice(0, t.length, ...t.filter((x) => !x.done)));
  document.addEventListener("tasks", () => { renderTasks(); renderWidgets(); });
  onStored("tasks", () => { renderTasks(); renderWidgets(); }); // changed in another tab
  renderTasks();
}

// ---- Notes ----
async function initNotes() {
  const area = $("#notes");
  area.value = await store.get("notes", "");
  let timer;
  area.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => store.set("notes", area.value), 300);
  });
  // another tab edited the note: show it, unless you're typing here right now
  onStored("notes", (v = "") => {
    if (document.activeElement !== area && v !== area.value) area.value = v;
    renderWidgets();
  });
}

// ---- Settings ----
const syncers = [];

/** Redraws every Settings control from state.S, e.g. after another tab saved settings. */
export const refreshSettingsUI = () => syncers.forEach((sync) => sync());

function segmented(id, key, after) {
  const buttons = $$(`#${id} button`);
  const sync = () => buttons.forEach((b) => b.classList.toggle("on", b.dataset.v === state.S[key]));
  syncers.push(sync);
  buttons.forEach((b) => (b.onclick = () => { state.S[key] = b.dataset.v; saveSettings(); sync(); after(); }));
  sync();
}

function initSettings() {
  const { S } = state;
  $$("#set-nav button").forEach((b) => (b.onclick = () => showPart(b.dataset.part)));

  segmented("s-style", "style", applyStyle);

  const syncWallRows = () => {
    $("#row-url").classList.toggle("hide", S.wall !== "url");
    $("#row-upload").classList.toggle("hide", S.wall !== "upload");
  };
  segmented("s-wall", "wall", async () => {
    syncWallRows();
    // first time on "My Photo": open the picker straight away
    if (S.wall === "upload" && !(await hasUploadedWallpaper())) $("#s-wall-file").click();
    applyWallpaper();
  });
  syncWallRows();

  $("#s-wall-url").value = S.wallUrl;
  $("#s-wall-url").onchange = (e) => { S.wallUrl = e.target.value.trim(); saveSettings(); applyWallpaper(); };
  $("#s-wall-file").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    const msg = $("#s-wall-msg");
    msg.textContent = "Loading photo…";
    try {
      await setUploadedWallpaper(file);
      msg.textContent = "Choose Another Photo…";
      syncers.forEach((sync) => sync());
      syncWallRows();
    } catch (err) {
      msg.textContent = err.message;
    }
  };

  $("#s-dim").value = S.dim;
  $("#s-dim").oninput = (e) => {
    S.dim = +e.target.value;
    document.documentElement.style.setProperty("--dim", S.dim / 100);
    saveSettings();
  };

  $("#s-glass").value = S.glass;
  $("#s-glass").oninput = (e) => {
    S.glass = +e.target.value;
    applyGlass();
    saveSettings();
  };

  $("#s-24h").checked = S.h24;
  $("#s-24h").onchange = (e) => { S.h24 = e.target.checked; saveSettings(); tick(); };

  initClockSettings();
  initEngineSettings();
  initLibrarySettings();
  initWidgetSettings();
  initBackupSettings();
  initAbout();

  $("#s-city").value = S.city;
  $("#s-city").onchange = (e) => { S.city = e.target.value.trim(); saveSettings(); loadWeather({ force: true }); };

  // when another tab changes settings, show its values (but don't overwrite a field being typed in)
  syncers.push(() => {
    const set = (id, prop, v) => { const el = $(id); if (el !== document.activeElement) el[prop] = v; };
    set("#s-wall-url", "value", S.wallUrl);
    set("#s-dim", "value", S.dim);
    set("#s-glass", "value", S.glass);
    set("#s-24h", "checked", S.h24);
    set("#s-city", "value", S.city);
    set("#s-updates", "checked", S.updates);
    syncWallRows();
  });

  $("#s-edit").onclick = () => {
    closeSheet();
    if (S.style !== "glass") { S.style = "glass"; saveSettings(); applyStyle(); }
    setTimeout(() => openLaunch(true), 300);
  };
  $("#s-add").onclick = () => { closeSheet(); setTimeout(openAddDialog, 300); };
}

// ---- World clocks ----
function initClockSettings() {
  const list = $("#s-clocks"), msg = $("#s-clock-msg"), input = $("#s-clock-city");
  const draw = () => {
    list.innerHTML = state.S.clocks
      .map(({ name, tz }, i) => `<li class="row">${esc(name)}<span class="right-text">${esc(tz.replace(/_/g, " "))}<button class="del-x" data-i="${i}" aria-label="Remove ${esc(name)}">×</button></span></li>`)
      .join("");
    $$("button", list).forEach((b) => (b.onclick = () => { removeClock(+b.dataset.i); draw(); tick(); }));
    input.disabled = state.S.clocks.length >= MAX_CLOCKS;
    input.placeholder = input.disabled ? `Up to ${MAX_CLOCKS} cities` : "Add a city, e.g. Tokyo";
  };
  syncers.push(draw);
  $("#s-clock-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    msg.textContent = "Looking up…";
    try {
      await addClock(q);
      input.value = "";
      msg.textContent = "";
      // so the new city shows somewhere straight away
      if (!state.S.widgets.includes("world")) {
        if (slotsUsed([...state.S.widgets, "world"]) <= SLOTS) {
          state.S.widgets = [...state.S.widgets, "world"];
          saveSettings();
          applyWidgets();
          syncers.forEach((s) => s());
        } else {
          msg.textContent = "Added. Turn on World Clock under Widgets to see it in Glass.";
        }
      }
      draw();
      tick();
    } catch (err) {
      msg.textContent = err.message;
    }
  });
  draw();
}

// ---- Default search engine ----
function initEngineSettings() {
  const sel = $("#s-engine");
  sel.innerHTML = Object.entries(ENGINES).map(([k, [name]]) => `<option value="${k}">${esc(name)}</option>`).join("");
  const sync = () => {
    const k = defaultEngine();
    sel.value = k;
    $("#m-engine").textContent = ENGINES[k][0].toLowerCase();
    $("#f-engine").textContent = ENGINES[k][0];
    const prefixes = Object.keys(ENGINES).filter((p) => p !== k).join(" · ");
    $("#s-engine-foot").textContent = `Type a prefix and a space to use another engine: ${prefixes}.`;
  };
  sel.onchange = () => { state.S.engine = sel.value; saveSettings(); sync(); };
  syncers.push(sync);
  sync();
}

// ---- Searching tabs, bookmarks and history ----
// The browser's permission is the setting, so a switch always shows what's really allowed.
function initLibrarySettings() {
  if (!available) return; // the dev server
  const box = $("#s-library"), foot = $("#s-library-foot"), note = foot.textContent;
  const say = (text) => { foot.textContent = text || note; foot.classList.toggle("warn", !!text); };
  $("#s-library-part").classList.remove("hide");
  box.innerHTML = SOURCES.map(([k, label]) => `<label class="row">${label}<input type="checkbox" class="switch" data-k="${k}"></label>`).join("");
  const sync = async () => {
    const on = await enabled();
    $$("input", box).forEach((c) => (c.checked = on.includes(c.dataset.k)));
  };
  $$("input", box).forEach((c) => (c.onchange = () => {
    const wanted = c.checked;
    say("");
    // called directly from the click, as the browser requires before it will ask
    setSource(c.dataset.k, wanted).then(
      (on) => { if (wanted && !on) say("Not switched on, because the browser's request wasn't allowed."); },
      (err) => say(`The browser refused: ${err.message}`),
    ).then(sync);
  }));
  if (needsReload()) {
    $$("input", box).forEach((c) => (c.disabled = true));
    say("Vitrine was updated, but the browser is still running the older version. Reload it to use these. Open new tabs may close; nothing you've saved is lost.");
    $("#s-reload").classList.remove("hide");
    $("#s-reload").onclick = () => chrome.runtime.reload();
  }
  onSourcesChanged(sync);
  sync();
}

// ---- Widgets ----
function initWidgetSettings() {
  const box = $("#s-widgets"), foot = $("#s-widgets-foot");
  const note = foot.textContent;
  box.innerHTML = WIDGETS
    .filter(([w]) => w !== "battery" || batteryOk())
    .map(([w, label]) => `<label class="row">${label}<input type="checkbox" class="switch" data-w="${w}"></label>`)
    .join("");
  const sync = () => $$("input", box).forEach((c) => (c.checked = state.S.widgets.includes(c.dataset.w)));
  $$("input", box).forEach((c) => (c.onchange = () => {
    const w = c.dataset.w;
    const next = c.checked ? [...state.S.widgets, w] : state.S.widgets.filter((x) => x !== w);
    if (slotsUsed(next) > SLOTS) {
      c.checked = false;
      foot.textContent = "No room for that one. Turn another widget off first.";
      foot.classList.add("warn");
      return;
    }
    foot.textContent = note;
    foot.classList.remove("warn");
    state.S.widgets = next;
    saveSettings();
    applyWidgets();
    if (w === "world") renderWorld();
  }));
  syncers.push(sync);
  sync();
}

// ---- Backup (the code loads only when used) ----
function initBackupSettings() {
  const foot = $("#s-backup-foot");
  $("#s-export").onclick = async () => {
    const { exportBackup } = await import("./backup.js");
    await exportBackup();
  };
  $("#s-import").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!confirm("Replace your current settings, shortcuts, reminders and notes with this backup?")) return;
    try {
      const { importBackup } = await import("./backup.js");
      await importBackup(file, DEFAULTS);
      location.reload();
    } catch (err) {
      foot.textContent = err.message;
      foot.classList.add("warn");
    }
  };
}

// ---- About ----
async function initAbout() {
  $("#s-updates").checked = state.S.updates;
  $("#s-updates").onchange = (e) => { state.S.updates = e.target.checked; saveSettings(); };
  try {
    const version = globalThis.chrome?.runtime?.getManifest?.().version
      ?? (await fetch("manifest.json").then((r) => r.json())).version;
    $("#s-version").textContent = version;
  } catch {}
}

export function initSheets() {
  $("#sheet-done").onclick = closeSheet;
  $("#sheet-backdrop").onclick = closeSheet;
  $$("[data-sheet]").forEach((el) =>
    el.addEventListener("click", (e) => { e.stopPropagation(); openSheet(el.dataset.sheet); }));
  initTasks();
  initNotes();
  initSettings();
}
