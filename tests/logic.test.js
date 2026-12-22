import test from "node:test";
import assert from "node:assert/strict";
import { addMonth, deadlines, remaining, toIcs } from "../logic.js";

const aware = new Date(2026, 0, 28, 10, 0);
const hours = (a, b) => (b - a) / 3600000;

test("terminy NIS2: 24 i 72 godziny oraz miesiąc od zgłoszenia", () => {
  const notified = new Date(2026, 0, 31, 9, 0);
  const [warning, notification, report] = deadlines({ aware, notified });
  assert.equal(hours(aware, warning.due), 24);
  assert.equal(hours(aware, notification.due), 72);
  assert.equal(notification.done, true);
  assert.deepEqual(report.due, new Date(2026, 1, 28, 9, 0));
  assert.equal(report.estimated, false);
});

test("bez wysłanego zgłoszenia termin sprawozdania jest szacunkiem", () => {
  assert.equal(deadlines({ aware }).at(-1).estimated, true);
});

test("RODO ma osobny termin", () => {
  assert.deepEqual(deadlines({ aware, nis2: false, gdpr: true }).map((d) => d.id), ["gdpr"]);
  assert.equal(deadlines({ aware, nis2: false, gdpr: false }).length, 0);
});

test("miesiąc na przełomie roku", () => {
  assert.deepEqual(addMonth(new Date(2026, 11, 31, 8)), new Date(2027, 0, 31, 8));
});

test("pozostały czas", () => {
  assert.deepEqual(remaining(new Date(aware.getTime() + 90 * 60000), aware), { text: "zostało 1 godz. 30 min", tone: "mid" });
  assert.equal(remaining(new Date(aware.getTime() - 60000), aware).tone, "bad");
});

test("kalendarz pomija wysłane zgłoszenie", () => {
  const ics = toIcs(deadlines({ aware, notified: aware }), aware);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(ics, /DTSTART:\d{8}T\d{6}Z/);
});

test("dostawca usług zaufania zgłasza incydent w 24 godziny", () => {
  const list = deadlines({ aware, trust: true });
  assert.equal(hours(aware, list.find((d) => d.id === "notification").due), 24);
});
