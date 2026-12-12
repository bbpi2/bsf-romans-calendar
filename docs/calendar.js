// Renders the event list from CSV text. Shared by member.html and leader.html.
const TIMEZONE = "Australia/Melbourne"; // time zone of the events
const colors = { Community:"#0f8a6d", Music:"#7c4ddb", Workshop:"#d1582b" };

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
    .sort((a, b) => (a.date + (a.startTime || "")).localeCompare(b.date + (b.startTime || "")));

  shown.forEach(e => {
    const d = new Date(e.date + "T00:00");
    const m = fmt(d, { month:"long", year:"numeric" });
    if (m !== month) list.insertAdjacentHTML("beforeend", `<h2>${month = m}</h2>`);
    const time = [e.startTime, e.startTime && e.endTime].filter(Boolean).join("–");
    list.insertAdjacentHTML("beforeend", `
      <article style="--accent:${colors[e.type] || "#6b6875"}">
        <div class="date"><b>${d.getDate()}</b>${fmt(d, { weekday:"short" })}</div>
        <div><small>${esc(e.type)}${isLeaderOnly(e) ? " · Leader" : ""}</small><h3>${esc(e.title)}</h3><p>${esc([time, e.place].filter(Boolean).join(" · "))}</p></div>
      </article>`);
  });

  if (!shown.length) list.innerHTML = "<p>No upcoming events.</p>";
  nav.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.textContent === filter));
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
  render("All");
}
