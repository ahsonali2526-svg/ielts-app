#!/usr/bin/env node
/**
 * Screenshot / smoke-check any route of the app against the shared Vite dev server (started on demand).
 *
 *   node tests/e2e/shot.cjs --route /reading --out /tmp/x.png
 *   node tests/e2e/shot.cjs --route /reading/ac-t01-p1 --out /tmp/x.png --mobile --dark --full
 *   node tests/e2e/shot.cjs --route /kit --out /tmp/x.png --script ./my-steps.cjs   (module.exports = async (page) => {...})
 *
 * Options
 *   --route <path>      hash route, e.g. /vocabulary            (default /)
 *   --out <file.png>    where to write the screenshot           (omit to only report errors)
 *   --mobile            390x844 phone viewport (default 1280x800 desktop)
 *   --dark              dark theme
 *   --full              full-page screenshot
 *   --wait <ms>         extra settle time after load            (default 700)
 *   --fresh             do NOT pre-seed a finished onboarding profile
 *   --script <file>     run extra Playwright steps before the screenshot
 *   --ls key=value      extra localStorage entries (repeatable)
 *
 * Prints console errors and uncaught page errors; exit code 2 if there were any.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const PORT = 5188;
const BASE = `http://127.0.0.1:${PORT}/`;
const root = path.resolve(__dirname, '../..');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback;
}
const flag = (name) => process.argv.includes(`--${name}`);
function all(name) {
  const out = [];
  process.argv.forEach((a, i) => { if (a === `--${name}` && process.argv[i + 1]) out.push(process.argv[i + 1]); });
  return out;
}

async function up() {
  try {
    const res = await fetch(BASE, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await up()) return;
  const log = fs.openSync(path.join(root, 'node_modules/.vite-dev.log'), 'a');
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, detached: true, stdio: ['ignore', log, log] });
  child.unref();
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 500));
    if (await up()) return;
  }
  throw new Error('Vite dev server did not start; see node_modules/.vite-dev.log');
}

(async () => {
  await ensureServer();
  const route = arg('route', '/');
  const out = arg('out');
  const mobile = flag('mobile');
  const dark = flag('dark');
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  const seed = {};
  if (!flag('fresh')) {
    // A learner who has finished onboarding (see src/store/profile.ts: persisted under "c9.profile").
    seed['c9.profile'] = JSON.stringify({ state: { profile: { name: 'Sam', module: 'academic', targetBand: 7, currentBand: 6, testDate: null, dailyGoalMin: 20, onboarded: true, createdAt: '2026-11-01' }, settings: { theme: dark ? 'dark' : 'light' } }, version: 1 });
  }
  for (const kv of all('ls')) {
    const i = kv.indexOf('=');
    if (i > 0) seed[kv.slice(0, i)] = kv.slice(i + 1);
  }
  await context.addInitScript((entries) => {
    try {
      for (const [k, v] of Object.entries(entries)) if (window.localStorage.getItem(k) === null) window.localStorage.setItem(k, v);
    } catch { /* storage unavailable */ }
  }, seed);

  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console.error: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.goto(`${BASE}#${route}`, { waitUntil: 'networkidle' }).catch((e) => problems.push(`goto: ${e.message}`));
  await page.waitForTimeout(Number(arg('wait', '700')));
  const script = arg('script');
  if (script) {
    try {
      await require(path.resolve(process.cwd(), script))(page);
    } catch (e) {
      problems.push(`script: ${e.message}`);
    }
  }
  if (out) {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    await page.screenshot({ path: out, fullPage: flag('full') });
    console.log(`screenshot: ${out}`);
  }
  const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
  console.log(`route ${route} -> title "${await page.title()}" | body: ${text}`);
  await browser.close();
  if (problems.length) {
    console.log(`\n${problems.length} problem(s):`);
    for (const p of [...new Set(problems)].slice(0, 20)) console.log(`  - ${p}`);
    process.exit(2);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
