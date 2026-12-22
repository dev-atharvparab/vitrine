// Glass widgets that mirror stored data: Reminders, Notes and Battery.
import { store, state, $, $$ } from "./core.js";
import { byDue, dueLabel, isLate } from "./commands.js";

/** The "Today 5:00 pm" beside a dated reminder, red once it's late. */
export function dueTag(task) {
  const el = document.createElement("small");
  el.className = `due${!task.done && isLate(task) ? " late" : ""}`;
  el.textContent = dueLabel(task, state.S.h24);
  return el;
}

export async function renderWidgets() {
  const tasks = await store.get("tasks", []);
  const open = tasks.filter((t) => !t.done).sort(byDue); // dated ones first

  $("#rm-count").textContent = open.length;
  const list = $("#rm-list");
  list.innerHTML = open.length ? "" : `<li class="empty"><b>No Reminders</b>Tap + to add one</li>`;
  open.slice(0, 3).forEach((task) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="circle" role="button" aria-label="Complete"></span><span></span>`;
    li.lastChild.textContent = task.text;
    li.lastChild.title = task.text;
    li.firstChild.onclick = async (e) => {
      e.stopPropagation();
      li.classList.add("done");
      task.done = true;
      await store.set("tasks", tasks);
      setTimeout(() => document.dispatchEvent(new Event("tasks")), 450);
    };
    if (task.due) li.append(dueTag(task));
    list.appendChild(li);
  });

  const notes = (await store.get("notes", "")).trim();
  const [first, ...rest] = notes.split("\n");
  $("#nt-title").textContent = first || "New Note";
  $("#nt-body").textContent = notes ? rest.join(" ").trim() : "Tap to write";

  const count = open.length ? ` ${open.length}` : "";
  $("#m-tasks-count").textContent = count;
}

// ---- Which widgets show (Glass) ----
// The column has room for 6 small slots (3 rows of 2); Reminders is medium and takes 2.
export const WIDGETS = [
  ["weather", "Weather"], ["calendar", "Calendar"], ["tasks", "Reminders"], ["notes", "Notes"],
  ["battery", "Battery"], ["timer", "Timer"], ["world", "World Clock"],
];
export const SLOTS = 6;
// Brave always reports a full, charging battery to resist fingerprinting, so the reading there
// is meaningless: the widget is treated as unavailable, like in browsers without the API.
export const batteryOk = () => !!navigator.getBattery && !navigator.brave;
const size = (w) => (w === "tasks" ? 2 : w === "battery" && !batteryOk() ? 0 : 1);

export const slotsUsed = (list = state.S.widgets) => list.reduce((n, w) => n + size(w), 0);

export function applyWidgets() {
  const on = new Set(state.S.widgets);
  $$("#glass .widgets [data-w]").forEach((el) => {
    const w = el.dataset.w;
    el.classList.toggle("hide", !on.has(w) || (w === "battery" && !batteryOk()));
  });
  // with every widget off, the clock and dock centre on the whole screen
  document.body.classList.toggle("no-widgets", !$$("#glass .widgets [data-w]:not(.hide)").length);
}

export async function initBattery() {
  const widget = $("#w-battery");
  if (!batteryOk()) return widget.classList.add("hide");
  const b = await navigator.getBattery();
  const draw = () => {
    const pct = Math.round(b.level * 100);
    $("#bat-pct").textContent = `${pct}%`;
    const ring = $("#bat-ring");
    ring.style.strokeDashoffset = 264 * (1 - b.level);
    ring.style.stroke = pct <= 20 && !b.charging ? "var(--red)" : "";
    widget.classList.toggle("charging", b.charging);
  };
  draw();
  b.addEventListener("levelchange", draw);
  b.addEventListener("chargingchange", draw);
}
