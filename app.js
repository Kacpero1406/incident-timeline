import { deadlines, draft, FIELDS, missing, newIncident, nextDeadline, parseState, remaining, sortLog, toIcs } from "./logic.js";
import { $, download, el, read, write } from "./ui.js";

const KEY = "incident-timeline";
const format = new Intl.DateTimeFormat("pl-PL", { dateStyle: "full", timeStyle: "short" });
const short = new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" });
const local = (value) => { const date = new Date(value); return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
let incidents = [];
let selected = null;
try { incidents = parseState(read(KEY) ?? "[]"); } catch { incidents = []; }

const current = () => incidents.find((x) => x.id === selected);

function save() {
  $("storage").textContent = write(KEY, JSON.stringify(incidents)) ? "" : "Przeglądarka blokuje zapis. Pobierz kopię, żeby nie stracić danych.";
}

function example() {
  const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
  const ransomware = Object.assign(newIncident(crypto.randomUUID(), ago(20), "Ransomware na serwerze plików"), {
    gdpr: true, malicious: "yes", crossBorder: "no", sent: { warning: ago(12) },
    details: {
      summary: "Szyfrowanie udziałów sieciowych na serwerze plików. Atak zatrzymany przez odłączenie serwera od sieci.",
      impact: "Brak dostępu do dokumentów działu sprzedaży przez około 8 godzin. Część plików zawierała dane klientów.",
      actions: "Izolacja serwera, reset haseł administratorów, odtwarzanie danych z kopii zapasowej.",
      indicators: "Połączenia wychodzące do 203.0.113.24, pliki z rozszerzeniem .locked"
    },
    log: [
      { time: ago(20), text: "Pracownik zgłasza, że nie może otworzyć plików" }, { time: ago(19.5), text: "Administrator odłącza serwer od sieci" },
      { time: ago(14), text: "Kopia zapasowa z poprzedniego dnia sprawdzona, jest kompletna" }, { time: ago(12), text: "Wysłane wczesne ostrzeżenie" }]
  });
  const phishing = Object.assign(newIncident(crypto.randomUUID(), ago(80), "Przejęta skrzynka pocztowa"), {
    malicious: "yes", sent: { warning: ago(60), notification: ago(30) }, details: { summary: "Pracownik podał hasło na fałszywej stronie logowania." }
  });
  return [ransomware, phishing];
}

function renderList() {
  const items = incidents.map((incident) => {
    const next = nextDeadline(incident);
    const state = next ? remaining(next.due, new Date()) : { text: "wszystko wysłane", tone: "good" };
    const button = el("button", { type: "button" }, el("strong", { textContent: incident.name }), el("small", { className: state.tone, textContent: next ? `${next.title}: ${state.text}` : deadlines(incident).length ? state.text : "brak obowiązku zgłoszenia" }));
    button.setAttribute("aria-current", String(incident.id === selected));
    button.addEventListener("click", () => select(incident.id));
    return button;
  });
  $("list").replaceChildren(...(items.length ? items : [el("p", { className: "empty", textContent: "Brak incydentów. Dodaj pierwszy albo wczytaj przykład." })]));
  $("ics").disabled = !incidents.some(nextDeadline);
  $("exportJson").disabled = !incidents.length;
}

function renderDeadlines() {
  const incident = current();
  const now = new Date();
  const list = deadlines(incident);
  $("deadlines").replaceChildren(...(list.length ? list.map((d) => {
    const state = d.sent ? { text: d.late ? "wysłane po terminie" : "wysłane na czas", tone: d.late ? "bad" : "good" } : remaining(d.due, now);
    const input = el("input", { type: "datetime-local", value: d.sent ? local(d.sent) : "", min: local(incident.aware) });
    input.addEventListener("change", () => {
      if (input.value && new Date(input.value) >= new Date(incident.aware)) incident.sent[d.id] = new Date(input.value).toISOString();
      else delete incident.sent[d.id];
      save(); renderList(); renderDeadlines();
    });
    return el("li", {}, el("div", {}, el("strong", { textContent: d.title }), el("time", { textContent: format.format(d.due) + (d.estimated ? " (najpóźniej)" : "") }), el("small", { textContent: `${d.to} · ${d.basis}` })),
      el("div", { className: "state" }, el("b", { className: state.tone, textContent: state.text }), el("label", {}, "Data wysłania", input)));
  }) : [el("li", { className: "empty", textContent: "Zaznacz powyżej, czego dotyczy incydent." })]));
  const options = list.map((d) => new Option(d.title, d.id));
  const chosen = $("kind").value;
  $("kind").replaceChildren(...options);
  $("kind").value = list.some((d) => d.id === chosen) ? chosen : (nextDeadline(incident)?.id ?? list[0]?.id ?? "");
  $("drafts").hidden = !list.length;
  renderDraft();
}

function renderDraft() {
  const id = $("kind").value;
  if (!id) return;
  const gaps = missing(current(), id);
  $("gaps").textContent = gaps.length ? `Brakuje: ${gaps.map((g) => FIELDS[g].toLowerCase()).join(", ")}.` : "Wszystkie wymagane pola są wypełnione.";
  $("gaps").className = gaps.length ? "mid" : "good";
  $("draft").textContent = draft(current(), id);
}

function renderLog() {
  const incident = current();
  $("log").replaceChildren(...(incident.log.length ? sortLog(incident.log).map((entry) => {
    const remove = el("button", { type: "button", className: "link", textContent: "Usuń", ariaLabel: `Usuń wpis: ${entry.text}` });
    remove.addEventListener("click", () => { incident.log.splice(incident.log.indexOf(entry), 1); save(); renderLog(); renderDraft(); });
    return el("li", {}, el("time", { textContent: short.format(new Date(entry.time)) }), el("span", { textContent: entry.text }), remove);
  }) : [el("li", { className: "empty", textContent: "Zapisuj tu kolejne działania. Trafią do sprawozdania końcowego." })]));
}

function select(id) {
  selected = id;
  const incident = current();
  $("incident").hidden = !incident;
  renderList();
  if (!incident) return;
  $("name").value = incident.name;
  $("aware").value = local(incident.aware);
  for (const key of ["nis2", "trust", "gdpr"]) $(key).checked = incident[key];
  for (const key of ["malicious", "crossBorder"]) $(key).value = incident[key];
  for (const key of Object.keys(FIELDS)) $(key).value = incident.details[key] ?? "";
  $("logTime").value = local(Date.now());
  renderDeadlines();
  renderLog();
}

$("details").replaceChildren(...Object.entries(FIELDS).map(([id, name]) => el("label", {}, name, el("textarea", { id, rows: 2, maxLength: 5000 }))));

$("form").addEventListener("input", () => {
  const incident = current();
  const aware = new Date($("aware").value);
  $("error").textContent = Number.isNaN(aware.getTime()) ? "Podaj datę i godzinę wykrycia." : "";
  incident.name = $("name").value.trim() || "Bez nazwy";
  if (!$("error").textContent) incident.aware = aware.toISOString();
  for (const key of ["nis2", "trust", "gdpr"]) incident[key] = $(key).checked;
  for (const key of ["malicious", "crossBorder"]) incident[key] = $(key).value;
  save(); renderList(); renderDeadlines();
});
$("details").addEventListener("input", (event) => { current().details[event.target.id] = event.target.value; save(); renderDraft(); });
for (const id of ["form", "logForm"]) $(id).addEventListener("submit", (event) => event.preventDefault());
$("logForm").addEventListener("submit", () => {
  current().log.push({ time: new Date($("logTime").value).toISOString(), text: $("logText").value.trim() });
  $("logText").value = "";
  save(); renderLog(); renderDraft();
});
$("kind").addEventListener("change", renderDraft);
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("draft").textContent); $("copy").textContent = "Skopiowano"; } catch { $("copy").textContent = "Nie udało się skopiować"; }
  setTimeout(() => { $("copy").textContent = "Kopiuj"; }, 1500);
});
$("saveDraft").addEventListener("click", () => download(`${$("kind").value}.md`, "text/markdown;charset=utf-8", $("draft").textContent));
$("add").addEventListener("click", () => {
  const incident = newIncident(crypto.randomUUID(), new Date().toISOString());
  incidents.unshift(incident);
  save(); select(incident.id);
  $("name").select();
});
$("example").addEventListener("click", () => {
  const added = example();
  incidents = [...added, ...incidents];
  save(); select(added[0].id);
});
$("remove").addEventListener("click", () => {
  if (!confirm("Usunąć ten incydent?")) return;
  incidents = incidents.filter((x) => x.id !== selected);
  save(); select(incidents[0]?.id ?? null);
});
$("ics").addEventListener("click", () => download("terminy-incydentow.ics", "text/calendar", toIcs(incidents, new Date())));
$("exportJson").addEventListener("click", () => download("incydenty.json", "application/json", JSON.stringify(incidents, null, 2)));
$("import").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  try {
    const loaded = parseState(await file.text());
    if (incidents.length && !confirm("Zastąpić obecne incydenty wczytanymi z pliku?")) return;
    incidents = loaded;
    save(); select(incidents[0]?.id ?? null);
  } catch { alert("To nie jest poprawny plik z incydentami."); }
});
select(incidents[0]?.id ?? null);
setInterval(() => { renderList(); if (current() && !$("deadlines").contains(document.activeElement)) renderDeadlines(); }, 60000);
