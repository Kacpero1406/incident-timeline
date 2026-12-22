const HOUR = 3600000;

export function addMonth(date) {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + 1);
  const last = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, last));
  return result;
}

export function deadlines({ aware, notified = null, nis2 = true, trust = false, gdpr = false }) {
  const list = [];
  const after = (hours) => new Date(aware.getTime() + hours * HOUR);
  const limit = trust ? 24 : 72;
  if (nis2) {
    list.push({ id: "warning", title: "Wczesne ostrzeżenie", to: "CSIRT lub właściwy organ", basis: "NIS2, art. 23 ust. 4 lit. a", due: after(24) });
    list.push({ id: "notification", title: "Zgłoszenie incydentu", to: "CSIRT lub właściwy organ", basis: "NIS2, art. 23 ust. 4 lit. b", due: after(limit), done: notified !== null });
    list.push({
      id: "report", title: "Sprawozdanie końcowe", to: "CSIRT lub właściwy organ", basis: "NIS2, art. 23 ust. 4 lit. d",
      due: addMonth(notified ?? after(limit)), estimated: notified === null
    });
  }
  if (gdpr) list.push({ id: "gdpr", title: "Zgłoszenie naruszenia danych", to: "Prezes UODO", basis: "RODO, art. 33 ust. 1", due: after(72) });
  return list.sort((a, b) => a.due - b.due);
}

export function remaining(due, now) {
  const late = due < now;
  const minutes = Math.floor(Math.abs(due - now) / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const text = days ? `${days} d ${hours} godz.` : hours ? `${hours} godz. ${minutes % 60} min` : `${minutes} min`;
  return { text: late ? `po terminie: ${text}` : `zostało ${text}`, tone: late ? "bad" : minutes < 720 ? "mid" : "good" };
}

export function toIcs(list, now) {
  const stamp = (date) => date.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = list.filter((d) => !d.done).flatMap((d) => [
    "BEGIN:VEVENT", `UID:${d.id}-${d.due.getTime()}@incident-timeline`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(d.due)}`,
    `SUMMARY:Termin: ${d.title}`, `DESCRIPTION:${d.basis.replaceAll(",", "\\,")}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${d.title}`, "TRIGGER:-PT3H", "END:VALARM", "END:VEVENT"
  ]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//incident-timeline//PL", ...events, "END:VCALENDAR", ""].join("\r\n");
}
