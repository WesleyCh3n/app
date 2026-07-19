---
name: verify
description: Build, launch, and drive the Painlog PWA in headless Chrome to verify changes end-to-end.
---

# Verifying Painlog

Vite + React + TS PWA. All data lives in IndexedDB (`painlog` database, `entries` + `photos` stores) — no backend.

## Build & launch

App source lives in the `painlog/` subfolder (this repo is an apps monorepo
deployed to https://wesleych3n.github.io/app/, base path `/app/painlog/`).

```bash
npm --prefix painlog run build                          # tsc -b && vite build
npm --prefix painlog run preview -- --port 4173 --strictPort   # run in background
# app is served at http://localhost:4173/app/painlog/  (note the base path!)
```

## Drive

Use `playwright-core` with system Chrome (no browser download needed):

```js
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
```

Flows worth driving:
- Home: `.calendar-day.is-selected` should be today; `.day-header h2` starts with "Today".
- Add entry: "+ Log pain" → `.sheet` → select body part, `.segmented` side, range input, textarea, `setInputFiles` on `input[type=file][accept="image/*"]` → Save → `.entry-card` appears and `.calendar-dot` shows on the day.
- Persistence: reload, entry + photo thumb survive.
- Backup/Restore: "Backup" triggers a download; "Restore" opens a file chooser (use `page.waitForEvent('filechooser')`). Wipe with `indexedDB.deleteDatabase('painlog')` + reload to test restore from scratch.
- Delete uses `confirm()`; lightbox/import alerts use `alert()` — install a `page.on('dialog')` handler up front or clicks will hang.

## Gotchas

- Service worker only registers in prod builds (`import.meta.env.PROD`) — dev server (`npm run dev`) skips it, which also avoids stale-cache confusion.
- Entry timestamps use `Date.now()` at save time, so cards on past dates show the time you saved, not the selected date.
