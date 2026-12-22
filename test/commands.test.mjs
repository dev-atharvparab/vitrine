// node --test test/
import test from "node:test";
import assert from "node:assert/strict";
import { calc, parseCommand, parseWhen, dueLabel, isLate, byDue } from "../src/js/commands.js";

const now = new Date(2026, 11, 22, 10, 30); // a Tuesday
const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();

test("sums", () => {
  const cases = { "25*18": 450, "2+3*4": 14, "(2+3)*4": 20, "2^3^2": 512, "-2^2": -4, "200 + 10%": 220, "200 - 10%": 180, "15% of 240": 36,
    "12 x 4": 48, "3x4": 12, "1,00,000 / 4": 25000, "1,000+1": 1001, "0.1+0.2": 0.3, "10 ÷ 4": 2.5, "50% * 50%": 0.25, "2*-3": -6 };
  for (const [q, v] of Object.entries(cases)) assert.equal(calc(q), v, q);
  for (const q of ["1/0", "2+", "(2", "2 2", "a+1", "", "1..2", "2)"]) assert.equal(calc(q), null, q);
});

test("ordinary searches are left alone", () => {
  for (const q of ["2024", "covid-19", "2026-12-22", "24/7", "9/11", "022-1234567", "+91 98765", "-5", "c++", "top 10 movies", "x", "3.14", "iphone 15 pro",
    "10 in", "how to in", "5 stars to 3 stars", "timer", "timer app", "remind", "remind me", "remind me to", "remind me of you lyrics", "remind me why", "remind me again tomorrow", "remind me tomorrow", "10 constructor in toString", "i5 vs i7", "50%"]) {
    const c = parseCommand(q, now);
    assert.equal(c, null, `${q} → ${JSON.stringify(c)}`);
  }
  assert.equal(parseCommand("24/7=", now).value.toFixed(3), "3.429");
  assert.equal(parseCommand("100 - 20", now).value, 80);
});

test("conversions", () => {
  const val = (q) => { const c = parseCommand(q, now); return `${c?.value} ${c?.unit}`; };
  assert.equal(val("10 km in miles"), "6.21371 mi");
  assert.equal(val("100 f to c"), "37.78 °C");
  assert.equal(val("5ft in cm"), "152.4 cm");
  assert.equal(val("1,500 g to kg"), "1.5 kg");
  assert.equal(val("5 in to cm"), "12.7 cm");
  assert.equal(parseCommand("5 km to kg", now), null);
  for (const q of ["10 usd in inr", "$10 to inr", "10 dollars in rs", "10$ in ₹"])
    assert.deepEqual(parseCommand(q, now), { kind: "money", amount: 10, from: "USD", to: "INR" }, q);
});

test("timer", () => {
  assert.equal(parseCommand("timer 15", now).ms, 900e3);
  assert.equal(parseCommand("timer 90s", now).ms, 90e3);
  assert.equal(parseCommand("timer 1.5 hours", now).ms, 5400e3);
  assert.equal(parseCommand("stop timer", now).kind, "timer-pause");
  assert.equal(parseCommand("timer 99 hours", now), null);
});

test("reminders", () => {
  const cases = {
    "remind me to call mum tomorrow at 5pm": ["Call mum", at(2026, 12, 23, 17)],
    "remind me tomorrow 5pm to call mum": ["Call mum", at(2026, 12, 23, 17)],
    "remind me at 5 to stretch": ["Stretch", at(2026, 12, 22, 17)],
    "remind me to stretch at 9am": ["Stretch", at(2026, 12, 23, 9)],
    "remind me to stretch at 9am today": ["Stretch", at(2026, 12, 22, 9)],
    "remind me in 20 minutes to check the oven": ["Check the oven", at(2026, 12, 22, 10, 50)],
    "remind me to pay rent on 1 jan": ["Pay rent", at(2027, 1, 1), true],
    "remind me to pay rent jan 5th 18:30": ["Pay rent", at(2027, 1, 5, 18, 30)],
    "remind me to submit report on friday": ["Submit report", at(2026, 12, 25), true],
    "remind me to plan next tuesday": ["Plan", at(2026, 12, 29), true],
    "remind me to watch the match tonight": ["Watch the match", at(2026, 12, 22, 20)],
    "remind me to buy 12 eggs": ["Buy 12 eggs", undefined],
    "remind me to read Tomorrow Never Dies": ["Read Tomorrow Never Dies", undefined],
    "remind me to pay on 31 feb": ["Pay on 31 feb", undefined],
  };
  for (const [q, [text, due, day]] of Object.entries(cases)) {
    const { task } = parseCommand(q, now);
    assert.deepEqual([task.text, task.due, task.day], [text, due, day], `${q} → ${JSON.stringify(task)}`);
  }
  assert.equal(parseWhen("in 2 weeks", now).due, at(2027, 1, 5));
});

test("due labels", () => {
  assert.equal(dueLabel({ due: at(2026, 12, 22, 17) }, false, now), "Today 5:00 pm");
  assert.equal(dueLabel({ due: at(2026, 12, 23, 17) }, true, now), "Tomorrow 17:00");
  assert.equal(dueLabel({ due: at(2026, 12, 25), day: true }, true, now), "Fri");
  assert.equal(dueLabel({ due: at(2027, 1, 3), day: true }, true, now), "3 Jan 2027");
  assert.equal(isLate({ due: at(2026, 12, 22), day: true }, +now), false);
  assert.equal(isLate({ due: at(2026, 12, 21), day: true }, +now), true);
  assert.equal(isLate({ due: at(2026, 12, 22, 10) }, +now), true);
  assert.equal(isLate({}, +now), false);
  assert.deepEqual([{ n: 1 }, { n: 2 }, { n: 3, due: 5 }, { n: 4, due: 2 }].sort(byDue).map((t) => t.n), [4, 3, 1, 2]);
});
