# Fable Cities — Project Tracker

Session handoff log. Read this first each session, before `BACKLOG.md`. See
`AGENTS.md` for standing rules (pre-flight checklist, sticky decisions,
stack).

## What this app is

A browser-based city builder in Three.js + Vite, plain ES modules (no
TypeScript) — a fork of `rawprogress/fable-cities` (MIT). The player either
grows an empty seeded map or watches a scripted demo city. Has a
`cityStyle` mechanism (`american` default) that lets building recipes vary
by architectural style — see `ARCHITECTURE.md` §5. `german` is now complete
across all six zone types (`res-low`, `res-high`, `com-low`, `com-high`,
`office`, `ind`); `chinese` is backlogged as `FUNC-1`, not started.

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

16 open items (`UX-1` shipped 2026-09-05), nothing in progress. Full detail
and IDs in `BACKLOG.md` — this summary was last refreshed 2026-09-04 after
all 7 QA-review bugs plus
`SEC-1` shipped in one parallel-agent pass (see Recent context below);
re-check the actual counts there before trusting this paragraph if it's
been a while.

- 🎯 Functionality: `FUNC-1` (Chinese style), `FUNC-2` (historic-era toggle —
  flagged as needing its own scoping pass), `FUNC-3` (no save/load),
  `FUNC-4` (no bankruptcy consequence)
- 🎨 UI/UX: `UX-1` (German landmarks), `UX-2` (German vehicle mix), `UX-3`
  (modal focus trap)
- 🧪 Testing: `TEST-1` (unit tests), `TEST-2` (formalize e2e smoke test)
- ⚙️ Infrastructure: `INFRA-1` (rename/fork), `INFRA-4`–`INFRA-9` — the
  parity-with-Compass PM/quality initiative plus the stale-homepage-link
  finding. `INFRA-2`/`INFRA-3` (this file and `AGENTS.md`) already shipped.
- 🐞 Bugs: none open — `BUG-1` through `BUG-7` all shipped 2026-09-04.
- 🔒 Security: `SEC-2` (`html:` escape-hatch footgun) open; `SEC-1`
  (unclamped `?map=`) shipped 2026-09-04.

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

