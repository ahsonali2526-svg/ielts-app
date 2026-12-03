#!/usr/bin/env node
/**
 * Smoke test: visit every route (static + one or more real ids per dynamic route, taken from the content manifest)
 * on desktop and phone, in light and dark, and report:
 *   - console errors and uncaught page errors
 *   - screens that are still placeholders or show an error state
 *   - horizontal overflow (content wider than the viewport)
 *
 *   node tests/e2e/run.cjs                 all routes, desktop-light + mobile-light
 *   node tests/e2e/run.cjs --all-modes     also dark variants
 *   node tests/e2e/run.cjs --shots         save screenshots to tests/e2e/out/<mode>/<route>.png
 *   node tests/e2e/run.cjs --only /reading only routes that start with the prefix
 *
 * Uses the shared Vite dev server (port 5188), starting it if needed. Exit code 1 when any route has a problem.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const PORT = 5188;
const BASE = `http://127.0.0.1:${PORT}/`;
const root = path.resolve(__dirname, '../..');
const flag = (n) => process.argv.includes(`--${n}`);
const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

async function up() {
  try {
    return (await fetch(BASE, { signal: AbortSignal.timeout(1500) })).ok;
  } catch {
    return false;
  }
}
async function ensureServer() {
  if (await up()) return;
  const log = fs.openSync(path.join(root, 'node_modules/.vite-dev.log'), 'a');
  spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, detached: true, stdio: ['ignore', log, log] }).unref();
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 500));
    if (await up()) return;
  }
  throw new Error('Vite dev server did not start');
}

function routes() {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'src/content/generated/manifest.json'), 'utf8'));
  const first = (list, n = 1) => (list || []).slice(0, n).map((e) => e.id);
  const pick = (list, pred) => (list || []).filter(pred).slice(0, 1).map((e) => e.id);
  const out = [
    '/', '/welcome', '/path',
    '/listening', ...first(m.listening, 2).map((id) => `/listening/${id}`), ...pick(m.listening, (e) => e.hasMap).map((id) => `/listening/${id}`),
    '/reading', ...pick(m.reading, (e) => e.module === 'academic').map((id) => `/reading/${id}`), ...pick(m.reading, (e) => e.module === 'general').map((id) => `/reading/${id}`),
    '/writing', ...first(m.task1).map((id) => `/writing/task1/${id}`), ...pick(m.task1, (e) => e.visualType === 'map').map((id) => `/writing/task1/${id}`), ...pick(m.task1, (e) => e.visualType === 'process').map((id) => `/writing/task1/${id}`),
    ...first(m.letters).map((id) => `/writing/letter/${id}`), ...first(m.task2).map((id) => `/writing/task2/${id}`), '/writing/samples', ...first(m.bandSamples).map((id) => `/writing/samples/${id}`),
    '/speaking', ...first(m.part1).map((id) => `/speaking/part1/${id}`), ...first(m.cueCards).map((id) => `/speaking/cue/${id}`), '/speaking/pronunciation', '/speaking/simulator',
    '/vocabulary', ...first(m.vocabDecks).map((id) => `/vocabulary/deck/${id}`), ...first(m.vocabDecks).map((id) => `/vocabulary/learn/${id}`), '/vocabulary/review', ...first(m.vocabDecks).map((id) => `/vocabulary/quiz/${id}`), '/vocabulary/confused', '/vocabulary/spelling', '/vocabulary/paraphrase',
    '/grammar', ...first(m.grammar).map((id) => `/grammar/${id}`), '/grammar/mistakes',
    '/mock', ...first(m.mockTests).map((id) => `/mock/${id}`),
    '/games', ...['word-match', 'synonym-sprint', 'spelling-bee', 'sentence-builder', 'cloud-catcher', 'word-scramble', 'collocation-connect', 'error-hunt', 'daily-challenge'].map((g) => `/games/${g}`),
    '/guide', ...first(m.articles).map((id) => `/guide/article/${id}`), '/guide/faq', '/guide/myths',
    '/tools', '/tools/band-calculator', '/tools/study-plan', '/tools/requirements', '/tools/test-day',
    '/progress', '/settings', '/this-route-does-not-exist',
  ];
  const only = arg('only');
  return [...new Set(out)].filter((r) => !only || r.startsWith(only));
}

const MODES = [
  { name: 'desktop-light', viewport: { width: 1280, height: 800 }, dark: false, mobile: false },
  { name: 'mobile-light', viewport: { width: 390, height: 844 }, dark: false, mobile: true },
  { name: 'desktop-dark', viewport: { width: 1280, height: 800 }, dark: true, mobile: false },
  { name: 'mobile-dark', viewport: { width: 390, height: 844 }, dark: true, mobile: true },
];

(async () => {
  await ensureServer();
  const list = routes();
  const modes = flag('all-modes') ? MODES : MODES.slice(0, 2);
  const browser = await chromium.launch();
  const failures = [];
  let checked = 0;
  for (const mode of modes) {
    const context = await browser.newContext({ viewport: mode.viewport, isMobile: mode.mobile, hasTouch: mode.mobile, deviceScaleFactor: 1, colorScheme: mode.dark ? 'dark' : 'light', reducedMotion: 'reduce' });
    await context.addInitScript((dark) => {
      try {
        if (window.localStorage.getItem('c9.profile') === null) {
          window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: { name: 'Sam', module: 'academic', targetBand: 7, currentBand: 6, testDate: null, dailyGoalMin: 20, onboarded: true, createdAt: '2026-11-01' }, settings: { theme: dark ? 'dark' : 'light' } }, version: 1 }));
        }
      } catch { /* storage unavailable */ }
    }, mode.dark);
    for (const route of list) {
      const page = await context.newPage();
      const problems = [];
      page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console: ${msg.text().slice(0, 200)}`); });
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
      try {
        await page.goto(`${BASE}#${route}`, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(500);
        const info = await page.evaluate(() => ({
          text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 4000),
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          h1: document.querySelector('h1')?.textContent ?? '',
        }));
        if (/Coming soon/.test(info.text) && /This screen is being built/.test(info.text)) problems.push('placeholder screen');
        if (route !== '/this-route-does-not-exist' && /Something went wrong|Unexpected Application Error/i.test(info.text)) problems.push('error state shown');
        if (info.overflow > 2) problems.push(`horizontal overflow ${info.overflow}px`);
        if (!info.text.trim()) problems.push('blank page');
        if (flag('shots')) {
          const file = path.join(root, 'tests/e2e/out', mode.name, `${route === '/' ? 'home' : route.slice(1).replace(/\//g, '_')}.png`);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          await page.screenshot({ path: file, fullPage: false });
        }
      } catch (e) {
        problems.push(`navigation: ${e.message.slice(0, 160)}`);
      }
      checked += 1;
      const unique = [...new Set(problems)];
      if (unique.length) failures.push({ mode: mode.name, route, problems: unique });
      await page.close();
    }
    await context.close();
  }
  await browser.close();
  console.log(`${checked} route visits across ${modes.length} mode(s): ${checked - failures.length} clean, ${failures.length} with problems.`);
  for (const f of failures) console.log(`\n[${f.mode}] ${f.route}\n${f.problems.map((p) => `   - ${p}`).join('\n')}`);
  process.exit(failures.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
