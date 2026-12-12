# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

See `README.md` for the CSV format, publishing steps and the reasons behind the design.

## Commands

- `npm run build`: encrypt `events.csv` into `docs/data/`. Prompts for the password, so the user runs it.
- `npm run preview`: serve `docs/` on `localhost:8000`.
- There are no tests or linter. To check the build without touching real data:
  `LEADER_PASSWORD=<4+ chars> node build.mjs <test.csv> <outdir>`

## Architecture

Static site served by GitHub Pages from `docs/`; no backend. `build.mjs` turns the private `events.csv` into `members.csv` (leader rows removed) and `leaders.json` (all rows, encrypted). `docs/calendar.js` renders CSV text for both pages; `leader.html` decrypts first.

## Rules

- The repo is public. Never commit `events.csv`, a password, or leader event details.
- The encryption parameters in `build.mjs` and `docs/leader.html` must stay in step.
- A column change touches `HEADER` in `build.mjs`, `docs/calendar.js` and the README table.
- Filter buttons are generated from `place` values (split on ` / `). `colors` in `docs/calendar.js` only sets card colors by `type`.
- When `docs/style.css` or `docs/theme.js` changes, raise their `?v=` number in all three pages.
- `docs/calendar.js` is an ES module, imported with a timestamp query so it is never served from cache.
