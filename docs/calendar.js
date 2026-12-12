// Renders the event list from CSV text. Shared by member.html and leader.html.
const TIMEZONE = "Australia/Melbourne"; // time zone of the events
// Date box color and the text color on it, per event type.
const INK = "#252a24";
const colors = { "Class Meeting":["#a85445", "#fff"], "Leader's Meeting":["#9cb1bc", INK], "Leader's Fellowship":["#9daa90", INK], "All Class Fellowship":["#bba387", INK], "Group Fellowship":["#515b68", "#fff"], "Finance Report":[INK, "#f7eedf"], "Staff Meeting":["#8a6a4a", "#fff"] };
const OTHER = ["#bba387", INK];

const nav = document.querySelector("nav");
const list = document.querySelector("#list");
const fmt = (d, options) => d.toLocaleDateString("en", options);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const isLeaderOnly = e => e.leaderOnly?.trim().toUpperCase() === "TRUE";
let events = [];

// "Town Hall / Library" is one event at two locations.
const placesOf = e => (e.place || "").split(" / ").map(p => p.trim()).filter(Boolean);

function render(filter) {
  list.innerHTML = "";
  let month = "";
  const shown = events
    .filter(e => filter === "All" || placesOf(e).includes(filter))
    .sort((a, b) => a.date.localeCompare(b.date));

  shown.forEach(e => {
    const d = new Date(e.date + "T00:00");
    const m = fmt(d, { month:"long", year:"numeric" });
    if (m !== month) list.insertAdjacentHTML("beforeend", `<h2>${month = m}</h2>`);
    const [accent, onAccent] = colors[e.type] || OTHER;
    list.insertAdjacentHTML("beforeend", `
      <article style="--accent:${accent}; --on-accent:${onAccent}">
        <div class="date"><b>${d.getDate()}</b>${fmt(d, { weekday:"short" })}</div>
        <div><small>${esc(e.type)}${isLeaderOnly(e) ? " · Leader" : ""}</small><h3>${esc(e.title)}</h3><p>${esc(e.place)}</p>${e.description ? `<p class="description">${esc(e.description)}</p>` : ""}</div>
      </article>`);
  });

  if (!shown.length) list.innerHTML = "<p>No upcoming events.</p>";
  nav.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.textContent === filter));
}

// One tile per event type, showing the next event of that type.
function renderNext(today) {
  const section = document.querySelector("#next");
  const next = new Map();
  for (const e of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!next.has(e.type)) next.set(e.type, e);
  }
  section.innerHTML = [...next.values()].map(e => {
    const days = (Date.parse(e.date) - Date.parse(today)) / 864e5;
    const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
    const d = new Date(e.date + "T00:00");
    const [accent, onAccent] = colors[e.type] || OTHER;
    return `
      <div class="tile" style="--accent:${accent}; --on-accent:${onAccent}">
        <div class="date">${fmt(d, { month:"short" })}<b>${d.getDate()}</b>${fmt(d, { weekday:"short" })}</div>
        <div>
          <p>The next <strong>${esc(e.type)}</strong> is</p>
          <p class="when">${when}</p>
          ${e.title !== e.type ? `<p class="title">${esc(e.title)}</p>` : ""}
        </div>
      </div>`;
  }).join("");
  section.hidden = !next.size;
}

export function showCalendar(csvText) {
  const { data } = Papa.parse(csvText, { header: true, skipEmptyLines: "greedy" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE });
  events = data.filter(e => e.date >= today);

  ["All", ...[...new Set(events.flatMap(placesOf))].sort()].forEach(name => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => render(name);
    nav.append(b);
  });
  renderNext(today);
  render("All");
}
