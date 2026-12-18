// Clocks and dates for all three styles.
import { state, $ } from "./core.js";
import { weatherLine } from "./weather.js";
import { renderWorld, worldLine } from "./worldclock.js";

function parts(d = new Date()) {
  let h = d.getHours();
  const ampm = h >= 12 ? "pm" : "am";
  if (!state.S.h24) h = h % 12 || 12;
  const hh = state.S.h24 ? String(h).padStart(2, "0") : String(h);
  return { time: `${hh}:${String(d.getMinutes()).padStart(2, "0")}`, ampm: state.S.h24 ? "" : ampm };
}

export function renderMeta() {
  const d = new Date();
  const date = d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" }).replace(",", "");
  const wx = weatherLine();
  $("#m-meta").innerHTML = `<b>${date}</b>${wx ? `<i>/</i>${wx}` : ""}`;
  $("#m-world").textContent = worldLine(d); // own line, so three cities never push the nav off-screen
}

/** Sets a clock's digits and the copy the glass sheen is drawn from; skips the DOM when unchanged. */
function setNum(el, t) {
  if (el.dataset.t === t) return;
  el.textContent = t;
  el.dataset.t = t;
}

export function tick() {
  const d = new Date();
  const { time, ampm } = parts(d);
  const longDate = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  // Glass
  setNum($("#g-clock"), time);
  $("#g-date").textContent = longDate;
  $("#cal-day").textContent = d.toLocaleDateString("en-GB", { weekday: "long" });
  $("#cal-num").textContent = d.getDate();
  if (state.S.widgets.includes("world")) renderWorld(d);

  // Minimal
  setNum($("#m-time"), time);
  $("#m-ampm").textContent = ampm;
  renderMeta();

  // Focus
  setNum($("#f-clock"), time);
  const hr = d.getHours();
  const greet = hr < 5 ? "Good night" : hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  $("#f-greet").textContent = greet;
  $("#f-day").textContent = longDate;
}

export function startClock() {
  tick();
  // align updates to the start of each minute
  setTimeout(() => { tick(); setInterval(tick, 60e3); }, 60e3 - (Date.now() % 60e3) + 50);
  document.addEventListener("weather", renderMeta);
}
