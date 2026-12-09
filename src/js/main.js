// Entry point: load settings, render, and wire global keyboard shortcuts.
import { store, state, DEFAULTS, DEFAULT_APPS, STYLES, applyStyle, applyGlass, go, $ } from "./core.js";
import { applyWallpaper } from "./wallpaper.js";
import { loadWeather } from "./weather.js";
import { startClock, tick } from "./clock.js";
import { renderApps, initApps, setEditing, onOpenSettings, addDialogOpen, closeAddDialog } from "./apps.js";
import { initSpotlight, openSpotlight, closeSpotlight, spotlightOpen } from "./spotlight.js";
import { initSheets, openSheet, closeSheet, sheetOpen } from "./sheets.js";
import { renderWidgets, initBattery } from "./widgets.js";
import { initCalendar } from "./calendar.js";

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
      return setEditing(false);
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const digit = e.code.match(/^Digit([1-9])$/);
      if (digit && state.apps[digit[1] - 1]) { e.preventDefault(); return go(state.apps[digit[1] - 1][1]); }
      if (e.code === "KeyT") { e.preventDefault(); return openSheet("tasks"); }
      if (e.code === "KeyN") { e.preventDefault(); return openSheet("notes"); }
      if (e.code === "KeyC") { e.preventDefault(); return openSheet("calendar"); }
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

async function init() {
  fit();
  addEventListener("resize", fit);

  const saved = await store.get("settings", {});
  state.S = { ...DEFAULTS, ...saved };
  state.apps = await store.get("apps", DEFAULT_APPS);

  // settings saved before the clearer default still hold the old 80
  if (saved.glassV !== DEFAULTS.glassV) { state.S.glass = DEFAULTS.glass; state.S.glassV = DEFAULTS.glassV; }
  applyStyle();
  applyGlass();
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

  renderWidgets();
  loadWeather();
  initBattery();

  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  requestAnimationFrame(() => document.body.classList.add("ready"));
}

init();
