// Glass widgets that mirror stored data: Reminders, Notes and Battery.
import { store, $ } from "./core.js";

export async function renderWidgets() {
  const tasks = await store.get("tasks", []);
  const open = tasks.filter((t) => !t.done);

  $("#rm-count").textContent = open.length;
  const list = $("#rm-list");
  list.innerHTML = open.length ? "" : `<li class="empty"><b>No Reminders</b>Tap + to add one</li>`;
  open.slice(0, 3).forEach((task) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="circle" role="button" aria-label="Complete"></span><span></span>`;
    li.lastChild.textContent = task.text;
    li.firstChild.onclick = async (e) => {
      e.stopPropagation();
      li.classList.add("done");
      task.done = true;
      await store.set("tasks", tasks);
      setTimeout(() => document.dispatchEvent(new Event("tasks")), 450);
    };
    list.appendChild(li);
  });

  const notes = (await store.get("notes", "")).trim();
  const [first, ...rest] = notes.split("\n");
  $("#nt-title").textContent = first || "New Note";
  $("#nt-body").textContent = notes ? rest.join(" ").trim() : "Tap to write";

  const count = open.length ? ` ${open.length}` : "";
  $("#m-tasks-count").textContent = count;
}

export async function initBattery() {
  const widget = $("#w-battery");
  // Brave always reports a full, charging battery to resist fingerprinting,
  // so the reading there is meaningless: hide the widget as if unsupported.
  if (!navigator.getBattery || navigator.brave) return widget.classList.add("hide");
  const b = await navigator.getBattery();
  const draw = () => {
    const pct = Math.round(b.level * 100);
    $("#bat-pct").textContent = `${pct}%`;
    const ring = $("#bat-ring");
    ring.style.strokeDashoffset = 264 * (1 - b.level);
    ring.style.stroke = pct <= 20 && !b.charging ? "var(--red)" : "var(--green)";
    widget.classList.toggle("charging", b.charging);
  };
  draw();
  b.addEventListener("levelchange", draw);
  b.addEventListener("chargingchange", draw);
}
