# Fable Cities — Agent Rules

Project-level rules for any AI agent working in this repo. Layered under the
cross-tool baseline: `~/My-Web-Applications/AGENT_PROTOCOL.md` (cross-tool
non-negotiables) and `~/My-Web-Applications/AGENTS.md` (workspace
conventions — canonical backlog format, naming convention). Per that file's
§Precedence, narrowest wins; this file overrides those only where it says so
explicitly.

`CLAUDE.md` at the repo root is a one-line `@AGENTS.md` import, per the
workspace's §Wiring — don't fork the two.

## Stack

| Layer | Tech |
| --- | --- |
| Runtime | Browser (ES modules), Node >=20.19 for tooling |
| Build | Vite 8 |
| Rendering | Three.js r185 |
| Language | Plain JavaScript — **no TypeScript** (see `ARCHITECTURE.md` header) |
| Smoke test | `tools/check.mjs` — Puppeteer-driven, loads the game in real Chrome, asserts no console errors |
| Lint | ESLint 9, flat config (`eslint.config.js`) — see `npm run lint` below |
| Unit tests | Vitest (`test:unit` below), pure-logic modules only — `TEST-1` |
| E2E / integration | `tools/check.mjs` (single URL) + `tools/test-e2e.mjs` (every shipped style/era combo) — `npm run test:e2e` below, `TEST-2` |
| CI | None yet — backlogged as `INFRA-5` |

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server, `127.0.0.1:5180` |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build, port `5174` |
| `npm run shot` | `tools/shot.mjs` — Puppeteer screenshot capture |
| `npm run check` | `tools/check.mjs` — smoke test against one URL (default `http://127.0.0.1:5180/`, override with `--url`/`--frames`): boots the game, exits 1 on module failure or console errors. Needs a dev server already running (e.g. `npm run dev`) |
| `npm run test:e2e` | `tools/test-e2e.mjs` — the full e2e gate: spins its own throwaway Vite server on a dynamically free port (never `5180`, so it can't collide with anyone's `npm run dev`), runs `tools/check.mjs`'s `runCheck()` against every shipped `(cityStyle, cityEra)` combo (`TARGETS` in that file), tears the server down, exits 1 if any combo failed. Self-contained — no dev server needed first |
| `npm run lint` | `eslint src tools tests` — flat config in `eslint.config.js`; rules inlined from the workspace's shared `eslint.config.base.mjs` (see that file's comment for why) |
| `npm run test:unit` | `vitest run` (config: `vitest.config.js`) — pure-logic modules under `tests/unit/**/*.test.js`; Node environment, no DOM/WebGL (see `TEST-1`'s scope note below) |

**`test:unit` scope, so it doesn't drift as the codebase grows:** only
modules with zero DOM/WebGL/Three.js-scene-graph dependency belong here —
`src/shared/random.js` (seeded RNG), `src/core/Config.js` (URL-param
resolution), `src/modules/buildings/generators.js`'s `generate()` dispatch
(the `GENERATORS`/`cityStyle`/`cityEra` fallback chain — pure data + math,
confirmed by reading the file: no `THREE` import anywhere in the buildings
module), and `src/modules/traffic/VehicleModels.js`'s data tables
(`VEHICLE_SPECS`, `STYLE_VEHICLE_WEIGHTS`, `axlesOf()` — NOT the mesh-building
functions in the same file, which are fine to import in Node since `three`'s
math classes need no canvas, but aren't rendering-verifiable this way). The
Three.js render loop, scene-graph wiring, and anything needing a real browser
stay `TEST-2`'s job, not this tier's.

## Pre-flight (mandatory before shipping = commit + push)

1. `npm run lint` — must run without a config error (warnings are fine and
   expected; not yet wired as a hard gate — see `BACKLOG.md`).
2. `npm run test:unit` — must be all green.
3. `npm run build` — must succeed.
4. `npm run test:e2e` — must be all green (self-contained; no need to start
   `npm run dev` first — see `test:e2e` in the Commands table above). Use
   the narrower `npm run check --url ...` directly instead when iterating on
   one specific style/scene and the full multi-target run is overkill.
5. Update `BACKLOG.md` and `PROJECT_TRACKER.md` for anything the change
   affects.
6. The user's "Execute X" is sign-off — don't ask again unless the result
   diverges materially from what was asked (per `AGENT_PROTOCOL.md`).

## Post-flight

No CI yet — `INFRA-5` is backlogged and blocked on `INFRA-1` (the
rename/fork; `origin` isn't a remote Erik pushes to). N/A until then; don't
invent a post-flight step for a pipeline that doesn't exist.

## Ways of working — branching & concurrency

This repo already uses worktree-per-session + branch-per-task, merged into
`main` locally (see `git log --graph`): each backlog item or feature lands
on its own `worktree-<slug>` branch inside `.claude/worktrees/`, via
`EnterWorktree`, then merges to `main`. Follow the existing pattern rather
than committing directly on `main`.

**`EnterWorktree`'s default base ref is stale here.** `origin` is currently
the upstream `rawprogress/fable-cities`, not a remote Erik owns (see
`INFRA-1`) — local `main` runs well ahead of `origin/main` by design, and
nothing gets pushed to `origin`. `EnterWorktree`'s default (`fresh`) branches
new worktrees from `origin/main`, which is missing every local commit. Until
`INFRA-1` resolves the remote situation (or `worktree.baseRef` is set to
`head`), branch explicitly from local `main` instead of trusting the
default: `git worktree add <path> -b <branch> main`, then `EnterWorktree`
with `path` to switch into it. Don't `git push` without asking first.

## Sticky decisions

- **`world.cityStyle` fallback is by design, not a bug.** `world.cityStyle`
  (`Config.cityStyle`, URL `?style=`) accepts any string; `GENERATORS`
  (`src/modules/buildings/generators.js`) falls back to the American recipe
  table whenever (a) the style string itself is unrecognized, or (b) the
  style is recognized (e.g. `'german'`) but the specific zone type has no
  dedicated recipe for it yet — currently `office` and `ind` always render
  American regardless of `cityStyle` (see `ARCHITECTURE.md` §5). Don't "fix"
  this into a hard error; it's the intended incremental-rollout mechanism,
  and `FUNC-1` (Chinese style) plus the remaining German zone types rely on
  it.
- **`GENERATORS` dispatch pattern.** A new per-style recipe is added as a
  new key/entry in the existing `GENERATORS` table — it needs no new
  World/Config plumbing. Keep new style work (`FUNC-1`, `UX-1`, `UX-2`)
  inside this pattern rather than inventing a parallel mechanism.
- **This is a fork of `rawprogress/fable-cities` (MIT).** The LICENSE
  copyright notice and `THIRD-PARTY-NOTICES.md` attributions must stay
  intact through any rename (`INFRA-1`) or further divergence — renaming
  the project doesn't remove the attribution obligation.
- **`citysphere` remote — a snapshot target, not a synced fork (`INFRA-1`,
  2026-09-05).** `git remote -v` shows two remotes: `origin`
  (`rawprogress/fable-cities`, the untouched upstream — never push here, see
  §Ways of working above) and `citysphere`
  (`https://github.com/ehjerpe447/CitySphere`, Erik's own new repo). The
  relationship is deliberately **not** a normal fork-and-push: `citysphere`
  was seeded with a single fresh root commit (`git checkout --orphan` +
  one commit, tag `v0.10.0`) built from local `main`'s state at that
  moment, with no fable-cities git history carried over — Erik's explicit
  ask was "without any history... as if a brand new start." A future
  refresh should repeat that pattern (a new orphan snapshot commit/tag from
  local `main`'s then-current state), not `git push citysphere main` — the
  two histories are intentionally unrelated. `package.json` `name`,
  `index.html <title>`, and the README H1 were renamed to `CitySphere` in
  that snapshot; local `main` itself was **not** renamed (it still says
  `fable-cities` everywhere) since Erik said this naming work is ongoing,
  not finished — don't assume local `main`'s identity has changed because
  `citysphere`'s has.
- **The project's real name is "Civic Weave," decided 2026-09-05 —
  `CitySphere` was a provisional snapshot, now superseded (`INFRA-1`/
  `INFRA-10`).** The `citysphere` remote/snapshot (§ above) and `INFRA-10`'s
  formal naming research (four research tracks, live cross-platform
  collision checks, a six-persona focus group, three rounds) happened
  concurrently and independently; `INFRA-10` explicitly tested "CitySphere"
  in its second round and rejected it (collides with 19+ GitHub civic-tech
  repos and a live WRI climate-data platform), then converged on five
  finalists — Civic Weave, Synoikos, Civogen, Gridwright, Critloop — and
  Erik picked **Civic Weave**. The already-pushed `CitySphere` `v0.10.0`/
  `v0.11.0` snapshots are not the final identity and need migrating to
  `civic-weave`, not treating as done — see `BACKLOG.md`'s `INFRA-1` for the
  full execution checklist (repo rename, local `main` rename, domain, both
  gated on Erik's explicit go-ahead per workspace protocol).

## Key docs

| Doc | Covers |
| --- | --- |
| `ARCHITECTURE.md` | Module contract, event list, `world.cityStyle` mechanism — read before touching any module |
| `BACKLOG.md` | Open/done work, canonical type-grouped format (see workspace `AGENTS.md` §Canonical backlog format) |
| `PROJECT_TRACKER.md` | Session handoff log — read this first each session |
| `PROMPT.md` | Original project brief this codebase was built from |
