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

export function tick() {
  const d = new Date();
  const { time, ampm } = parts(d);
  const longDate = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  // Glass
  $("#g-clock").textContent = time;
  $("#g-date").textContent = longDate;
  $("#cal-day").textContent = d.toLocaleDateString("en-GB", { weekday: "long" });
  $("#cal-num").textContent = d.getDate();
  if (state.S.widgets.includes("world")) renderWorld(d);

  // Minimal
  $("#m-clock").innerHTML = `${time}${ampm ? `<span class="ampm">${ampm}</span>` : ""}`;
  renderMeta();

  // Focus
  $("#f-clock").textContent = time;
  const hr = d.getHours();
  const greet = hr < 5 ? "Good night" : hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  $("#f-date").textContent = `${greet} · ${longDate}`;
}

export function startClock() {
  tick();
  // align updates to the start of each minute
  setTimeout(() => { tick(); setInterval(tick, 60e3); }, 60e3 - (Date.now() % 60e3) + 50);
  document.addEventListener("weather", renderMeta);
}
