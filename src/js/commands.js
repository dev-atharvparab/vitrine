// What the search field understands besides searches: sums, conversions, timers and reminders.
// Only parsing lives here, with no page access, so it can be tested on its own. A match is offered
// as a row and nothing happens until it's chosen. The extension's security policy forbids eval,
// so sums go through a small parser.

// ---- Sums ----
/** Value of an arithmetic expression, or null. Handles + - * / ^ ( ) and "200 + 10%", "15% of 240". */
export function calc(text) {
  const src = text.toLowerCase().replace(/,(?=\d{2,3}(\D|$|,|\d{3}))/g, "").replace(/[×]/g, "*").replace(/÷/g, "/")
    .replace(/−/g, "-").replace(/%\s*of\b/g, "%*").replace(/(\d|\))\s*x\s*(?=[\d(.])/g, "$1*");
  const tokens = src.match(/\d+\.?\d*|\.\d+|[-+*/^()%]|\S/g) || [];
  let i = 0;
  const fail = () => { throw 0; };

  // each level returns { v, pct }; pct marks a bare percentage, so "+ 10%" can mean "of the left side"
  const sum = () => {
    let a = product();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++], b = product();
      const n = b.pct && !a.pct ? a.v * b.v : b.v;
      a = { v: op === "+" ? a.v + n : a.v - n, pct: a.pct && b.pct };
    }
    return a;
  };
  const product = () => {
    let a = unary();
    while (tokens[i] === "*" || tokens[i] === "/") {
      const op = tokens[i++], b = unary();
      a = { v: op === "*" ? a.v * b.v : a.v / b.v };
    }
    return a;
  };
  const unary = () => {
    if (tokens[i] === "-") { i++; const a = unary(); return { ...a, v: -a.v }; }
    return power();
  };
  const power = () => {
    const a = atom();
    if (tokens[i] !== "^") return a;
    i++;
    return { v: a.v ** unary().v };
  };
  const atom = () => {
    let v;
    if (tokens[i] === "(") {
      i++;
      v = sum().v;
      if (tokens[i++] !== ")") fail();
    } else {
      if (!/^[\d.]/.test(tokens[i] ?? "")) fail();
      v = +tokens[i++];
    }
    if (tokens[i] !== "%") return { v };
    i++;
    return { v: v / 100, pct: true };
  };

  try {
    if (tokens.length > 200) return null;
    const { v } = sum();
    return i === tokens.length && Number.isFinite(v) ? +v.toPrecision(12) : null;
  } catch {
    return null;
  }
}

function sumCommand(value) {
  const asked = /=\s*$/.test(value);
  const text = value.replace(/=\s*$/, "").trim();
  if (!/\d/.test(text) || !/[-+*/^×÷−x]|%\s*of\b/i.test(text.slice(1)) || /[a-z]/i.test(text.replace(/\bof\b|x/gi, ""))) return null;
  // "2026-12-22", "24/7" and phone numbers look like sums too: those need spaces or a final "="
  if (!asked && /^[+\d.]+([-/][\d.]+)+$/.test(text)) return null;
  const v = calc(text);
  return v == null ? null : { kind: "copy", value: v, sub: text };
}

// ---- Conversions ----
// Each unit: [kind, size in that kind's base unit]. Temperatures are handled on their own.
const UNITS = {};
const add = (kind, size, names) => names.split(" ").forEach((n) => (UNITS[n] = [kind, size, names.split(" ")[0]]));
add("length", 0.001, "mm millimeter millimeters millimetre millimetres");
add("length", 0.01, "cm centimeter centimeters centimetre centimetres");
add("length", 1, "m meter meters metre metres");
add("length", 1000, "km kilometer kilometers kilometre kilometres kms");
add("length", 0.0254, "in inch inches");
add("length", 0.3048, "ft foot feet");
add("length", 0.9144, "yd yard yards");
add("length", 1609.344, "mi mile miles");
add("weight", 0.001, "g gram grams");
add("weight", 1e-6, "mg milligram milligrams");
add("weight", 1, "kg kilogram kilograms kgs kilo kilos");
add("weight", 1000, "t tonne tonnes");
add("weight", 0.028349523125, "oz ounce ounces");
add("weight", 0.45359237, "lb lbs pound pounds");
add("volume", 0.001, "ml millilitre millilitres milliliter milliliters");
add("volume", 1, "l litre litres liter liters");
add("volume", 0.2365882365, "cup cups");
add("volume", 3.785411784, "gal gallon gallons");
add("area", 1, "sqm m2");
add("area", 0.09290304, "sqft ft2");
add("area", 4046.8564224, "acre acres");
add("area", 10000, "hectare hectares ha");
add("speed", 1 / 3.6, "km/h kmh kph kmph");
add("speed", 0.44704, "mph");
add("data", 1, "kb");
add("data", 1e3, "mb");
add("data", 1e6, "gb");
add("data", 1e9, "tb");
add("time", 1, "sec second seconds secs");
add("time", 60, "min minute minutes mins");
add("time", 3600, "hr hour hours hrs");
add("time", 86400, "day days");
add("time", 604800, "week weeks");

