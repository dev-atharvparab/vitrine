// World clocks: up to three cities, shown in the Glass widget and Minimal's top line.
// Times come from the browser's own time-zone data; the network is used only once, when a city is
// added, to look up its time zone (Open-Meteo's geocoder, already used for weather).
import { state, saveSettings, $, esc } from "./core.js";

export const MAX_CLOCKS = 3;
const formatters = new Map(); // one Intl formatter per zone, reused every minute

function fmt(tz) {
  if (!formatters.has(tz)) {
    formatters.set(tz, new Intl.DateTimeFormat("en-GB", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
    }));
  }
  return formatters.get(tz);
}

/** Time in `tz`, plus how it differs from here: "Tomorrow, +5:30". */
export function zoneTime(tz, now = new Date()) {
  const p = Object.fromEntries(fmt(tz).formatToParts(now).map((x) => [x.type, +x.value]));
  const there = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const here = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const diff = Math.round((there - here) / 60e3); // minutes ahead of local time
  const dayDiff = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  const abs = Math.abs(diff);
  const offset = diff === 0 ? "same time" : `${diff < 0 ? "−" : "+"}${Math.floor(abs / 60)}${abs % 60 ? `:${String(abs % 60).padStart(2, "0")}` : "h"}`;
  const day = dayDiff > 0 ? "Tomorrow" : dayDiff < 0 ? "Yesterday" : "Today";
  const mm = String(p.minute).padStart(2, "0");
  if (state.S.h24) return { time: `${String(p.hour).padStart(2, "0")}:${mm}`, ampm: "", day, offset };
  return { time: `${p.hour % 12 || 12}:${mm}`, ampm: p.hour >= 12 ? "pm" : "am", day, offset };
}

/** Called by the clock every minute. */
export function renderWorld(now = new Date()) {
  const list = $("#wc-list");
  const clocks = state.S.clocks;
  $("#w-world").classList.toggle("empty", !clocks.length); // an empty widget opens Settings when tapped
  if (!clocks.length) {
    list.innerHTML = `<li class="wc-empty"><b>No cities yet</b>Tap to add one</li>`;
    return;
  }
  list.innerHTML = clocks.map(({ name, tz }) => {
    const z = zoneTime(tz, now);
    return `<li><div><span class="wc-city">${esc(name)}</span><span class="wc-off">${z.day}, ${z.offset}</span></div><span class="wc-time">${z.time}<small>${z.ampm}</small></span></li>`;
  }).join("");
}

/** "tokyo 21:04 · london 13:04" for Minimal's header. */
export function worldLine(now = new Date()) {
  return state.S.clocks.map(({ name, tz }) => {
    const z = zoneTime(tz, now);
    return `${name.toLowerCase()} ${z.time}${z.ampm ? ` ${z.ampm}` : ""}`;
  }).join(" · ");
}

/** Looks up a city's time zone and adds it. Throws an Error with a message to show. */
export async function addClock(query) {
  if (state.S.clocks.length >= MAX_CLOCKS) throw new Error(`Up to ${MAX_CLOCKS} cities`);
  let place;
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1`);
    place = (await r.json()).results?.[0];
  } catch {
    throw new Error("Couldn't look that up, check your connection");
  }
  if (!place?.timezone) throw new Error("City not found");
  try { fmt(place.timezone); } catch { throw new Error("Unknown time zone"); }
  state.S.clocks = [...state.S.clocks, { name: place.name, tz: place.timezone }];
  saveSettings();
}

export function removeClock(i) {
  state.S.clocks = state.S.clocks.filter((_, j) => j !== i);
  saveSettings();
}
