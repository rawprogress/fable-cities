#!/usr/bin/env node
/**
 * TEST-2: the project's E2E/integration tier. Boots the game in a real Chrome instance (via
 * tools/check.mjs's runCheck()) against every cityStyle/cityEra combination that actually ships
 * today, on a throwaway Vite dev server bound to a dynamically-picked free port — deliberately
 * NOT the shared dev port 5180 (AGENTS.md), so this never collides with a `npm run dev` someone
 * (or another concurrent session, per this repo's usual worktree-per-session pattern) already has
 * running. Exit code 1 if ANY combination fails (console error, pageerror, failed module, or a
 * navigation timeout) — same failure contract as tools/check.mjs itself.
 *
 *   node tools/test-e2e.mjs [--frames 120]
 *
 * TARGETS below is the list of style/era combinations to check — extend it the moment a new one
 * ships (see BACKLOG.md FUNC-2's remaining (style, era) pairs) so a style-specific regression
 * doesn't silently go unchecked. Deliberately does NOT run tools/playtest.mjs or tools/uishot.mjs
 * — both are much larger, slower scripts (playtest.mjs runs extended simulated gameplay) that
 * would blow past this item's scope of "a fast-ish smoke gate per style"; see BACKLOG.md TEST-2's
 * shipped note for that decision.
 */
import { createServer } from 'vite';
import net from 'node:net';
import { runCheck } from './check.mjs';

/** Every (cityStyle, cityEra) combination with a real, shipped recipe — see ARCHITECTURE.md
 *  §5/§5b and this repo's AGENTS.md sticky decision on the GENERATORS dispatch pattern. */
const TARGETS = [
  { label: 'american (default)', query: '' },
  { label: 'german', query: '?style=german' },
  { label: 'chinese', query: '?style=chinese' },
  { label: 'chinese-historic', query: '?style=chinese&era=historic' },
  { label: 'german-historic', query: '?style=german&era=historic' },
  { label: 'american-historic', query: '?style=american&era=historic' },
];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

const args = Object.fromEntries(process.argv.slice(2).map((a, i, arr) => a.startsWith('--') ? [a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true] : null).filter(Boolean));
const frames = +args.frames || 120;

const port = await getFreePort();
// strictPort:false overrides vite.config.js's strictPort:true (which exists for the shared `npm
// run dev` port 5180) — this server must never fight another session for a fixed port.
const server = await createServer({ server: { host: '127.0.0.1', port, strictPort: false } });
await server.listen();
const actualPort = server.config.server.port;

const results = [];
try {
  for (const t of TARGETS) {
    const url = `http://127.0.0.1:${actualPort}/${t.query}`;
    process.stderr.write(`[test:e2e] ${t.label} — ${url}\n`);
    const result = await runCheck(url, frames);
    results.push({ label: t.label, ...result });
    process.stderr.write(`[test:e2e]   ${result.code === 0 ? 'OK' : 'FAILED'}\n`);
  }
} finally {
  await server.close();
}

console.log(JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.code !== 0);
if (failed.length) {
  console.error(`[test:e2e] FAILED: ${failed.map((r) => r.label).join(', ')}`);
}
process.exit(failed.length ? 1 : 0);
