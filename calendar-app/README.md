# Calendar App

A lightweight, dependency-free calendar web app with month view, events, localStorage persistence, search, and ICS export.

## Quick start

- Open `calendar-app/index.html` in a browser.
- Or serve the folder (recommended for dialog/ICS in some browsers):
  - Python 3: `python3 -m http.server --directory calendar-app 8080`
  - Node: `npx http-server calendar-app -p 8080 --silent`
  - Then open `http://localhost:8080`.

## Features

- Month navigation (◀ ▶), Today button
- Click + or double-click a day to add events
- Edit/Delete events by clicking an event chip
- Times are optional; all-day events supported
- Events saved locally (localStorage)
- Search/filter by title or time
- Keyboard: Left/Right = month, T = today, / = focus search
- Export all events to `.ics`

## Notes

- Week starts on Sunday.
- Data is stored in your browser under `localStorage` key `calendar.events.v1`.
- No backend required.

## License

MIT