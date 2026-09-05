# Fable Cities — Project Tracker

Session handoff log. Read this first each session, before `BACKLOG.md`. See
`AGENTS.md` for standing rules (pre-flight checklist, sticky decisions,
stack).

## What this app is

A browser-based city builder in Three.js + Vite, plain ES modules (no
TypeScript) — a fork of `rawprogress/fable-cities` (MIT). The player either
grows an empty seeded map or watches a scripted demo city. Has a
`cityStyle` mechanism (`american` default) that lets building recipes vary
by architectural style — see `ARCHITECTURE.md` §5. `german` is complete
across all six zone types (`res-low`, `res-high`, `com-low`, `com-high`,
`office`, `ind`). `chinese` (`FUNC-1`) covers `res-low`/`res-high`/`com-low`/
`com-high` (point-tower massing, pale tile + glass curtain, AC units,
recessed balconies), a pagoda/paifang/temple landmark pass, and a
scooter-heavy traffic mix confirmed live (~47% of a Chinese demo city's
vehicles vs ~10% American) — `office`/`ind` still fall back to American, and
the demo city's *parked* (static) vehicles aren't wired to the new
`cityStyle` param on `addParkedCar` yet, only moving traffic is.

## Stack

Vite 8 + Three.js r185 + vanilla JS, Node >=20.19. A Puppeteer-driven smoke
test (`tools/check.mjs`) is the only automated check today — no linter, no
unit tests, no CI yet (backlogged: `INFRA-4`, `TEST-1`, `TEST-2`, `INFRA-5`).

## Test counts

None yet. `TEST-1` (unit tests, Vitest) and `TEST-2` (formalize
`tools/check.mjs` as `test:e2e`) are backlogged, not started.

## Pre-ship checklist

See `AGENTS.md` §Pre-flight — today's real gate is `npm run build` +
`npm run check`, both green, plus a `BACKLOG.md`/tracker update.

## Open backlog (summary)

24 open items, nothing in progress. Full detail and IDs in `BACKLOG.md` —
this summary was last refreshed 2026-09-04 after the QA-review pass added
`FUNC-3`/`FUNC-4`, `UX-3`, and new 🐞 Bugs / 🔒 Security sections; re-check
the actual counts there before trusting this paragraph if it's been a
while.

- 🎯 Functionality: `FUNC-1` (Chinese style), `FUNC-2` (historic-era toggle —
  flagged as needing its own scoping pass), `FUNC-3` (no save/load),
  `FUNC-4` (no bankruptcy consequence)
- 🎨 UI/UX: `UX-1` (German landmarks), `UX-2` (German vehicle mix), `UX-3`
  (modal focus trap)
- 🧪 Testing: `TEST-1` (unit tests), `TEST-2` (formalize e2e smoke test)
- ⚙️ Infrastructure: `INFRA-1` (rename/fork) plus `INFRA-4`–`INFRA-8` — the
  parity-with-Compass PM/quality initiative. `INFRA-2`/`INFRA-3` (this file
  and `AGENTS.md`) already shipped.
- 🐞 Bugs / 🔒 Security: several items from the same QA-review pass — see
  `BACKLOG.md` directly, not summarized here yet.

## Known pitfalls

- **`EnterWorktree`'s default base ref is stale here.** `origin` is the
  upstream `rawprogress/fable-cities`; local `main` runs well ahead and
  nothing is pushed (`INFRA-1`). A worktree created with the tool's default
  settings silently branches from the stale `origin/main` snapshot, missing
  every local commit. Branch explicitly from local `main`
  (`git worktree add <path> -b <branch> main`, then `EnterWorktree` with
  `path`) instead of trusting the default until `INFRA-1` resolves the
  remote situation.

## Recent context

### 2026-09-05 (Chinese cityStyle — buildings, landmarks, vehicle mix — FUNC-1)
Shipped the bulk of `FUNC-1` in a worktree (`worktree-func1-chinese`, this
session ran as `agent-ae3999c7f33be3a10`), merging in local `main` first
(the auto-created worktree branch had been forked before the BUG-1/BUG-2/
BUG-3/BUG-4/BUG-5/BUG-6/SEC-1 merges landed).

