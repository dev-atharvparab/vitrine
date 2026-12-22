// Exchange rates from frankfurter.dev (European Central Bank figures, no key). The whole table is
// fetched once a day, and only after a currency conversion is typed; the amount never leaves the page.
import { store } from "./core.js";

let pending = null;

async function table() {
  const saved = await store.get("rates", null);
  if (saved && Date.now() - saved.t < 24 * 3600e3) return saved;
  try {
    const r = await fetch("https://api.frankfurter.dev/v1/latest", { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    if (!r.ok || !j.rates?.USD) throw 0;
    const next = { t: Date.now(), date: j.date, rates: { ...j.rates, EUR: 1 } };
    store.set("rates", next);
    return next;
  } catch {
    if (saved) return saved; // offline: yesterday's rates, with their date shown
    throw new Error("Couldn't get exchange rates");
  }
}

export async function exchange(amount, from, to) {
  pending ??= table().finally(() => (pending = null));
  const { rates, date } = await pending;
  if (!rates[from] || !rates[to]) throw new Error("No rate for that currency");
  return { value: (amount / rates[from]) * rates[to], date };
}
