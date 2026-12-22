import test from "node:test";
import assert from "node:assert/strict";
import { addMonth, deadlines, draft, missing, newIncident, nextDeadline, parseState, remaining, toIcs } from "../logic.js";

const aware = new Date(2026, 0, 28, 10, 0);
const incident = (changes = {}) => ({ ...newIncident("a1", aware.toISOString(), "Test"), ...changes });
const hours = (date) => (date - aware) / 3600000;

test("terminy NIS2: 24 i 72 godziny oraz miesiąc od zgłoszenia", () => {
  const [warning, notification, report] = deadlines(incident({ sent: { notification: new Date(2026, 0, 31, 9).toISOString() } }));
  assert.equal(hours(warning.due), 24);
  assert.equal(hours(notification.due), 72);
  assert.equal(notification.late, false);
  assert.deepEqual(report.due, new Date(2026, 1, 28, 9));
  assert.equal(report.estimated, false);
});

test("zgłoszenie wysłane po terminie jest oznaczone", () => {
  const list = deadlines(incident({ sent: { warning: new Date(2026, 0, 29, 11).toISOString() } }));
  assert.equal(list[0].late, true);
  assert.equal(list.at(-1).estimated, true);
});

test("najbliższy termin pomija wysłane zgłoszenia", () => {
  assert.equal(nextDeadline(incident({ sent: { warning: aware.toISOString() } })).id, "notification");
  assert.equal(nextDeadline(incident({ nis2: false })), null);
  assert.deepEqual(deadlines(incident({ nis2: false, gdpr: true })).map((d) => d.id), ["gdpr"]);
});

test("dostawca usług zaufania zgłasza incydent w 24 godziny", () => {
  assert.equal(hours(deadlines(incident({ trust: true })).find((d) => d.id === "notification").due), 24);
});

test("miesiąc na przełomie roku", () => {
  assert.deepEqual(addMonth(new Date(2026, 11, 31, 8)), new Date(2027, 0, 31, 8));
});

test("pozostały czas", () => {
  assert.deepEqual(remaining(new Date(aware.getTime() + 90 * 60000), aware), { text: "zostało 1 godz. 30 min", tone: "mid" });
  assert.equal(remaining(new Date(aware.getTime() - 60000), aware).tone, "bad");
});

test("szkic pokazuje braki i dziennik w kolejności zdarzeń", () => {
  const item = incident({ details: { summary: "Opis", impact: " " }, log: [{ time: "2026-01-29T10:00:00Z", text: "drugi" }, { time: "2026-01-28T10:00:00Z", text: "pierwszy" }] });
  assert.deepEqual(missing(item, "report"), ["impact", "cause", "actions"]);
  const text = draft(item, "report");
  assert.ok(text.includes("[do uzupełnienia]"));
  assert.ok(text.indexOf("pierwszy") < text.indexOf("drugi"));
  assert.ok(!draft(item, "gdpr").includes("transgraniczny"));
});

test("kalendarz pomija wysłane zgłoszenia i zabezpiecza nazwę", () => {
  const ics = toIcs([incident({ name: "Atak; serwer, VPN\nEND:VCALENDAR", sent: { warning: aware.toISOString() } })], aware);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.equal(ics.match(/^END:VCALENDAR/gm).length, 1);
  assert.ok(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  assert.match(ics.replaceAll("\r\n ", ""), /Atak\\; serwer\\, VPN\\nEND/);
});

test("import przepuszcza tylko znane dane", () => {
  const [item] = parseState(JSON.stringify([{ id: "<b>", name: "x".repeat(500), aware: aware.toISOString(), nis2: "tak", malicious: "zły", sent: { warning: "kiedyś", inne: aware }, details: { summary: "S", hack: "x" }, log: [{ time: "nie" }] }, { name: "bez daty" }]));
  assert.equal(item.id, "incydent-0");
  assert.equal(item.name.length, 120);
  assert.deepEqual([item.nis2, item.malicious, item.sent, item.details, item.log], [false, "unknown", {}, { summary: "S" }, []]);
  assert.throws(() => parseState("{}"));
});
