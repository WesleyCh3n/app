---
name: verify
description: Build, launch, and drive the HealthLog PWA in headless Chrome to verify changes end-to-end.
---

# Verifying HealthLog

Vite + React + TS PWA. All data lives in IndexedDB (database `healthlog`,
`entries` + `photos` stores) — no backend. On startup the app migrates any
legacy `painlog` database (the pre-rename name) into `healthlog` and deletes it.

## Build & launch

App source lives in the `healthlog/` subfolder (this repo is an apps monorepo
deployed to https://wesleych3n.github.io/apps/, base path `/apps/healthlog/`).

```bash
npm --prefix healthlog run build                          # tsc -b && vite build
npm --prefix healthlog run preview -- --port 4173 --strictPort   # run in background
# app is served at http://localhost:4173/apps/healthlog/  (note the base path!)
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
- Add entry: the "＋" button (aria-label 記錄疼痛) → `.sheet` (no title) → select body part, `.segmented` side, range input, textarea, `setInputFiles` on `input[type=file][accept="image/*"]` → 儲存 → `.entry-card` appears and `.calendar-dot` shows on the day. UI is Traditional Chinese (zh-TW).
- Persistence: reload, entry + photo thumb survive.
- Backup/Restore: "Backup" triggers a download; "Restore" opens a file chooser (use `page.waitForEvent('filechooser')`). Wipe with `indexedDB.deleteDatabase('healthlog')` + reload to test restore from scratch.
- Delete uses `confirm()`; lightbox/import alerts use `alert()` — install a `page.on('dialog')` handler up front or clicks will hang.

## Gotchas

- Service worker only registers in prod builds (`import.meta.env.PROD`) — dev server (`npm run dev`) skips it, which also avoids stale-cache confusion.
- Entry timestamps use `Date.now()` at save time, so cards on past dates show the time you saved, not the selected date.
