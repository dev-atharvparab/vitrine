// Pomodoro timer: a sheet in every style, a widget in Glass, a countdown in Minimal and Focus.
//
// Stored as { phase, end, left } so every open tab agrees: while running, `end` is the time it
// finishes (left is null); while paused or idle, `left` holds the remaining milliseconds.
// Nothing ticks unless the timer is running AND this tab is visible; a hidden tab keeps one
// timeout for the finish, so an idle new tab costs no CPU.
import { store, state, saveSettings, onStored, $, $$ } from "./core.js";

const KEY = "timer";
let T = null;     // current timer state
let ticker = 0;   // 1-second interval while visible and running
let finisher = 0; // timeout for the moment it ends
let audio = null; // created on the first Start click, as browsers allow sound only after a click

const minutes = (phase) => (phase === "focus" ? state.S.focusMin : state.S.breakMin) * 60e3;
const fresh = (phase = "focus") => ({ phase, end: null, left: minutes(phase) });
const running = () => !!T?.end;
const remaining = () => Math.max(0, running() ? T.end - Date.now() : T.left);

function fmt(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

async function save(next) {
  T = next;
  await store.set(KEY, T);
  schedule();
  render();
}

// ---- drawing ----
function render() {
  if (!T) return;
  const time = fmt(remaining());
  const label = T.phase === "focus" ? "Focus" : "Break";
  const idle = !running() && T.left === minutes(T.phase);

  $("#tm-phase").textContent = label;
  $("#tm-time").textContent = time;
  $("#tm-go").textContent = running() ? "Pause" : idle ? "Start" : "Resume";

  $("#tm-w-phase").textContent = label;
  $("#tm-w-time").textContent = time;
  $("#tm-w-sub").textContent = running() ? "Running" : idle ? "Tap to start" : "Paused";
  $("#w-timer").classList.toggle("break", T.phase === "break");
  $("#w-timer").classList.toggle("live", running());

  // Minimal and Focus show the countdown only while something is in progress
  const busy = running() || !idle;
  $("#m-timer").textContent = busy ? ` ${time}` : "";
  const f = $("#f-timer");
  f.classList.toggle("hide", !busy);
  f.textContent = busy ? `${label} · ${time}${running() ? "" : " · paused"}` : "";

  document.title = running() ? `${time} · ${label}` : "New Tab";
}

// ---- timing ----
function schedule() {
  clearInterval(ticker);
  clearTimeout(finisher);
  ticker = finisher = 0;
  if (!running()) return;
  finisher = setTimeout(finish, remaining() + 50);
  if (!document.hidden) ticker = setInterval(render, 1000);
}

/** Every open tab reaches the end; the lock lets exactly one of them advance and chime. */
async function finish() {
  const end = T?.end;
  const advance = async () => {
    const now = await store.get(KEY, null);
    if (!now?.end || now.end !== end) return load(); // another tab already moved on, or it was paused
    chime();
    await save(fresh(now.phase === "focus" ? "break" : "focus"));
  };
  // Browsers only let a tab play sound after you've clicked in it, so a tab you haven't touched
  // waits a moment and lets a clicked tab take the finish (and the chime) when there is one.
  if (!navigator.userActivation?.hasBeenActive) await new Promise((r) => setTimeout(r, 400));
  if (navigator.locks) await navigator.locks.request("vitrine-timer", advance);
  else await advance();
}

/** The audio output is opened only to chime, then closed again so an idle tab holds no stream. */
function quiet() {
  if (audio?.state === "running") audio.suspend();
}

function chime() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    const t = audio.currentTime;
    [0, 0.35, 0.7].forEach((d, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = i === 2 ? 1046.5 : 880;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.3);
      o.connect(g).connect(audio.destination);
      o.start(t + d);
      o.stop(t + d + 0.32);
    });
    setTimeout(quiet, 1500);
  } catch { /* no sound available; the countdown already shows it's done */ }
}

async function load() {
  T = await store.get(KEY, null);
  if (!T || !["focus", "break"].includes(T.phase)) T = fresh();
  if (running() && T.end <= Date.now()) {
    // finished while no tab was open: move to the next phase quietly
    T = fresh(T.phase === "focus" ? "break" : "focus");
    store.set(KEY, T);
  }
  schedule();
  render();
}

// ---- controls ----
/** Made during a click or key press so this tab may chime later; suspended until then. */
function allowSound() {
  if (!audio) try { audio = new AudioContext(); quiet(); } catch {}
}

/** From the search field: "timer 15" runs a focus phase of that length. */
export function startTimer(ms) {
  allowSound();
  return save({ phase: "focus", end: Date.now() + ms, left: null });
}

export function pauseTimer() {
  if (running()) return save({ ...T, end: null, left: remaining() });
}

function toggle() {
  allowSound();
  if (running()) pauseTimer();
  else save({ ...T, end: Date.now() + T.left, left: null });
}

const syncs = [];
function lengths(id, key) {
  const buttons = $$(`#${id} button`);
  const sync = () => buttons.forEach((b) => b.classList.toggle("on", +b.dataset.v === state.S[key]));
  syncs.push(sync);
  buttons.forEach((b) => (b.onclick = () => {
    // a new length applies straight away if this phase hasn't been started yet
    const samePhase = (key === "focusMin") === (T.phase === "focus");
    const untouched = !running() && T.left === minutes(T.phase);
    state.S[key] = +b.dataset.v;
    saveSettings();
    sync();
    if (samePhase && untouched) save(fresh(T.phase));
  }));
  sync();
}

export function initTimer() {
  $("#tm-go").onclick = toggle;
  $("#tm-reset").onclick = () => save(fresh(T.phase));
  $("#tm-skip").onclick = () => save(fresh(T.phase === "focus" ? "break" : "focus"));
  lengths("tm-focus", "focusMin");
  lengths("tm-break", "breakMin");

  document.addEventListener("visibilitychange", () => { schedule(); render(); });
  onStored(KEY, load); // another tab started, paused or reset it
  onStored("settings", () => syncs.forEach((s) => s())); // lengths changed in another tab

  load();
}
