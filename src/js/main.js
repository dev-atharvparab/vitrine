// Entry point: load settings, render, and wire global keyboard shortcuts.
import { store, state, DEFAULTS, DEFAULT_APPS, STYLES, applyStyle, applyGlass, go, $, onStored } from "./core.js";
import { applyWallpaper } from "./wallpaper.js";
import { loadWeather } from "./weather.js";
import { startClock, tick } from "./clock.js";
import { renderApps, initApps, setEditing, onOpenSettings, addDialogOpen, closeAddDialog, launchOpen, openLaunch, closeLaunch } from "./apps.js";
import { initSpotlight, openSpotlight, closeSpotlight, spotlightOpen } from "./spotlight.js";
import { initSheets, openSheet, closeSheet, sheetOpen, refreshSettingsUI } from "./sheets.js";
import { renderWidgets, initBattery, applyWidgets, batteryOk } from "./widgets.js";
import { initCalendar } from "./calendar.js";
import { initTimer } from "./timer.js";

/**
 * Every layout is designed on an 860px-tall canvas and zoomed to fit the window,
 * so it looks the same at any window size or Windows display scaling.
 */
function fit() {
  const z = Math.min(innerHeight / 860, innerWidth / 1300);
  document.documentElement.style.zoom = z;
  document.documentElement.style.setProperty("--cw", `${innerWidth / z}px`);
  document.documentElement.style.setProperty("--ch", `${innerHeight / z}px`);
}

function initKeys() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (addDialogOpen()) return closeAddDialog();
      if (sheetOpen()) return closeSheet();
      if (spotlightOpen()) return closeSpotlight();
      if (state.editing) return setEditing(false);
      if (launchOpen()) return closeLaunch();
      return setEditing(false);
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const digit = e.code.match(/^Digit([1-9])$/);
      if (digit && state.apps[digit[1] - 1]) { e.preventDefault(); return go(state.apps[digit[1] - 1][1]); }
      if (e.code === "KeyT") { e.preventDefault(); return openSheet("tasks"); }
      if (e.code === "KeyN") { e.preventDefault(); return openSheet("notes"); }
      if (e.code === "KeyC") { e.preventDefault(); return openSheet("calendar"); }
      if (e.code === "KeyP") { e.preventDefault(); return openSheet("timer"); }
      if (e.code === "KeyA" && state.S.style === "glass") { e.preventDefault(); return launchOpen() ? closeLaunch() : openLaunch(); }
      if (e.code === "KeyS") {
        e.preventDefault();
        state.S.style = STYLES[(STYLES.indexOf(state.S.style) + 1) % STYLES.length];
        store.set("settings", state.S);
        return applyStyle();
      }
      return;
    }
    const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
    if (typing || e.ctrlKey || e.metaKey || sheetOpen() || addDialogOpen()) return;
    if (e.key.length === 1 && e.key !== " ") {
      e.preventDefault();
      openSpotlight(e.key);
    }
  });
}

/**
 * Each open New Tab holds its own copy of settings and shortcuts. When another tab saves, take its
 * version so this tab never writes an older one back over it. Settings are updated in place (other
 * modules hold a reference to state.S), and only the parts that changed are redrawn.
 */
function followOtherTabs() {
  onStored("settings", (next) => {
    if (!next || JSON.stringify(next) === JSON.stringify(state.S)) return; // our own save
    const before = { ...state.S };
    for (const k of Object.keys(state.S)) if (!(k in next)) state.S[k] = DEFAULTS[k];
    Object.assign(state.S, next);
    const changed = (...keys) => keys.some((k) => JSON.stringify(before[k]) !== JSON.stringify(state.S[k]));

    if (changed("style")) applyStyle();
    if (changed("glass")) applyGlass();
    if (changed("widgets")) applyWidgets();
    if (changed("wall", "wallUrl", "wallData", "dim")) applyWallpaper();
    if (changed("city")) loadWeather();
    tick(); // clock format, world clocks
    refreshSettingsUI();
  });

  onStored("apps", (next) => {
    if (!Array.isArray(next) || JSON.stringify(next) === JSON.stringify(state.apps)) return;
    state.apps = next;
    if (!addDialogOpen()) renderApps(); // an open edit dialog keeps its index until it closes
  });

  // an uploaded photo replaced in another tab (same "upload" setting, new image)
  onStored("wallUpload", () => { if (state.S.wall === "upload") applyWallpaper(); });
}

async function init() {
  fit();
  addEventListener("resize", fit);

  const saved = await store.get("settings", {});
  state.S = { ...DEFAULTS, ...saved };
  state.apps = await store.get("apps", DEFAULT_APPS);

  // No battery reading (desktops, Brave): give its slot to the timer, unless you've chosen your own widgets
  if (!saved.widgets && !batteryOk()) state.S.widgets = DEFAULTS.widgets.map((w) => (w === "battery" ? "timer" : w));

  // settings saved before the clearer default still hold the old 80
  if (saved.glassV !== DEFAULTS.glassV) { state.S.glass = DEFAULTS.glass; state.S.glassV = DEFAULTS.glassV; }
  applyStyle();
  applyGlass();
  applyWidgets();
  applyWallpaper();
  startClock();
  renderApps();
  onOpenSettings(() => openSheet("settings"));

  initApps();
  initSpotlight();
  initSheets();
  initKeys();
  initCalendar();

  $("#w-weather").onclick = () =>
    state.S.city ? loadWeather({ force: true }) : openSheet("settings", "#s-city");

  $("#w-world").onclick = () => { if (!state.S.clocks.length) openSheet("settings", "#s-clock-city"); };

  renderWidgets();
  loadWeather();
  initBattery();
  initTimer();

  document.addEventListener("visibilitychange", () => { if (!document.hidden) { tick(); renderWidgets(); } });
  setInterval(() => { if (!document.hidden) renderWidgets(); }, 60e3); // "Today 5:00 pm" turns red when it's late
  followOtherTabs();
  document.documentElement.dataset.started = "1"; // tells recover.js that start-up worked
  requestAnimationFrame(() => document.body.classList.add("ready"));

  // The update check waits until the page is idle, and its code loads only if it's switched on.
  if (state.S.updates) {
    (window.requestIdleCallback || setTimeout)(() =>
      import("./update.js").then((m) => m.checkForUpdate()).catch(() => {}), { timeout: 5000 });
  }
}

init().catch((err) => {
  console.error(err);
  dispatchEvent(new CustomEvent("vitrine-failed", { detail: err?.message || String(err) }));
});
