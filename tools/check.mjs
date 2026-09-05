#!/usr/bin/env node
/**
 * Smoke test: loads the game, waits until ready, prints module status, errors and perf stats as JSON.
 * Exit code 1 if any module failed or console errors occurred.
 *   node tools/check.mjs [--url http://127.0.0.1:5180/?seed=3] [--frames 120]
 *
 * runCheck(url, frames) below is also exported for reuse (see tools/test-e2e.mjs, TEST-2) — same
 * per-check logic, returned as a plain result object instead of printed + process.exit()'d, so a
 * caller can run it against several URLs in one process and decide the combined exit code itself.
 */
import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);

/** Resolve a Chrome/Chromium binary across platforms; override with CHROME_PATH. */
function resolveChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const fs = require('node:fs');
  const candidates = process.platform === 'darwin' ? [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ] : process.platform === 'win32' ? [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ] : [
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
  ];
  for (const c of candidates) { try { if (fs.existsSync(c)) return c; } catch (_) { /* ignore */ } }
  throw new Error('No Chrome/Chromium found. Install Google Chrome or set CHROME_PATH to its executable.');
}


const CHROME = resolveChrome();

/**
 * Run one smoke check against one URL. Never throws — a failure to even load the page (e.g. a
 * navigation timeout) comes back as `{ code: 1, error, errors }` just like a module/console-error
 * failure does, so a caller can always inspect the result rather than needing its own try/catch.
 * @returns {{ code:number, url:string, error?:string, stats?:object, sceneSummary?:object, errors:object[], failedModules:[string,object][] }}
 */
export async function runCheck(urlString, frames = 120) {
  const url = new URL(urlString);
  if (!url.searchParams.has('headless')) url.searchParams.set('headless', '1');
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1920, height: 1080 }, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--enable-unsafe-swiftshader'] });
  const logs = [];
  try {
    const page = await browser.newPage();
    page.on('console', (m) => logs.push({ type: m.type(), text: m.text() }));
    page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: String(e && e.message || e) }));
    await page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 150000 });
    await page.waitForFunction('window.__game && window.__game.ready === true', { timeout: 150000, polling: 200 });
    await page.evaluate((f) => window.__game.waitStable(f), frames);
    const stats = await page.evaluate(() => window.__game.stats());
    const sceneSummary = await page.evaluate(() => window.__game.sceneSummary());
    const errors = logs.filter((l) => l.type === 'error' || l.type === 'pageerror');
    const failedModules = Object.entries(stats.moduleStatus).filter(([, s]) => !s.ok);
    const code = errors.length || failedModules.length ? 1 : 0;
    return { code, url: urlString, stats, sceneSummary, errors: errors.slice(0, 20), failedModules };
  } catch (err) {
    const errors = logs.filter((l) => l.type === 'error' || l.type === 'pageerror');
    return { code: 1, url: urlString, error: String(err && err.message || err), errors: errors.slice(0, 20), failedModules: [] };
  } finally {
    await browser.close();
  }
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a, i, arr) => a.startsWith('--') ? [a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true] : null).filter(Boolean));
  const result = await runCheck(args.url || 'http://127.0.0.1:5180/', +args.frames || 120);
  if (result.error) {
    console.error('check failed:', result.error);
    for (const e of result.errors.slice(0, 12)) console.error('  - ' + e.text.slice(0, 400));
  } else {
    console.log(JSON.stringify({ stats: result.stats, sceneSummary: result.sceneSummary, errors: result.errors, failedModules: result.failedModules }, null, 2));
  }
  process.exit(result.code);
}

// Only run the CLI (which calls process.exit) when this file is invoked directly, not when it's
// imported for its runCheck() export (see tools/test-e2e.mjs).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
