# Repository guide for agents

## Commits
- Write every commit message in **English**, following **Conventional Commits**:
  `type(scope): subject` — types: `feat`, `fix`, `chore`, `docs`, `style`, `refactor`,
  `perf`, `test`, `build`, `ci`, `revert`. Subject in imperative mood, lower case,
  no trailing period, ≤ 72 chars.
- Author identity must be **juju35** (`juju35 <julienstephan29@gmail.com>`), never an assistant identity.
- Messages are checked by **commitlint** (Conventional Commits) via the pre-commit
  `commit-msg` hook; run `pre-commit install` once so the hook is active locally.
- **External contributions**: add the contributor as a commit **co-author** (their GitHub
  noreply address) **only** when they supplied a patch/PR or a translation — never for a
  mere idea or feature issue.
- Keep history clean and linear: small, focused commits, one logical change each.
- `main` is protected by a ruleset: **squash-merge only**, the commit message is the PR
  **title + description** (not the commit list, so the screenshots bot's commits never
  reach `main`); tags follow a `v*` ruleset.

## Before opening a PR — run the checks locally
CI mirrors these; running them first avoids round-trips:
```sh
pre-commit run -a
vulture custom_components .vulture_whitelist.py --min-confidence 60
npx --yes jscpd@5.4.2 .
pytest
npm run check
node --test test/*.test.mjs
```

## Releasing — how it works here
**No merge publishes a release**, a `feat` or a `fix` included: a release is started by hand only, with the Release
workflow (`gh workflow run release.yml`), when the maintainer asks for it. It publishes the version of `main` if it
has no tag yet. The notes
gather the CHANGELOG sections of every version since the previous tag.
`release-notes.sh` opens them with a call for support (Buy Me a Coffee, a star): never write these in the CHANGELOG.
**Never create a tag by hand.**

The `Version consistency` check (validate.yml) requires the **same version in every place**,
or the release fails.

The version constant of the **panel JS** (`RENTAL_VERSION`) is checked there too, and again by the Release job.

## Bumping the version
This is a **panel INTEGRATION** repo. A bump is complete only when **every** file below
carries the new version, updated together in one commit:
1. `CHANGELOG.md` → add a "## X.Y.Z - YYYY-MM-DD" section at the top (`### Features` | `Fixes` | `Performance` | `Maintenance`).
2. `custom_components/rental_panel/manifest.json` → `"version": "X.Y.Z"`.
3. `custom_components/rental_panel/const.py` → `VERSION = "X.Y.Z"`.
4. `src/rental-panel/core.js` → `RENTAL_VERSION = "X.Y.Z"`.
5. `package.json` → `"version": "X.Y.Z"`.
6. `package-lock.json` → run `npm install` so its version matches (CI checks it).
- Bump rule: `fix` → patch, `feat` → minor, breaking change → major.
- **Bump only when what users install changes** (shipped code, translations, assets of the
  release). CI, workflows, tests, screenshots, README, lint config, CLAUDE.md: no bump, no
  CHANGELOG entry, no version in the title (e.g. `ci: …`, `docs: …`, `test: …`, `chore: …`).
- A change that waits for the next version goes under `## Unreleased` at the top of the changelog, without a
  bump; the next bump turns that heading into its own `## X.Y.Z - YYYY-MM-DD` section.
- A bumping PR/commit title carries the version in parentheses, e.g. `feat: new option (X.Y.Z)`.

## README layout
- Header order: H1, then the badge row, then the repo's **own logo** centered under the badges —
  `<p align="center"><img src=".../custom_components/rental_panel/brand/icon.png" width="120"></p>`.
