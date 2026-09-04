# Fable Cities — Project Tracker

Session handoff log. Read this first each session, before `BACKLOG.md`. See
`AGENTS.md` for standing rules (pre-flight checklist, sticky decisions,
stack).

## What this app is

A browser-based city builder in Three.js + Vite, plain ES modules (no
TypeScript) — a fork of `rawprogress/fable-cities` (MIT). The player either
grows an empty seeded map or watches a scripted demo city. Currently
mid-rollout on a `cityStyle` mechanism (`american` default, `german` in
progress, `chinese` backlogged as `FUNC-1`) that lets building recipes vary
by architectural style — see `ARCHITECTURE.md` §5.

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

12 open items, all `P2`/`P3`, nothing in progress. Full detail and IDs in
`BACKLOG.md`.

- 🎯 Functionality: `FUNC-1` (Chinese style), `FUNC-2` (historic-era toggle —
  flagged as needing its own scoping pass before implementation)
- 🎨 UI/UX: `UX-1` (German landmarks), `UX-2` (German vehicle mix)
- 🧪 Testing: `TEST-1` (unit tests), `TEST-2` (formalize e2e smoke test)
- ⚙️ Infrastructure: `INFRA-1` (rename/fork) plus `INFRA-4`–`INFRA-8` — the
  parity-with-Compass PM/quality initiative. `INFRA-2`/`INFRA-3` (this file
  and `AGENTS.md`) shipped as of the entry below.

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
