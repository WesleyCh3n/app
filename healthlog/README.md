# HealthLog

A mobile-first PWA for tracking where it hurts, day by day, with photos.
Live at https://wesleych3n.github.io/apps/healthlog/

- **Home page**: month calendar, today selected by default, dots on days that have entries.
- **Entries**: body part, left/right side, pain level 0–10, notes, camera photos.
- **Private by design**: everything is stored on the phone (IndexedDB), works offline, and never leaves the device. Use the **Backup** button regularly — it downloads a JSON file (entries + photos) that **Restore** can load on any device.

## Develop

```bash
npm install
npm run dev -- --host   # open the Network URL on your iPhone (same Wi-Fi)
npm run build           # production build in dist/
```

On the iPhone, open the URL in Safari → Share → **Add to Home Screen** to install it as an app.

## Deploy

Pushing to `main` triggers the repo's GitHub Actions workflow, which builds this folder and publishes it to GitHub Pages under `/apps/healthlog/`.

## Verification

See `.claude/skills/verify/SKILL.md` at the repo root for the build/launch/drive recipe used to test the app end-to-end.
