# StudyFlow Pixel World — V2 integrated review

## Source of truth
Ported to the owner-supplied GitHub ZIP `studyflow-main(1).zip`, whose ZIP
comment identifies `5c809e1aa080f385478df8a8b8728e9befeec71b` (2026-10-30).
This ZIP has no `.git` directory. Live main could not be verified (DNS failure).
The older `d4316a2` prototype was used only for the isolated world feature;
App and AppShell were changed against the supplied archive, not overwritten.

## Behavior
- Original procedural 2D pixel-art island, cottage, cat, garden, grove, lantern,
  dock, incremental decoration, five milestones, two daily quests.
- Click-to-move with shortest-path traversal around occupied tiles; keyboard and
  touch direction buttons; walking and short interaction animations, static idle.
- Three outfit colors and position are stored by active user ID on this device.
- Lazy route `/world`; desktop Library & more, quick actions and mobile top bar
  shortcuts; existing five-tab mobile navigation and timer route preserved.
- Persian/English labels, read-only settings query, history-loading state,
  reduced-motion support, responsive grid and semantic landmark controls.

## Data and progression
1 XP per complete recorded study minute; 120 XP per level. Unlock thresholds:
30 min garden, 120 min grove, 240 min lantern, 480 min dock; additional cottage
upgrades at levels 3 and 9. Valid completed records for active user only;
exclude deletions, future/reversed timestamps, invalid durations; deduplicate
by ID and revision. No session writes, monetary reward changes, new schema,
cloud writes, new dependencies or SQL. Daily quests use existing day utilities.
Rest days do not reduce XP. Deliberate deletion/correction of canonical study
records can reduce derived XP and unlocks. No permanent entitlement ledger or
cross-device cosmetic sync; cloud history may not be fully downloaded yet.

## Verification
- TypeScript and ESLint passed using available dependencies from historical
  archive (not a fresh locked install).
- 17 world logic/map tests passed in Node assert compatibility harness, not
  actual Vitest. See QA logs and test files.
- Chromium fixture rendered actual App, AppShell, WorldPage and stylesheet set
  with MemoryRouter, substituted data/storage/auth/sync/other pages. 11 widths
  320–1366 CSS px, XP thresholds, two simulated user profiles, language, keyboard
  movement, landmark actions, focus navigation and mobile shortcut passed.
- `npm ci --offline` could not finish: missing cached dependency. Vitest and
  Vite production build blocked at startup by absent Linux native Rollup.
- Full PWA, actual IndexedDB/Supabase sign-in, sync, other pages and physical
  iPhone/Safari still need testing. Fixture is not the full app.
- Not deployed, not pushed, no production data touched.

## Release
Use a new branch from verified main. The supplied patch targets only the exact
archive commit; if live main is different, inspect and port rather than force
apply. Re-run all npm checks, inspect diff, test locally with synthetic records,
and obtain owner approval before push or deployment. Rollback by abandoning
review branch or reverting its specific future commit; no schema rollback needed.