- Keep the call for support under the logo (the Buy Me a Coffee button and a star, short): the Marketplace hides the badge row.
- **Brand logos**: none yet; the supported integrations are listed in their section.
- Keep image `width`/`height` bounded so it doesn't render oversized (HACS/Marketplace).
- The README is consumed by the **homeassistant-projects** showcase site at build — keep its
  structure intact. Keep the **Marketplace** install section (badge/button, "Settings →
  Marketplace → Add from link", `/local/community/` resources) and the **Buy Me a Coffee**
  link; the public description must not mention the author's city.

## Supported integrations
This builds on other Home Assistant integrations, so keep the `## Supported integrations` section (title verbatim) listing the HA integrations it works on top of, with a link to each.

## Security and privacy
- A code written in a lock is always known (`codes[…]["where"]`, saved **before** the call), so that it can be taken back; removing a property or the integration takes its codes back first.
- No name, code, message or entity id in the sensors, the log, the errors or the diagnostics; the codes, the people and the entries only go to administrators. Tests check them.
- What acts on the house by itself stays **off by default**, each behind its own setting.
- The panel never touches a slot of the lock outside those of the settings.

## Source layout
- The panel is ES modules in `src/rental-panel/` (entry `index.js`), assembled by `scripts/build-frontend.mjs` (`npm run build`) into `custom_components/rental_panel/frontend/rental-panel.js`: modules concatenated in the order of the entry file. The assembled file is **not committed**; `npm test`, `npm run screenshots`, CI and the release build it.
- Modules share one scope, so top-level names stay unique; a new module must be listed in `index.js`.
- `src/rental-badge/` is the sidebar's badge, loaded on every page: keep it small.
- `frontend/scenes/*.svg` are the drawings of the headers, committed, asked one by one when a tab is opened: `defs`, `back` (dimmed the most by night), `front`, `ground`, `over`, and `…Night` where the night differs. No word in them; `{{hour}}` and the like are filled in by `scene.js`, which also draws what moves.
- A tab returns its blocks through `b(id, html)`: only the blocks that changed are drawn again; a form being filled never is.
- Tests evaluate the bundle (`test/load.mjs`); the mock data is in `scripts/mock-states.mjs` (neutral names only).
- The architecture of the integration is in `custom_components/rental_panel/AGENT.md`.
- The release adds a `.gz` next to each JavaScript file: Home Assistant serves it in the file's place. Replacing a file of an
  installed release by hand means removing its `.gz` too.
- The release minifies the frontend with `scripts/minify.mjs` (esbuild) before the zip; sources, tests and screenshots keep the readable files.

## Translations
- English is the source. Keep every language in sync when a user-facing string changes.
- Languages to keep in sync: en, fr, de, es, it, nl, pt, pl, sr, sr-Latn, ro, da, sv, bg, ru, uk, hu, sk, cs, sl, lv, el (no Irish or Maltese).
- Integration strings: `custom_components/rental_panel/translations/*.json` (all languages).
- Panel strings: English in `RN_EN` (and the same in `frontend/i18n/en.json`, read by the notifications) (`src/rental-panel/core.js`), the others in `custom_components/rental_panel/frontend/i18n/<lang>.json`, loaded on demand; same keys and placeholders (`tests/test_translations.py`).

## Screenshots — do not edit or commit them by hand
The Screenshots workflow regenerates them on the PR branch and commits them as the
`juju35-screenshots[bot]` GitHub App, so the PR checks re-run on that commit by themselves.
Comparison is exact: any decoded pixel that differs, even by one level, is a change. They are English, with light/dark twins, neutral/mock data, and never
real family names. **One GIF per distinct animation/state/variant** (not one per repo).
No capture that serves no purpose: every file in `screenshots/` is shown in the README, and the README shows only captures the scripts render — `scripts/check_screenshots.py` (pre-commit hook `screenshots-used`, run in CI) fails otherwise. A capture no longer shown is removed from the screenshot list and deleted; a new one is added to the README with its twin. Tests on `screenshots/` flag only orphan files, never a capture just listed and not rendered yet (the workflow commits it after the first push).

## Panel — UX & rendering
- Check rendering under **WebKit/Safari** (a `subgrid`-at-`:hover` bug has bitten before).
- Visual rework: **propose design options to choose from** before implementing.
- ha-* charter: night picture with the dark theme, no filled buttons, status pill, every value HTML-escaped (`rnEsc`), clean empty states when a source is missing.

## Conventions
- Prefer YAML over UI configuration; keep configurations minimal; test iteratively.
- Keep `ha-*` repos **independent**: no shared/factored code across repos — duplication is fine.
- English-only README and screenshots; mock/neutral data in any published screenshot.
- Call it the **Marketplace** (Home Assistant 2026.11), not HACS, in docs, issue comments
  and user replies.
- Reply to GitHub issues in the **language of the issue / reporter**, not French by default.
