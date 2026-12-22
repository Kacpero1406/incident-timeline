const HOUR = 3600000;

export const FIELDS = {
  summary: "Opis zdarzenia", impact: "Skutki i dotkliwość", cause: "Rodzaj zagrożenia lub przyczyna", actions: "Zastosowane środki",
  indicators: "Oznaki naruszenia (adresy, skróty plików)", people: "Kategorie i liczba osób oraz wpisów", contact: "Kontakt do inspektora ochrony danych"
};

export const REPORTS = {
  warning: { title: "Wczesne ostrzeżenie", to: "CSIRT lub właściwy organ", basis: "NIS2, art. 23 ust. 4 lit. a", required: ["summary"], fields: ["summary", "impact"] },
  notification: { title: "Zgłoszenie incydentu", to: "CSIRT lub właściwy organ", basis: "NIS2, art. 23 ust. 4 lit. b", required: ["summary", "impact"], fields: ["summary", "impact", "indicators", "actions"] },
  report: { title: "Sprawozdanie końcowe", to: "CSIRT lub właściwy organ", basis: "NIS2, art. 23 ust. 4 lit. d", required: ["summary", "impact", "cause", "actions"], fields: ["summary", "impact", "cause", "actions"] },
  gdpr: { title: "Zgłoszenie naruszenia danych", to: "Prezes UODO", basis: "RODO, art. 33", required: ["summary", "people", "contact", "impact", "actions"], fields: ["summary", "people", "contact", "impact", "actions"] }
};

export function addMonth(date) {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + 1);
  const last = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, last));
  return result;
}

export function deadlines(incident) {
  const { aware, nis2, trust, gdpr, sent = {} } = incident;
  const start = new Date(aware);
  const after = (hours) => new Date(start.getTime() + hours * HOUR);
  const limit = after(trust ? 24 : 72);
  const entries = [];
  if (nis2) {
    entries.push(["warning", after(24)], ["notification", limit], ["report", addMonth(sent.notification ? new Date(sent.notification) : limit)]);
  }
  if (gdpr) entries.push(["gdpr", after(72)]);
  return entries.map(([id, due]) => ({
    id, due, ...REPORTS[id],
    sent: sent[id] ? new Date(sent[id]) : null,
    late: Boolean(sent[id]) && new Date(sent[id]) > due,
    estimated: id === "report" && !sent.notification
  })).sort((a, b) => a.due - b.due);
}

export function remaining(due, now) {
  const late = due < now;
  const minutes = Math.floor(Math.abs(due - now) / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const text = days ? `${days} d ${hours} godz.` : hours ? `${hours} godz. ${minutes % 60} min` : `${minutes} min`;
  return { text: late ? `po terminie: ${text}` : `zostało ${text}`, tone: late ? "bad" : minutes < 720 ? "mid" : "good" };
}

export const nextDeadline = (incident) => deadlines(incident).find((d) => !d.sent) ?? null;
export const missing = (incident, id) => REPORTS[id].required.filter((field) => !incident.details[field]?.trim());

const format = (date) => new Date(date).toLocaleString("pl-PL", { dateStyle: "long", timeStyle: "short" });

export function draft(incident, id) {
  const kind = REPORTS[id];
  const answer = { yes: "tak", no: "nie", unknown: "jeszcze nie wiadomo" };
  const lines = [`# ${kind.title}`, "", `Adresat: ${kind.to}`, `Podstawa: ${kind.basis}`, "", `Incydent: ${incident.name}`, `Wykrycie: ${format(incident.aware)}`];
  if (id !== "gdpr") lines.push(`Podejrzenie działania bezprawnego lub w złym zamiarze: ${answer[incident.malicious]}`, `Możliwy wpływ transgraniczny: ${answer[incident.crossBorder]}`);
  for (const field of kind.fields) lines.push("", `## ${FIELDS[field]}`, "", incident.details[field]?.trim() || "[do uzupełnienia]");
  if (id === "report" && incident.log.length) {
    lines.push("", "## Przebieg", "", ...sortLog(incident.log).map((entry) => `- ${format(entry.time)}: ${entry.text}`));
  }
  return `${lines.join("\n")}\n`;
}

export const sortLog = (log) => [...log].sort((a, b) => new Date(a.time) - new Date(b.time));

function icsText(text) {
  return text.replace(/[\\,;]/g, "\\$&").replace(/\r?\n/g, "\\n");
}

function fold(line) {
  const parts = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 74) { parts.push(current); current = " "; size = 1; }
    current += char;
    size += bytes;
  }
  return [...parts, current].join("\r\n");
}

export function toIcs(incidents, now) {
  const stamp = (date) => date.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = incidents.flatMap((incident) => deadlines(incident).filter((d) => !d.sent).flatMap((d) => [
    "BEGIN:VEVENT", `UID:${incident.id}-${d.id}@incident-timeline`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(d.due)}`,
    `SUMMARY:${icsText(`Termin: ${d.title} (${incident.name})`)}`, `DESCRIPTION:${icsText(d.basis)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(d.title)}`, "TRIGGER:-PT3H", "END:VALARM", "END:VEVENT"
  ]));
  return `${["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//incident-timeline//PL", ...events, "END:VCALENDAR"].map(fold).join("\r\n")}\r\n`;
}

const validDate = (value) => typeof value === "string" && !Number.isNaN(new Date(value).getTime());

export function newIncident(id, aware, name = "Nowy incydent") {
  return { id, name, aware, nis2: true, trust: false, gdpr: false, malicious: "unknown", crossBorder: "unknown", sent: {}, details: {}, log: [] };
}

export function parseState(json) {
  const raw = JSON.parse(json);
  if (!Array.isArray(raw)) throw new Error("Nieprawidłowy plik");
  const text = (value, limit) => String(value ?? "").slice(0, limit);
  const choice = (value) => (["yes", "no"].includes(value) ? value : "unknown");
  const used = new Set();
  return raw.slice(0, 200).filter((x) => x && validDate(x.aware)).map((x, i) => {
    let id = /^[\w-]{1,60}$/.test(x.id) ? x.id : `incydent-${i}`;
    while (used.has(id)) id += "-2";
    used.add(id);
    return {
      id, name: text(x.name, 120) || "Bez nazwy", aware: x.aware, nis2: x.nis2 === true, trust: x.trust === true, gdpr: x.gdpr === true,
      malicious: choice(x.malicious), crossBorder: choice(x.crossBorder),
      sent: Object.fromEntries(Object.keys(REPORTS).filter((key) => validDate(x.sent?.[key])).map((key) => [key, x.sent[key]])),
      details: Object.fromEntries(Object.keys(FIELDS).filter((key) => x.details?.[key]).map((key) => [key, text(x.details[key], 5000)])),
      log: (Array.isArray(x.log) ? x.log : []).slice(0, 500).filter((e) => validDate(e?.time) && e.text).map((e) => ({ time: e.time, text: text(e.text, 500) }))
    };
  });
}
