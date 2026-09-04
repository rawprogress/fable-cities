# Fable Cities — Backlog

**Status legend:** `[ ]` open · `[~]` in progress · `[x]` done · `[!]` deferred/rejected
**Item format:** see workspace `AGENTS.md` §Canonical backlog format
**Effort scale:** `S` ≤ 2 hr · `M` ~½–1 day (2–8 hr) · `L` > 1 day · `unknown` unscoped · `N/A` blocking decisions / user-only actions
**Priority scale:** `P0` critical · `P1` high · `P2` medium · `P3` low

IDs are stable — never renumber or reuse.

## 🎯 Functionality

- [ ] **FUNC-1** — **Third architectural style: Chinese.**
  _Plain English: Erik's original ask was a choice between American, German, AND Chinese city styles — we deliberately built only two (American, German) first to prove the `cityStyle` mechanism cheaply, with Chinese always meant as the next one, not a rejected idea. This one item folds in the building recipes, historic landmarks, AND a China-appropriate vehicle mix together — mirroring what `UX-1`/`UX-2` cover for German, rather than splitting those into separate items here._
  **Buildings:** Chinese high-density residential reads as point-tower massing (tall, narrow footprint towers rather than the American/German recipes' low-rise blocks) with recessed balconies and AC-unit-studded facades, pale tile cladding on lower levels and glass-curtain families on taller ones. Same shape as the German rollout: add `'chinese'` as a third key in `GENERATORS` (`src/modules/buildings/generators.js`), a third option in the start-screen `STYLES` array (`src/modules/menu/index.js`), start with `res-low`/`res-high` (the zone types already covered for German) before the remaining zone types. `world.cityStyle` (`Config.cityStyle`, `?style=`) already accepts any string and falls back to the American recipe table for anything it doesn't recognize, so a third value needs no new World/Config plumbing — see `ARCHITECTURE.md`'s `world.cityStyle` section.
  **Historic/landmark buildings:** same rationale as `UX-1` — a real Chinese city reads as Chinese partly through a handful of specific one-off landmarks (a pagoda, a traditional gate/paifang, a temple complex), not only through repeated procedural tower variety. Same mechanism `UX-1` proposes for German: a `cityStyle`-aware pass in `src/demo/Landmarks.js` (or an equivalent for a player-built `new` city).
  **Vehicle mix:** same rationale as `UX-2` — traffic has no `cityStyle` awareness at all yet, so a Chinese city would still be driven by the same fleet as everywhere else. Beyond swapping car models/liveries, a Chinese street mix is also visually distinguished by a much higher share of two-wheelers (scooters/e-bikes) than American/German streets carry — worth scoping explicitly rather than just reusing a car-only version of `UX-2`'s approach. Same mechanism: a `cityStyle`-keyed table in `src/modules/traffic/VehicleModels.js` (and `src/demo/cars.js` for the demo city).
  District-level style mixing (one city with e.g. a German quarter and a Chinese quarter) was floated as a related but separate, later idea in the same discussion — not in scope for this item. **Effort:** unknown (comparable to the German res-low + res-high work already shipped, plus the scope `UX-1`/`UX-2` cover separately for German). **Priority:** P3. **Source:** Erik, 2026-09-03/04 (original architecture-style scoping conversation).

## ⚙️ Infrastructure

- [ ] **INFRA-1** — **Rename exercise: app, repo, and all surfaces.**
  _Plain English: this is currently a local clone of someone else's "Fable Cities" project (MIT-licensed, rawprogress/fable-cities on GitHub). If Erik wants to publish or distinguish his own fork — which now carries a real diverging feature (the American-vs-German architecture style) — the app name, GitHub repo, `package.json`, `<title>`/README, and any future deploy target should get a deliberate new identity rather than silently diverging under the original project's name._
  Follow the workspace's naming convention (workspace `AGENTS.md` §Naming convention): pick a kebab-case slug, then rename local dir + GitHub repo (a fork under the new name/account, not pushes to `rawprogress/fable-cities`) + `package.json` `name` + `index.html <title>` + README H1, all in one sitting per that section's "at project init / on rename" guidance. The MIT license notice and rawprogress copyright line in `LICENSE` must stay intact regardless of the rename — renaming the project doesn't remove that obligation (see LICENSE and THIRD-PARTY-NOTICES.md). **Effort:** M (~2-4 hr). **Priority:** P3. **Source:** Erik, 2026-09-04.

## 🎨 UI/UX

- [ ] **UX-1** — **Historic/landmark buildings for the German city style.**
  _Plain English: a real German city reads as German partly through a handful of specific historic buildings (a Rathaus, a church, a Marktplatz), not only through repeated procedural variety — right now every German-style building is anonymous background stock._
  `src/demo/Landmarks.js` already places one-off hero buildings for the demo city; a `cityStyle`-aware pass there (or an equivalent for a player-built `new` city) is the natural next step once the per-zone `GENERATORS.german` recipes cover more zone types. See `ARCHITECTURE.md`'s `world.cityStyle` section for the fuller note. **Effort:** unknown. **Priority:** P3. **Source:** Erik, 2026-09-04.

- [ ] **UX-2** — **German-appropriate vehicle mix.**
  _Plain English: traffic doesn't know about `cityStyle` yet, so a German city is still driven by the same American-leaning fleet of cars as everywhere else._
  Likely a `cityStyle`-keyed model/weight table in `src/modules/traffic/VehicleModels.js` (and `src/demo/cars.js` for the demo city), mirroring the `GENERATORS` dispatch pattern in the buildings module rather than a traffic-module rewrite. See `ARCHITECTURE.md`'s `world.cityStyle` section for the fuller note. **Effort:** unknown. **Priority:** P3. **Source:** Erik, 2026-09-04.