const TEMPS = { c: "°C", celsius: "°C", "°c": "°C", f: "°F", fahrenheit: "°F", "°f": "°F" };
export const CURRENCIES = ("EUR AUD BRL CAD CHF CNY CZK DKK GBP HKD HUF IDR ILS INR ISK JPY KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY USD ZAR").split(" ");
const MONEY = { "$": "USD", "€": "EUR", "£": "GBP", "₹": "INR", "¥": "JPY", rs: "INR", rupee: "INR", rupees: "INR", dollar: "USD", dollars: "USD", euro: "EUR", euros: "EUR", yen: "JPY" };
const currency = (s) => MONEY[s] || (CURRENCIES.includes(s.toUpperCase()) ? s.toUpperCase() : null);

function convertCommand(value) {
  const m = value.toLowerCase().match(/^([$€£₹¥])?\s*(-?[\d,]*\.?\d+)\s*([a-z°$€£₹¥][a-z0-9/]*)?\s+(?:in|to|as|=)\s+([a-z°$€£₹¥][a-z0-9/]*)$/);
  if (!m || !!m[1] === !!m[3]) return null; // the unit comes before or after the number, not both
  const n = +m[2].replace(/,/g, ""), from = m[1] || m[3], to = m[4];
  if (!Number.isFinite(n)) return null;

  if (TEMPS[from] && TEMPS[to] && TEMPS[from] !== TEMPS[to]) {
    const v = TEMPS[to] === "°F" ? n * 9 / 5 + 32 : (n - 32) * 5 / 9;
    return { kind: "copy", value: +v.toFixed(2), unit: TEMPS[to], sub: `${n} ${TEMPS[from]}` };
  }
  const a = Object.hasOwn(UNITS, from) && UNITS[from], b = Object.hasOwn(UNITS, to) && UNITS[to];
  if (a && b && a[0] === b[0] && a[2] !== b[2]) {
    return { kind: "copy", value: +((n * a[1]) / b[1]).toPrecision(6), unit: b[2], sub: `${n} ${a[2]}` };
  }
  const x = currency(from), y = currency(to);
  if (x && y && x !== y) return { kind: "money", amount: n, from: x, to: y };
  return null;
}

// ---- Timer ----
function timerCommand(value) {
  const v = value.toLowerCase();
  if (/^(stop|pause) (the )?timer$|^timer (stop|pause)$/.test(v)) return { kind: "timer-pause" };
  const m = v.match(/^(?:start )?(?:a )?timer (?:for )?(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?)?$/);
  if (!m) return null;
  const unit = (m[2] || "m")[0];
  const ms = Math.round(m[1] * { s: 1e3, m: 60e3, h: 3600e3 }[unit]);
  if (ms < 1000 || ms > 24 * 3600e3) return null;
  const name = { s: "second", m: "minute", h: "hour" }[unit];
  return { kind: "timer", ms, label: `Start a ${+m[1]}-${name} timer` };
}

// ---- Reminders ----
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

// Each: [pattern, apply(match, when)]; apply returns false when the numbers make no sense.
const PHRASES = [
  [/in (\d+|an?) (min(?:ute)?s?|hours?|hrs?|days?|weeks?)/, ([, n, u], w) => {
    const k = /^an?$/.test(n) ? 1 : +n;
    if (k > 1000 || w.date || w.time) return false;
    const d = new Date(w.now);
    if (/^[mh]/.test(u)) {
      d.setTime(d.getTime() + k * (u[0] === "m" ? 60e3 : 3600e3));
      w.time = [d.getHours(), d.getMinutes()];
    } else d.setDate(d.getDate() + k * (u[0] === "w" ? 7 : 1));
    w.date = d;
  }],
  [/(today|tonight|tomorrow|tmrw)/, ([, s], w) => {
    if (w.date) return false;
    w.date = new Date(w.now);
    if (s[2] === "m" || s === "tmrw") w.date.setDate(w.date.getDate() + 1);
    if (s === "tonight") w.evening = true;
  }],
  [/(?:on |by |for )?(?:next |this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)/, ([, s], w) => {
    if (w.date) return false;
    w.date = new Date(w.now);
    w.date.setDate(w.date.getDate() + ((DAYS.indexOf(s) - w.date.getDay() + 7) % 7 || 7));
  }],
  [new RegExp(`(?:on |by |for )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MON}`), ([, d, m], w) => onDate(w, +d, m)],
  [new RegExp(`(?:on |by |for )?${MON} (\\d{1,2})(?:st|nd|rd|th)?`), ([, m, d], w) => onDate(w, +d, m)],
  [/(?:at |by )?(\d{1,2})(?::(\d\d))? ?(am|pm)/, ([, h, m, half], w) => {
    if (+h < 1 || +h > 12) return false;
    return atTime(w, (+h % 12) + (half === "pm" ? 12 : 0), +(m || 0));
  }],
  [/(?:at |by )?(\d{1,2}):(\d\d)/, ([, h, m], w) => atTime(w, +h, +m)],
  [/at (\d{1,2})/, ([, h], w) => atTime(w, +h >= 1 && +h <= 7 ? +h + 12 : +h, 0)], // "at 5" means the afternoon
  [/(?:at |by )?(noon|midday)/, (_, w) => atTime(w, 12, 0)],
];