- **Buildings** (`src/modules/buildings/generators.js`): added `'chinese'`
  to `GENERATORS` for `res-low`, `res-high`, `com-low`, `com-high` — point-
  tower massing (tall narrow footprint), pale ceramic-tile cladding + AC
  condensers + recessed loggia balconies on the lower portion, a clean
  glass-curtain shaft above (glass share scales with level, ~30-70% of
  the height depending on zone type/level). `office`/`ind` intentionally
  left falling back to American, per the sticky decision — though note
  German's `office`/`ind` recipes have since shipped, which makes that
  sticky decision's exact wording in `AGENTS.md` stale for German (not
  fixed here — out of scope, flagged in `BACKLOG.md`).
- **Menu** (`src/modules/menu/index.js`): added `'chinese'` to `STYLES`;
  fixed `currentStyle` to check the `STYLES` array instead of a hardcoded
  `=== 'german'` string.
- **Config bug fix** (`src/core/Config.js`): `?style=` was hardcoded to
  only ever let `'german'` through (`=== 'german' ? 'german' :
  'american'`), silently discarding every other value including
  `?style=chinese`. The sticky decision's "`world.cityStyle` accepts any
  string" was already false before this session — fixed to `p.get('style')
  || 'american'`, matching what `AGENTS.md`/`ARCHITECTURE.md` already
  claimed was true.
- **Landmarks** (`src/demo/Landmarks.js`): first `cityStyle`-aware pass in
  this file. `'cathedral'` pad → pagoda + a paifang gate offset 26 m in
  front of it (they were originally placed concentric with the pagoda and
  visually fused — caught by screenshot review, fixed with an offset).
  `'townhall'` pad → a small temple courtyard (red hall, colonnade,
  perimeter wall, incense burner). Other landmark kinds keep their generic
  forms regardless of style. Hit a material-modulation bug: `'brick'`/
  `'concrete'` are "albedo-carrying" materials in `gfx.js` (vertex colour
  MODULATES a fixed base colour), not "colour-carrying" like `'paint'`
  (white base, vertex colour IS the albedo) — using `'brick'` for the
  pagoda's lacquer-red body tiers rendered them almost black. Fixed by
  switching those tiers to `'paint'`.
- **Vehicle mix** — the part that needed the most cross-file judgment.
  `src/modules/traffic/VehicleModels.js` gained the fleet's first
  two-wheeler (`scooter`, `kind:'bike'`, plain-box body rather than the
  loft pipeline the car/van/truck/bus shells use) and a
  `STYLE_VEHICLE_WEIGHTS` cityStyle-keyed override table. That table would
  have been **dead code** without also touching
  `src/modules/traffic/TrafficSim.js` (`typeTable()` memoized per-style
  instead of once globally, `_pickType()` passes `this.world.cityStyle`)
  and `src/modules/traffic/Renderer.js` (`lampOffsets()` needed a `'bike'`
  branch — the glare code unconditionally indexes `lamps.head[0..1]`/
  `tail[0..1]`, so an unhandled kind would have thrown). Both are in the
  same `traffic` module as the named `VehicleModels.js` file, not a
  separate one, so touched them rather than shipping an inert table.
  Verified live via `world.traffic.list` histogram: `?style=chinese` → 424/
  900 (47%) scooters; `?style=american` → 94/900 (10%). `src/demo/cars.js`
  (static parked vehicles) got the same style-keyed mechanism
  (`addParkedCar(..., style)`), but its callers (`DistrictGround.js`,
  `Infrastructure.js`) are **not** updated to pass `world.cityStyle`
  through — out of this item's named-file scope, left as a ~15 min
  follow-up in `BACKLOG.md`.

**Verification:** `npm run build` clean; `tools/check.mjs` against
`?style=chinese`, `?style=german` and the American default all exit 0 with
zero console errors and every module `ok`. `tools/shot.mjs` screenshots
(`shots/chinese-style/`, gitignored) confirm point towers, the pagoda +
paifang gate, the temple courtyard, and AC units/recessed balconies
up close — one screenshot round caught the paifang/pagoda overlap and the
brick-material bug above before they shipped.

**Left for next session / FUNC-2:** the two `addParkedCar` call sites
above; Chinese `office`/`ind` recipes if that scope is revisited; and per
the original dispatching brief, `FUNC-2` (Chinese colonial-era variant)
should know the modern `'chinese'` key is a **flat string key** in
`GENERATORS`/`VEHICLE_SPECS`/`STYLE_VEHICLE_WEIGHTS` (not nested under a
shared "chinese" namespace with era as a second level) — so a colonial
variant will need either a new flat key (e.g. `'chinese-colonial'`) or the
nested-key redesign `FUNC-2`'s own backlog text already flags as an open
question.

### 2026-09-04 (German cityStyle complete — com-high, office, ind)
Shipped the last three of six zone-type recipes for `cityStyle='german'`,
one worktree/commit/merge per zone type as usual: `mixedGerman()` (com-high
— Traufhöhe-disciplined tiered tower, render-first with glass as a rare
top-tier accent, restrained crown set excluding the American recipe's
mast/beacon spire and glazed lightbox), `officeGerman()` (office — same
render-first/restrained-crown treatment, low-rise branch never rolls
glass), `industrialGerman()` (ind — dark clinker-brick walls via a new
`GERMAN_BRICK_TINTS` array, plus a saw-tooth/Sheddach roof for the
traditional era instead of one plain gable; kept loading docks, chimney,
tanks, fencing unchanged as universal warehouse features, not
stylistically American). **All six zone types now have a dedicated
`german` recipe — no zone type falls back to American under
`cityStyle='german'` any more.**

Verification pattern that emerged, worth reusing: the grown demo city
often has no low-level example of a given zone type left after 9 weeks of
simulated growth (office and ind had both leveled past 3 in this seed), so
confirming a level-gated code branch means spawning one directly —
`world.roads.api.build()` + `world.zones.api.paintRect()` +
`world.zones.api.lotsFor(type)` + `world.buildings.api.spawn(lot,
{level})` + `world.buildings.api.fastForward(n)` — on a fresh (`?demo=0`)
map, via the **interactive Browser pane with `javascript_tool`**, not
`shot.mjs --eval`. The latter's eval can run before world modules finish
initialising and silently no-ops; the interactive pane (after a few
seconds' wait for the world to build) gives real return values back,
which is what caught that a "stuck camera" was actually a spawn returning
zero lots, twice. Also: a lot spawned this way sits on un-cleared terrain
vegetation and can fill the whole frame with grass — call
`world.terrain.api.clearVegetationRect(...)` around the target before
screenshotting.

Adopted `npm run build` as an explicit pre-flight step (this repo's
`AGENTS.md`, written by a companion session mid-work — see below) in
addition to the `check.mjs` smoke test already in use.

**Concurrent session note:** a companion session was live-editing this
same shared (non-worktree) checkout for part of this work — visible as
uncommitted `BACKLOG.md` changes that weren't authored here. Left
untouched per protocol each time; it turned out to be the QA-review pass
and the `AGENTS.md`/`PROJECT_TRACKER.md` standup referenced above, both
committed cleanly on its own. No collision occurred, but if `BACKLOG.md`
or this file look unexpectedly different at the start of a session,
check `git log` before assuming it's stale — it may be a sibling session's
still-uncommitted work.

### 2026-09-04 (AGENTS.md + PROJECT_TRACKER.md shipped — INFRA-2, INFRA-3)
Erik asked for PM/quality rigor matching `compass`. Surveyed compass's
AGENTS.md, CI, git hooks, ADR, and release setup, then scaled it down for
this repo's actual shape (vanilla JS, no TypeScript, no Electron, no
existing test framework) rather than porting pieces that don't apply
(multi-platform builds, code signing, CodeQL). Backlogged the gap as
`TEST-1`, `TEST-2`, and `INFRA-2`–`INFRA-8`, then shipped the two
foundational, no-dependency items in the same session: `AGENTS.md` (stack,
commands, pre-flight, sticky decisions) and this tracker. Hit and recorded
the `EnterWorktree` stale-base-ref pitfall above while doing it — the first
worktree attempt silently branched from `origin/main` and was missing 14
local commits, including the very `ARCHITECTURE.md` content this work
needed to read.
Next up: `INFRA-4` (ESLint) and `TEST-1` (Vitest) are the natural next
pair — `INFRA-6` (pre-push hook) and `INFRA-5` (CI) both depend on lint/unit
tests existing first.

### Earlier (reconstructed from git log — no tracker existed before today)
2026-09-03/04: the American-vs-German `cityStyle` mechanism shipped
(`res-low`, `res-high`, `com-low`, `com-high` German recipes added to
`GENERATORS`), plus backlog items opened for a third style (`FUNC-1`,
Chinese — folded in landmarks and vehicle mix) and a historic-era toggle
crossed with style (`FUNC-2`, flagged as its own scoping effort).
