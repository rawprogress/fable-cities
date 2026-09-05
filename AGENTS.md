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
| Unit tests | None yet — backlogged as `TEST-1` |
| CI | None yet — backlogged as `INFRA-5` |

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server, `127.0.0.1:5180` |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build, port `5174` |
| `npm run shot` | `tools/shot.mjs` — Puppeteer screenshot capture |
| `npm run check` | `tools/check.mjs` — smoke test: boots the game, exits 1 on module failure or console errors |
| `npm run lint` | `eslint src tools` — flat config in `eslint.config.js`; rules inlined from the workspace's shared `eslint.config.base.mjs` (see that file's comment for why) |

`npm run test:unit` / `npm run test:e2e` don't exist yet — see `TEST-1`,
`TEST-2` in `BACKLOG.md`. Add them to this table the moment they ship; don't
let this file drift behind the tooling.

## Pre-flight (mandatory before shipping = commit + push)

Today's real gate, until the backlog items above land:

1. `npm run lint` — must run without a config error (warnings are fine and
   expected; not yet wired as a hard gate — see `BACKLOG.md`).
2. `npm run build` — must succeed.
3. `npm run check` (against a running `npm run dev`, or the URL/frame flags
   it already accepts) — must exit 0, no console errors.
4. Update `BACKLOG.md` and `PROJECT_TRACKER.md` for anything the change
   affects.
5. The user's "Execute X" is sign-off — don't ask again unless the result
   diverges materially from what was asked (per `AGENT_PROTOCOL.md`).

Once `TEST-1` (unit tests) ships, add `npm run test:unit` as a step here too.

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

## Key docs

| Doc | Covers |
| --- | --- |
| `ARCHITECTURE.md` | Module contract, event list, `world.cityStyle` mechanism — read before touching any module |
| `BACKLOG.md` | Open/done work, canonical type-grouped format (see workspace `AGENTS.md` §Canonical backlog format) |
| `PROJECT_TRACKER.md` | Session handoff log — read this first each session |
| `PROMPT.md` | Original project brief this codebase was built from |
