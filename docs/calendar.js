// Renders the events. Shared by member.html and leader.html.
const TIMEZONE = "Australia/Melbourne"; // time zone of the events
// Date box color and the text color on it, per event type.
const INK = "#252a24";
const colors = {
  "Class Meeting": ["#a85445", "#fff"],
  "Leader's Meeting": ["#9cb1bc", INK],
  "Leader's Fellowship": ["#9daa90", INK],
  "All Class Fellowship": ["#bba387", INK],
  "Group Fellowship": ["#515b68", "#fff"],
  "Finance Report": [INK, "#f7eedf"],
  "Staff Meeting": ["#8a6a4a", "#fff"],
};
const OTHER = ["#bba387", INK];

const nav = document.querySelector("nav");
const list = document.querySelector("#list");
const next = document.querySelector("#next");
let events = []; // upcoming events, soonest first

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const fmt = (date, options) => new Date(date + "T00:00").toLocaleDateString("en", options);

// "Town Hall / Library" is one event at two locations.
const placesOf = e => e.place.split(" / ").map(p => p.trim()).filter(Boolean);

function accentStyle(type) {
  const [accent, onAccent] = colors[type] || OTHER;
  return `--accent:${accent}; --on-accent:${onAccent}`;
}

function dateBox(date, withMonth) {
  const month = withMonth ? fmt(date, { month:"short" }) : "";
  return `<div class="date">${month}<b>${Number(date.slice(8))}</b>${fmt(date, { weekday:"short" })}</div>`;
}

function renderList(filter) {
  const shown = events.filter(e => filter === "All" || placesOf(e).includes(filter));
  let month = "";
  list.innerHTML = shown.map(e => {
    const m = fmt(e.date, { month:"long", year:"numeric" });
    const heading = m === month ? "" : `<h2>${month = m}</h2>`;
    return `${heading}
      <article style="${accentStyle(e.type)}">
        ${dateBox(e.date)}
        <div>
          <small>${esc(e.type)}${e.leaderOnly ? " · Leader" : ""}</small>
          <h3>${esc(e.title)}</h3>
          <p>${esc(e.place)}</p>
          ${e.description ? `<p class="description">${esc(e.description)}</p>` : ""}
        </div>
      </article>`;
  }).join("") || "<p>No upcoming events.</p>";
  nav.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.textContent === filter));
}

// One tile per event type, showing the next event of that type.
function renderNext(today) {
  const firstOfType = events.filter((e, i) => events.findIndex(other => other.type === e.type) === i);
  next.innerHTML = firstOfType.map(e => {
    const days = (Date.parse(e.date) - Date.parse(today)) / 864e5;
    const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
    return `
      <div class="tile" style="${accentStyle(e.type)}">
        ${dateBox(e.date, true)}
        <div>
          <p>The next <strong>${esc(e.type)}</strong> is</p>
          <p class="when">${when}</p>
          ${e.title !== e.type ? `<p class="title">${esc(e.title)}</p>` : ""}
        </div>
      </div>`;
  }).join("");
  next.hidden = !firstOfType.length;
}

export function showCalendar(rows) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE });
  events = rows.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));

  ["All", ...[...new Set(events.flatMap(placesOf))].sort()].forEach(name => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => renderList(name);
    nav.append(b);
  });
  renderNext(today);
  renderList("All");
}