### 2026-09-05 (UX-1 rathaus() redone — first pass rejected on review)
Coordinator reviewed the two close-up screenshots from the first `UX-1`
pass below: `germanChurch()` approved as-is ("genuinely good... reads as a
distinct, convincing landmark"); `rathaus()` rejected — "reads as a plain
tan/brown box tower with an oversized dark conical spire stuck on one
corner... doesn't stand out from the surrounding office/residential towers
at all." Four concrete problems named: the stepped gable didn't read at
all, no visible clock, the spire looked disconnected ("witch's hat"), and
no aerial-scale distinctiveness from an ordinary tower.

Rebuilt `rathaus()` from scratch with a different composition rather than
tweaking parameters: the hall is now deliberately LOW and WIDE (`60×26`,
`hWall=11` — three storeys, not a tower) so a slender tower behind it reads
as a distinct accent instead of fusing into one mass; the crow-stepped
gable is now full-width (up to 92% of the hall's depth) and stands proud at
the very front (in front of, not beside, the tower), reaching ~11 m above
the roof ridge so it's the dominant close-up silhouette; the clock tower is
narrower (8.5 m) and set back 8 m from the gable so it never occludes it;
a parapet cornice band now separates the tower shaft from the spire instead
of the cone sitting directly on the wall; the spire itself is sized to
~1.15× the tower width instead of ~1.6×.

**Two real, separate clock bugs found and fixed** while getting the clock
to actually render (visual inspection via cropped screenshots at 2-4×
zoom caught what `check.mjs`'s console-error assertion structurally can't):
(1) the clock used `lamp_glow`, whose base material colour is near-black —
only its emissive channel lights up, at night — so a "pale" vertex tint on
it was invisible by day regardless of value; switched to `markings`
(white-based, vertex tint IS the daytime colour). (2) the clock's Y
placement was `ridgeTop + 3.5` with no `y +` prefix, while every sibling
element in the function correctly writes `y + ridgeTop + ...` — `y` is the
landmark's terrain height (~8.4 here), so the clock was rendering ~8 m too
low, fully buried inside the roof volume and invisible from any angle no
matter how the material or disc orientation was fixed. Caught by comparing
a zoomed crop against the known Y ranges of the tower's other bands, not by
any error/log — nothing threw, it just silently rendered in the wrong
place. Also added a same-position mirrored-normal disc pair per clock face
(cheap insurance against a suspected but unconfirmed sign error in the
rotateX/rotateZ pre-rotation used to orient a flat disc towards each of the
tower's four sides) rather than trusting a single derived orientation.

Verified same as the original pass: `npm run build` clean; `tools/check.mjs`
exit 0, no console errors, for both `?style=german` and the default URL —
unchanged, since none of this bears on module wiring. New screenshots:
`shots/ux1-rathaus-closeup-v2.png` (old one kept at
`shots/ux1-rathaus-closeup.png` for comparison) and
`shots/ux1-aerial-german-v2.png`. Confirmed by re-reading the crops myself
before reporting back: the stepped gable and clock are now both clearly
legible up close, and at aerial distance the long dark-roofed low hall with
a small spike reads as visibly different massing from the surrounding
towers, not just a texture change.

### 2026-09-05 (UX-1 shipped — German landmark buildings)
Added `cityStyle`-aware historic landmarks for German cities, per `UX-1`.
`src/demo/Landmarks.js` gained two new generator functions and a branch in
`buildLandmarks()`'s switch on `ctx.world.cityStyle === 'german'`:
- `rathaus()` replaces `townHall()` for the `'townhall'` landmark: a
  rendered civic hall with a crow-stepped gable facade (three stacked,
  narrowing tiers) flanking a central square clock tower under a steep
  4-sided pyramidal spire (a `cyl(..., 4, ...)` rotated 45° to sit flush on
  the square tower) — replacing the American recipe's neoclassical
  colonnade/pediment/dome.
- `germanChurch()` replaces `cathedral()` for the `'cathedral'` landmark: a
  deep clinker-brick (Backstein) nave and buttresses with a single tall,
  narrow tower and a noticeably steeper/more slender spire than
  `cathedral()`'s, twin lancet windows replacing the round rose window.
Both reuse the existing `box()`/`gable()`/`cyl()`/`at()` construction
pattern from `townHall()`/`cathedral()` — no new geometry helpers needed.
Palette (`GERMAN_RENDER_TINTS`, `GERMAN_ROOF_TINTS`, `GERMAN_BRICK_TINTS`,
`TIMBER_FRAME`) duplicated into `Landmarks.js` from the values already
established in `src/modules/buildings/generators.js`, per that task's
explicit instruction to keep the change surgical (no cross-file export
added). Only `src/demo/Landmarks.js` touched.

**Worktree base-ref bug caught and fixed before starting.** The assigned
worktree had been branched from the stale `origin/main` (a single-commit
fork point, `INFRA-1`'s known issue — see `AGENTS.md` §Ways of working),
not local `main`, and was 45 commits behind — missing all six German
`GENERATORS` recipes (`generators.js` was 1088 lines vs. local `main`'s
1751). Fast-forwarded the worktree branch onto local `main`
(`git merge main --ff-only`, safe since the worktree branch had zero
unique commits) before writing any code. Worth normalizing
`EnterWorktree`'s default base ref or `worktree.baseRef` for this repo so
future sessions don't hit this silently.

Verified: `npm run build` clean; `tools/check.mjs` exit 0 with 0 console
errors for both `?style=german` and the default (unstyled/American) URL.
Visual verification via `tools/shot.mjs` (screenshots in `.gitignore`d
`shots/`, not committed) — both new landmarks read as distinctly
German/Central-European silhouettes next to the same-family American
originals; see the shipped commit message and `BACKLOG.md`'s `UX-1` entry
for full detail. One rendering quirk worth knowing for next time: the
existing `gfx.facade('stone', seed)` civic-building texture renders
noticeably darker/warmer-brown than its raw tint value would suggest under
indirect/shadowed lighting — confirmed this is pre-existing behavior
shared by the untouched American `townHall()`, not something the German
recipe introduced, by sampling the merged mesh's vertex colors directly
and comparing an American-style shot at the same camera angle/time.

Not done, flagged as a possible follow-up rather than in scope here: a
dedicated Marktplatz/plaza landmark (no such landmark type exists in
`g.LANDMARK` today — `UX-1` covers the two the map already had).

### 2026-09-04 (BUG-1 through BUG-7 + SEC-1 shipped — 8 parallel background agents)
Executed the full QA-review bug/security punch list in one pass: 8 fixes
(`BUG-1`–`BUG-7`, `SEC-1`) run as parallel Claude Code background agents,
each in the Agent tool's own isolated `worktree` (branched from the same
merge-base commit, an ancestor of local `main`), each running its own
`npm run build` + `npm run check` (on its own port, 5181-5188) before
committing locally. Merged all 8 branches into `main` sequentially
(`git merge --no-ff`, verifying each commit's actual file scope via `git
show --stat` before merging — several agents' raw `git diff main <branch>`
looked huge because of divergence unrelated to their own commit, so scope
was checked via the single new commit, not the branch-vs-main diff),
rebuilding after each. Two merges touching the same file
(`buildings/index.js`, from `BUG-1` and `BUG-5`) auto-merged cleanly with
no conflicts. Full `npm run build` + `npm run check` passed on `main` after
all 8 merges — 0 console errors, 0 failed modules, population/building/
vehicle counts unchanged from a plain run. Worktrees removed and all 8
`worktree-agent-*` branches deleted (git `-d`, safe since fully merged)
after landing.

Fixes shipped, one line each (full detail + reasoning in `BACKLOG.md`):
- `BUG-1`: building decay/abandonment (240-hour vacancy/demand-collapse
  threshold), lot redevelopment unblocked in `growthStep()`.
- `BUG-2`: perfguard now thins traffic at the quality floor instead of
  wasting a step budget slot on a no-op.
- `BUG-3`: road/zone edits no longer despawn the whole vehicle/pedestrian
  fleet — agents re-anchor onto the rebuilt lane network by stable id.
- `BUG-4`: `ui` module's four files (`index`, `toolbar`, `settings`,
  `onboarding`) now drain a disposers array on `dispose()`, matching the
  existing `audio`/`menu` pattern.
- `BUG-5`: fallback (no-zoning) lots now reconcile on `roads:changed`,
  mirroring the real zoning module's own repair path.
- `BUG-6`: `AssetLoader` evicts failed loads from cache so a later request
  retries instead of replaying the same rejection forever.
- `BUG-7`: `VehicleSpray._prev` does bounded (oldest-first) eviction
  instead of a full clear.
- `SEC-1`: `?map=` clamped to [1024, 8192] and snapped to a 1024 m step —
  tighter floor than the backlog's suggested 256, because verification
  found `?map=256` crashes terrain's super-chunk grouping.

Also committed the previously-pending `BACKLOG.md` (`INFRA-9`: stale
`rawscollections.com` homepage/README link, found during a commercial-sale
audit) and `package-lock.json` (license/engines metadata sync) changes
that were sitting uncommitted at session start.

**Pattern worth reusing:** for a batch of independent, well-scoped fixes,
briefing each background agent with the exact backlog text (file/line
citations, suggested fix, effort estimate) let them work with very little
back-and-forth — most reported doing their own read of the surrounding
code before changing anything rather than blindly applying the suggested
line-level fix, and two (`BUG-3`, `SEC-1`) found and fixed a real adjacent
bug during their own verification (a stale/degenerate-world crash at
`map=256`; a fleet-despawn repro script) rather than just patching the
literal line cited.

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
