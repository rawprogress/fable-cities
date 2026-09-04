# Fable Cities — Backlog

**Status legend:** `[ ]` open · `[~]` in progress · `[x]` done · `[!]` deferred/rejected
**Item format:** see workspace `AGENTS.md` §Canonical backlog format
**Effort scale:** `S` ≤ 2 hr · `M` ~½–1 day (2–8 hr) · `L` > 1 day · `unknown` unscoped · `N/A` blocking decisions / user-only actions
**Priority scale:** `P0` critical · `P1` high · `P2` medium · `P3` low

IDs are stable — never renumber or reuse.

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
