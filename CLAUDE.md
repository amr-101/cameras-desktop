# AZ Cam (cameras-desktop)
Arabic RTL desktop system for CCTV sales/installation shops. Electron 22 (last version supporting Windows 7), ia32 installer that runs on every Windows, local JSON storage, auto-update from GitHub Releases. Owner talks Egyptian Arabic; UI text is Egyptian Arabic.

## Layout
- `src/js/*.js`, `src/css/*.css`, `src/shell.html` are concatenated in name order into `app/index.html` by `npm run app` (never edit or commit `app/index.html`). No frameworks.
- `01-core.js` data model, payroll/visit/stock/treasury maths. `02-ui.js`, `03-forms.js` UI helpers, dropdowns with "add new", line editor, router. `10`–`14` pages. `80-desktop.js` backups, printing, updates. `90-app.js` events.
- `main.js` window/IPC/updater, `store.js` safe file storage and backups, `preload.js` bridge (`window.desktop`; when absent the page falls back to localStorage in a browser).
- Data shape changes must be handled in `normalize()` so customers' old files still open. Never rename existing fields or `KEY`.

## Release (reaches customers)
1. Bump `version` in `package.json` and `package-lock.json` (1.0.1 … 1.0.9, 1.1.0) — `npm version X --no-git-tag-version`.
2. Add a `## X` section at the top of `CHANGELOG.md`, in plain Egyptian Arabic; customers read it in the update notice.
3. Run `npm run app && node test/store.test.js && python3 test/run_all.py` and `xvfb-run -a node test/desktop.test.js`.
4. Push to `main`. The workflow tests, builds, runs a real install-and-update test on Windows, then publishes the release. Without a version bump nothing is published.
5. Watch it with `gh run list` / `gh run view`, and confirm with `gh api repos/amr-101/cameras-desktop/releases/latest --jq .tag_name` (`gh release` uses GraphQL, which Claude sessions block).
