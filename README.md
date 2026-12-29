# bsf-romans-calendar

Webpage view of BSF Romans Calendar for 2027.

The site has a **Member** page (open) and a **Leader** page (password, includes leader-only events). It is published with GitHub Pages at <https://bbpi2.github.io/bsf-romans-calendar/>.

## How it works

```mermaid
flowchart TD
    subgraph local["Your computer (private)"]
        csv["events.csv"]
        build["build.mjs<br/>(npm run build)"]
    end

    subgraph pages["docs/ (public, served by GitHub Pages)"]
        members["data/members.json<br/>member events only"]
        leaders["data/leaders.json<br/>all events, encrypted"]
        index["index.html"]
        member["member.html"]
        leader["leader.html"]
        photo["data/photo.json<br/>photo, encrypted"]
        js["calendar.js<br/>draws the tiles, list and location filters"]
    end

    csv --> build
    jpg["sean-toly.jpg"] --> build
    build -- "encrypts" --> photo
    photo --> leader
    password(["Leader password"]) --> build
    build -- "drops leaderOnly rows" --> members
    build -- "encrypts everything" --> leaders

    index -- "Member button" --> member
    index -- "Leader button" --> leader
    members --> member
    leaders -- "decrypted in the browser<br/>with the password" --> leader
    member --> js
    leader --> js
```

`events.csv` and `sean-toly.jpg` are never committed. Only the contents of `docs/` are shown on the website.

## When each script runs

Scripts run on your computer when you type a command, and in the visitor's browser when a page opens. GitHub runs none of them; it only serves the files in `docs/`.

```text
YOUR COMPUTER (only when you type a command)

  npm run build ────► build.mjs ──reads── events.csv
                          │
                          ├──► docs/data/members.json   (member events)
                          ├──► docs/data/leaders.json   (all events, encrypted)
                          └──► docs/data/photo.json     (photo, encrypted)

  npm test ─────────► build.test.mjs ──► runs build.mjs on made-up events

  npm run preview ──► Python web server (runs none of these scripts itself)

        │  git commit + push
        ▼
GITHUB PAGES (serves docs/, runs nothing)
        │
        ▼
VISITOR'S BROWSER (every time a page opens)

  index.html ───► theme.js

  member.html ──► theme.js
              └─► script in page ──► fetch members.json ──► calendar.js
                                                            draws events

  leader.html ──► theme.js
              └─► script in page ──► waits for password
                                          │ Unlock clicked
                                          ▼
                                     fetch leaders.json and photo.json, decrypt
                                          │
                          wrong ◄─────────┴─────────► right
                     "Wrong password."            shows the photo
                                                        │ photo clicked
                                                        ▼
                                                  calendar.js draws events
```

| Script | When it runs |
| --- | --- |
| `build.mjs` | On `npm run build`, needed after every change to `events.csv`. Also on `node build.mjs --restore` |
| `build.test.mjs` | On `npm test`. It never touches the real events |
| `docs/theme.js` | First on all three pages, before anything is drawn. Again when the theme button is clicked or the device setting changes |
| Script in `member.html` | As soon as the page has loaded |
| Script in `leader.html` | Loads with the page, but fetches and decrypts only when Unlock is clicked |
| `docs/calendar.js` | Once the events are ready: straight away for members; for leaders, after the right password and a click on the photo. Clicking a location redraws the list |

Countdowns and hiding past events happen in the browser, so they stay correct without a new build.

## Photo

After unlocking, the Leader page shows `sean-toly.jpg`; clicking it opens the calendar. Keep the file beside `events.csv` and keep your own backup, as `--restore` recovers only the events. Run `npm run build` after changing it.

## Update events

1. Edit `events.csv`. It stays on your computer and is never committed.
2. Run `npm run build` and type the leader password twice.
3. Commit and push `docs/`.

First time on a computer: run `npm install`. First publish: in the repo, open Settings > Pages, choose "Deploy from a branch", then `main` and `/docs`.

### events.csv

Header: `date,title,description,place,type,leaderOnly`

| Column | Value |
| --- | --- |
| `date` | `YYYY-MM-DD` |
| `title`, `place` | Text. Quote a value that contains a comma |
| `description` | Optional extra line on the event tile. Quote it if it contains a comma |
| `type` | `Class Meeting`, `Leader's Meeting`, `Leader's Fellowship`, `All Class Fellowship`, `Group Fellowship`, `Finance Report` or `Staff Meeting`. Another value works too, and gets a tan card color |
| `leaderOnly` | `TRUE` hides the event from members. `FALSE` or empty shows it |

The filter buttons come from `place`, so spell each location the same way every time. For one event at two locations, write `Town Hall / Library` (with spaces around the slash).

The banners in `docs/images/` are resized copies of the originals in `assets/`, and the page colors are taken from them.

Each page follows the device's light or dark setting. The button in the top right switches theme, and that browser remembers it.

Above the filters, one tile per `type` counts down to the next event of that type.

Past events are hidden automatically, using the `Australia/Melbourne` time zone.

If `events.csv` is lost, `node build.mjs --restore` recreates it from the last build with the leader password.

## Preview

Run `npm run preview`, then open <http://localhost:8000>. The Leader page can only unlock over HTTPS or on this computer (`localhost` or `127.0.0.1`), not at `[::]` or a network IP address.

## Decisions

Made while planning with Claude Code, December 2026.

| Decision | Reason |
| --- | --- |
| GitHub Pages from a public repo | The repo already lives on GitHub, and public Pages is free |
| `events.csv` is not committed | The repo is public, so committing it would expose leader events |
| Leader data is encrypted, not just hidden behind a prompt | A browser-only password check can be bypassed by downloading the data file |
| Build locally, not in CI | CI would need the plaintext CSV in the repo |
| One CSV with a `leaderOnly` column | One place to edit. Leaders see everything, members see a subset |
| No `id`, end date or time columns | Nothing used them, and events are single-day |
| The build stops on a bad header or `leaderOnly` value | A typo should not publish a leader event |
| The site loads no third-party scripts | An outside script on the Leader page could read the password |

Encryption is AES-256-GCM with a PBKDF2-SHA256 key (600,000 iterations). The password is not stored anywhere.

## Security limitations

The Leader page keeps casual readers out, but it is not a login system. Don't put anything sensitive in `events.csv`, such as home addresses, phone numbers or meeting passcodes.

- All leaders share one password, so access can't be tracked or removed for one person.
- The encrypted file is public, so anyone can try guessing the password offline. Use a passphrase of four or more random words.
- Changing the password protects later builds only. Older versions in git history, or already downloaded, still open with the old one.
- Event type names, such as `Finance Report`, are public in this repo. Keep the titles, dates and details of leader events out of it, including commit messages.
- `events.csv` is not in git. Keep your own backup.
