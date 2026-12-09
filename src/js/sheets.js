// Sheets: Reminders, Notes and Settings.
import { store, state, saveSettings, applyStyle, $, $$, applyGlass } from "./core.js";
import { renderWidgets } from "./widgets.js";
import { applyWallpaper, setUploadedWallpaper, hasUploadedWallpaper } from "./wallpaper.js";
import { loadWeather } from "./weather.js";
import { tick } from "./clock.js";
import { setEditing, openAddDialog } from "./apps.js";
import { closeSpotlight } from "./spotlight.js";
import { resetCalendarSheet } from "./calendar.js";

const TITLES = { tasks: "Reminders", notes: "Notes", calendar: "Calendar", settings: "Settings" };

export const sheetOpen = () => document.body.classList.contains("sheet-open");

export function openSheet(pane, focus) {
  closeSpotlight();
  setEditing(false);
  syncers.forEach((sync) => sync());
  if (pane === "calendar") resetCalendarSheet();
  $("#sheet-title").textContent = TITLES[pane];
  $$(".sheet-body section").forEach((s) => s.classList.toggle("active", s.dataset.pane === pane));
  document.body.classList.add("sheet-open");
  const target = focus || { tasks: "#task-input", notes: "#notes" }[pane];
  if (target) setTimeout(() => $(target).focus(), 350);
}

export function closeSheet() {
  document.body.classList.remove("sheet-open");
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
    li.children[0].onclick = () => update((t) => { t[i].done = !t[i].done; });
    li.children[2].onclick = () => update((t) => { t.splice(i, 1); });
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
}

// ---- Settings ----
const syncers = [];

function segmented(id, key, after) {
  const buttons = $$(`#${id} button`);
  const sync = () => buttons.forEach((b) => b.classList.toggle("on", b.dataset.v === state.S[key]));
  syncers.push(sync);
  buttons.forEach((b) => (b.onclick = () => { state.S[key] = b.dataset.v; saveSettings(); sync(); after(); }));
  sync();
}

function initSettings() {
  const { S } = state;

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

  $("#s-city").value = S.city;
  $("#s-city").onchange = (e) => { S.city = e.target.value.trim(); saveSettings(); loadWeather({ force: true }); };

  $("#s-edit").onclick = () => {
    closeSheet();
    if (S.style !== "glass") { S.style = "glass"; saveSettings(); applyStyle(); }
    setTimeout(() => setEditing(true), 300);
  };
  $("#s-add").onclick = () => { closeSheet(); setTimeout(openAddDialog, 300); };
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
