// Month calendar: a compact grid in Minimal, and a full Calendar sheet for every style.
import { $ } from "./core.js";

const WEEK_START = 1; // Monday

function weekdayNames() {
  const base = new Date(2024, 0, 1); // a Monday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base);
    d.setDate(1 + ((i + WEEK_START - 1 + 7) % 7));
    return d.toLocaleDateString("en-GB", { weekday: "short" });
  });
}

/** Builds the markup for one month. `short` uses single-letter weekdays. */
export function monthHTML(year, month, { short = false } = {}) {
  const today = new Date();
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() - WEEK_START + 7) % 7;
  const names = weekdayNames().map((n) => (short ? n[0] : n));

  let cells = names.map((n, i) => `<span class="cal-wd${i >= 5 ? " we" : ""}">${n}</span>`).join("");
  for (let i = 0; i < lead; i++) cells += `<span></span>`;
  for (let d = 1; d <= days; d++) {
    const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    const col = (lead + d - 1) % 7;
    cells += `<span class="cal-d${isToday ? " today" : ""}${col >= 5 ? " we" : ""}">${d}</span>`;
  }
  return cells;
}

const title = (y, m) => new Date(y, m, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

// ---- Calendar sheet (with month navigation) ----
let view = null;

function renderSheet() {
  $("#cal-title").textContent = title(view.y, view.m);
  $("#cal-grid").innerHTML = monthHTML(view.y, view.m);
  const now = new Date();
  $("#cal-today").classList.toggle("hide", view.y === now.getFullYear() && view.m === now.getMonth());
}

function shift(n) {
  const d = new Date(view.y, view.m + n, 1);
  view = { y: d.getFullYear(), m: d.getMonth() };
  renderSheet();
}

export function resetCalendarSheet() {
  const now = new Date();
  view = { y: now.getFullYear(), m: now.getMonth() };
  renderSheet();
}

// ---- Minimal's compact month ----
function renderMini() {
  const now = new Date();
  $("#m-cal-title").textContent = now.toLocaleDateString("en-GB", { month: "long" }).toLowerCase();
  $("#m-cal-grid").innerHTML = monthHTML(now.getFullYear(), now.getMonth(), { short: true });
}

export function initCalendar() {
  resetCalendarSheet();
  renderMini();
  $("#cal-prev").onclick = () => shift(-1);
  $("#cal-next").onclick = () => shift(1);
  $("#cal-today").onclick = resetCalendarSheet;

  // redraw when the day changes
  let day = new Date().getDate();
  setInterval(() => {
    if (new Date().getDate() !== day) { day = new Date().getDate(); renderMini(); resetCalendarSheet(); }
  }, 60e3);
}
