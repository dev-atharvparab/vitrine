// Current weather from Open-Meteo (free, no API key). Cached for 30 minutes.
import { store, state, $ } from "./core.js";

const SVG = {
  sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#ffd60a"/><g stroke="#ffd60a" stroke-width="2" stroke-linecap="round"><path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></g></svg>`,
  moon: `<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="#fff"/></svg>`,
  cloud: `<svg viewBox="0 0 24 24"><path d="M7 19h10.5a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.6 1.5A3.8 3.8 0 0 0 7 19z" fill="#fff"/></svg>`,
  rain: `<svg viewBox="0 0 24 24"><path d="M7 15h10.5a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.6 1.5A3.8 3.8 0 0 0 7 15z" fill="#fff"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" stroke="#5ac8fa" stroke-width="2" stroke-linecap="round"/></svg>`,
};

/** Maps a WMO weather code to [icon, widget mood, label]. */
function describe(code, isDay) {
  if (code <= 1) return isDay ? ["sun", "", code ? "Mostly Clear" : "Sunny"] : ["moon", "night", "Clear"];
  if (code === 2) return [isDay ? "sun" : "moon", isDay ? "" : "night", "Partly Cloudy"];
  if (code === 3) return ["cloud", isDay ? "cloudy" : "night", "Cloudy"];
  if (code === 45 || code === 48) return ["cloud", isDay ? "cloudy" : "night", "Fog"];
  if (code >= 95) return ["rain", "rain", "Thunderstorm"];
  if (code >= 71 && code <= 77) return ["cloud", "cloudy", "Snow"];
  return ["rain", isDay ? "rain" : "night", code >= 80 ? "Showers" : code >= 61 ? "Rain" : "Drizzle"];
}

async function fetchWeather(city) {
  const geo = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
  ).then((r) => r.json());
  const place = geo.results?.[0];
  if (!place) throw new Error("City not found");
  const w = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      `&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto`
  ).then((r) => r.json());
  return {
    city,
    t: Date.now(),
    place: place.name,
    temp: Math.round(w.current.temperature_2m),
    code: w.current.weather_code,
    day: !!w.current.is_day,
    hi: Math.round(w.daily.temperature_2m_max[0]),
    lo: Math.round(w.daily.temperature_2m_min[0]),
  };
}

export async function loadWeather({ force = false } = {}) {
  const { city } = state.S;
  if (!city) { state.weather = null; return render(); }

  const cached = await store.get("wx", null);
  if (!force && cached?.city === city && Date.now() - cached.t < 30 * 60e3) {
    state.weather = cached;
    return render();
  }
  try {
    state.weather = await fetchWeather(city);
    store.set("wx", state.weather);
  } catch {
    state.weather = { error: true };
  }
  render();
}

export function weatherLine() {
  const w = state.weather;
  if (!w || w.error) return "";
  return `${w.place} ${w.temp}° ${describe(w.code, w.day)[2].toLowerCase()}`;
}

function render() {
  const box = $("#w-weather");
  const w = state.weather;
  if (!w || w.error) {
    box.className = "widget small glass weather empty";
    $("#wx-city").textContent = "Weather";
    $("#wx-temp").textContent = w?.error ? "Couldn't load the forecast" : "Add your city to see the forecast";
    $("#wx-icon").innerHTML = SVG.sun;
    $("#wx-desc").textContent = w?.error ? "Tap to retry" : "Tap to set up";
    $("#wx-hl").textContent = "";
  } else {
    const [icon, mood, label] = describe(w.code, w.day);
    box.className = `widget small glass weather ${mood}`;
    $("#wx-city").textContent = w.place;
    $("#wx-temp").textContent = `${w.temp}°`;
    $("#wx-icon").innerHTML = SVG[icon];
    $("#wx-desc").textContent = label;
    $("#wx-hl").textContent = `H:${w.hi}° L:${w.lo}°`;
  }
  document.dispatchEvent(new Event("weather"));
}
