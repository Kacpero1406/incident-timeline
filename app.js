import { deadlines, remaining, toIcs } from "./logic.js";

const $ = (id) => document.getElementById(id);
const format = new Intl.DateTimeFormat("pl-PL", { dateStyle: "full", timeStyle: "short" });
const local = (date) => new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
let current = [];

function node(tag, text, className = "") {
  return Object.assign(document.createElement(tag), { textContent: text, className });
}

function render() {
  const aware = new Date($("aware").value);
  const notified = $("notified").value ? new Date($("notified").value) : null;
  const valid = !Number.isNaN(aware.getTime());
  const order = !notified || notified >= aware;
  $("error").textContent = !valid ? "Podaj datę i godzinę wykrycia." : !order ? "Zgłoszenie nie może być wcześniejsze niż wykrycie incydentu." : "";
  current = valid && order ? deadlines({ aware, notified, nis2: $("nis2").checked, trust: $("trust").checked, gdpr: $("gdpr").checked }) : [];
  $("ics").disabled = !current.some((d) => !d.done);
  $("list").replaceChildren(...(current.length ? current.map((d) => {
    const item = document.createElement("li");
    const state = d.done ? { text: "wysłane", tone: "good" } : remaining(d.due, new Date());
    item.append(node("strong", d.title), node("span", state.text, `left ${state.tone}`),
      node("time", format.format(d.due) + (d.estimated ? " (najpóźniej, licząc od terminu zgłoszenia)" : "")), document.createElement("span"),
      node("small", `${d.to} · ${d.basis}`));
    return item;
  }) : [node("li", "Zaznacz, czego dotyczy incydent, i podaj datę wykrycia.")]));
}

$("aware").value = local(new Date());
$("form").addEventListener("input", render);
$("form").addEventListener("submit", (event) => event.preventDefault());
$("ics").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toIcs(current, new Date())], { type: "text/calendar" }));
  Object.assign(document.createElement("a"), { href: url, download: "terminy-incydentu.ics" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
render();
setInterval(render, 60000);