function onDate(w, day, month) {
  if (w.date) return false;
  const m = MONTHS.indexOf(month.slice(0, 3));
  const make = (y) => new Date(y, m, day);
  let d = make(w.now.getFullYear());
  if (d < new Date(w.now.getFullYear(), w.now.getMonth(), w.now.getDate())) d = make(d.getFullYear() + 1);
  if (d.getDate() !== day || d.getMonth() !== m) return false; // 31 February
  w.date = d;
}

function atTime(w, h, m) {
  if (w.time || h > 23 || m > 59) return false;
  w.time = [h, m];
}

/** Takes date and time words off either end: "call mum tomorrow at 5pm" → { text, due, day }. */
export function parseWhen(input, now = new Date()) {
  const w = { now, date: null, time: null };
  let text = input.trim();
  for (const edge of ["end", "start"]) {
    for (let again = true; again;) {
      again = false;
      for (const [re, apply] of PHRASES) {
        const m = text.match(new RegExp(edge === "end" ? `(?:^|[\\s,]+)${re.source}$` : `^${re.source}(?=$|[\\s,])`, "i"));
        if (!m || apply(m.map((s) => s?.toLowerCase()), w) === false) continue;
        text = edge === "end" ? text.slice(0, m.index) : text.slice(m[0].length);
        text = text.replace(/^[\s,]+|[\s,]+$/g, "");
        again = true;
        break;
      }
    }
  }
  if (!w.date && !w.time) return { text };
  if (w.evening) {
    if (!w.time) w.time = [20, 0];
    else if (w.time[0] < 12) w.time[0] += 12;
  }
  const d = new Date(w.date || now);
  if (!w.time) {
    d.setHours(0, 0, 0, 0);
    return { text, due: d.getTime(), day: true };
  }
  d.setHours(w.time[0], w.time[1], 0, 0);
  if (!w.date && d <= now) d.setDate(d.getDate() + 1); // that time has passed: tomorrow
  return { text, due: d.getTime() };
}

function reminderCommand(value, now) {
  const m = value.match(/^remind me\s+(.+)$/i);
  if (!m) return null;
  // "remind me tomorrow to call mum" and "remind me to call mum tomorrow"
  const when = parseWhen(m[1].replace(/^to(\s+|$)/i, ""), now);
  const text = when.text.replace(/^(to|about)(\s+|$)/i, "").trim();
  // "remind me of you", "remind me why": a search, not something to do
  if (!text || /^(of|why|how|what|when|where|who|again)\b/i.test(text)) return null;
  return { kind: "remind", task: { text: text[0].toUpperCase() + text.slice(1), done: false, ...(when.due && { due: when.due }), ...(when.day && { day: true }) } };
}

/** The command in what was typed, or null for an ordinary search. */
export function parseCommand(value, now = new Date()) {
  const v = value.trim();
  if (v.length > 300) return null;
  return reminderCommand(v, now) || timerCommand(v) || convertCommand(v) || sumCommand(v);
}

// ---- Showing when a reminder is due ----
/** An all-day reminder is late once its day is over; a timed one as soon as its time passes. */
export const isLate = ({ due, day }, now = Date.now()) =>
  !!due && (day ? new Date(due).setHours(24, 0, 0, 0) : due) <= now;

/** "Today 17:00", "Tomorrow", "Fri 5:00 pm", "3 Jan". */
export function dueLabel({ due, day }, h24, now = new Date()) {
  if (!due) return "";
  const d = new Date(due);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  const date = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday"
    : days > 1 && days < 7 ? d.toLocaleDateString("en-GB", { weekday: "short" })
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
  if (day) return date;
  const mm = String(d.getMinutes()).padStart(2, "0"), h = d.getHours();
  return `${date} ${h24 ? `${String(h).padStart(2, "0")}:${mm}` : `${h % 12 || 12}:${mm} ${h >= 12 ? "pm" : "am"}`}`;
}

/** Dated reminders first, soonest at the top; the rest keep their order. */
export const byDue = (a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || 0;
