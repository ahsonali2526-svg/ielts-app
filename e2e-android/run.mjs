#!/usr/bin/env node
/**
 * Runs every check against the real Android app on an emulator (or, for writing the checks, against the web build in
 * Chromium) and writes a Markdown report with screenshots.
 *
 *   node e2e-android/run.mjs --mode android --out out/android-checks [--release-apk path.apk] [--only id,id]
 *   node e2e-android/run.mjs --mode web --url http://127.0.0.1:4188/ --out /tmp/checks
 *
 * Exit code 1 when any check fails. The report is written either way.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ACTIVITY, PKG, adb, appPid, bodyText, dismissCelebrations, mkdirp, playwright, screencap, settle, sh, sleep, slug } from './lib.mjs';
import { checks } from './checks.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1] : d;
};
const MODE = arg('mode', 'android');
const OUT = path.resolve(arg('out', 'out/android-checks'));
const URL_ = arg('url', 'http://127.0.0.1:4188/');
const ONLY = (arg('only', '') || '').split(',').filter(Boolean);
// Stop starting new checks after this long, so the report is always written and published.
const DEADLINE_MS = Number(process.env.CHECKS_DEADLINE_MIN || 80) * 60000;
const SKIP = (arg('skip', '') || '').split(',').filter(Boolean);
const RELEASE_APK = arg('release-apk', '');

mkdirp(path.join(OUT, 'shots'));

class Driver {
  constructor() {
    this.mode = MODE;
    this.android = MODE === 'android';
    this.page = null;
    this.shotIndex = 0;
    this.current = null; // the running check's record
    this.facts = {}; // environment facts for the report
    this.releaseApk = RELEASE_APK;
  }

  async start() {
    const pw = playwright();
    if (this.android) {
      const devices = await pw._android.devices();
      if (!devices.length) throw new Error('No Android device found by adb');
      this.device = devices[0];
      this.device.setDefaultTimeout(60000);
    } else {
      const args = (process.env.CHROME_ARGS || '').split(' ').filter(Boolean);
      this.browser = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args, headless: true });
      this.context = await this.browser.newContext({ viewport: { width: 412, height: 870 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
      if (process.env.FAKE_SPEECH) await this.context.addInitScript({ path: path.join(path.dirname(new URL(import.meta.url).pathname), 'fake-speech.js') });
      this.page = await this.context.newPage();
      this.attach(this.page);
      await this.page.goto(URL_);
      await settle(this.page);
    }
  }

  attach(page) {
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => this.current?.pageErrors.push(`${e.name}: ${e.message}`.slice(0, 500)));
    page.on('console', (m) => {
      if (m.type() === 'error') this.current?.consoleErrors.push(m.text().slice(0, 400));
    });
  }

  /** Starts the app (optionally from a clean install state) and connects to its WebView. */
  async launch({ clear = false } = {}) {
    if (!this.android) {
      if (clear) {
        await this.page.evaluate(() => localStorage.clear()).catch(() => undefined);
        await this.page.evaluate(() => sessionStorage.clear()).catch(() => undefined);
      }
      await this.page.goto(URL_);
      await this.page.reload();
      await settle(this.page);
      return;
    }
    sh(`am force-stop ${PKG}`);
    if (clear) {
      sh(`pm clear ${PKG}`);
      this.grant();
    }
    await sleep(500);
    sh(`am start -W -n ${ACTIVITY}`, { timeout: 90000 });
    await this.connect();
  }

  grant() {
    for (const p of ['android.permission.RECORD_AUDIO', 'android.permission.POST_NOTIFICATIONS']) sh(`pm grant ${PKG} ${p}`);
  }

  async connect() {
    const deadline = Date.now() + 90000;
    let pid = '';
    while (Date.now() < deadline) {
      pid = appPid();
      const wv = pid ? this.device.webViews().find((w) => w.pkg() === PKG && String(w.pid()) === pid) : null;
      if (wv) {
        this.page = await wv.page();
        this.attach(this.page);
        await this.page.waitForFunction(() => document.readyState === 'complete' && (document.getElementById('root')?.children.length ?? 0) > 0, null, { timeout: 60000 });
        await settle(this.page, 1200);
        return;
      }
      await sleep(500);
    }
    throw new Error(`The app's WebView did not appear for debugging (pid ${pid || 'none'}). Is this a debug build?`);
  }

  async restart() {
    await this.launch({ clear: false });
  }

  file(name, ext = 'png') {
    this.shotIndex += 1;
    const base = `${String(this.shotIndex).padStart(3, '0')}-${slug(name)}.${ext}`;
    return { base, full: path.join(OUT, 'shots', base) };
  }

  /** Screenshot of the app's web content. */
  async shot(name) {
    const { base, full } = this.file(name);
    try {
      await this.page.screenshot({ path: full, timeout: 20000 });
    } catch (e) {
      if (this.android) screencap(full);
      else {
        const ok = await this.page.screenshot({ path: full, timeout: 15000, animations: 'disabled', caret: 'initial' }).then(() => true, () => false);
        if (!ok) {
          this.current?.notes.push(`Screenshot "${name}" timed out (${String(e.message ?? e).split('\n')[0]})`);
          return base;
        }
      }
    }
    this.current?.shots.push(base);
    return base;
  }

  /** Screenshot of the whole phone screen (native dialogs, share sheet). */
  async screen(name) {
    if (!this.android) return this.shot(name);
    const { base, full } = this.file(name);
    screencap(full);
    this.current?.shots.push(base);
    return base;
  }
}

async function withTimeout(promise, ms, label) {
  let timer;
  const t = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} took longer than ${Math.round(ms / 1000)} s`)), ms);
  });
  try {
    return await Promise.race([promise, t]);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const d = new Driver();
  const results = [];
  const started = Date.now();
  let fatal = null;
  try {
    await d.start();
  } catch (e) {
    fatal = e;
  }
  for (const check of checks) {
    if (ONLY.length && !ONLY.includes(check.id)) continue;
    if (SKIP.includes(check.id)) continue;
    const rec = { id: check.id, title: check.title, status: 'pass', notes: [], problems: [], pageErrors: [], consoleErrors: [], shots: [], ms: 0 };
    results.push(rec);
    if ((check.only === 'android' && !d.android) || (check.only === 'web' && d.android) || (check.needsRelease && !d.releaseApk)) {
      rec.status = 'skip';
      rec.notes.push(check.only === 'android' ? 'Android only' : check.needsRelease ? 'No release APK given' : 'Web only');
      continue;
    }
    if (!fatal && d.android && adb(['get-state'], { allowFail: true, timeout: 15000 }).trim() !== 'device') {
      fatal = new Error(`the emulator stopped responding (adb lost the device) during the check before "${check.id}"`);
      d.facts['Emulator lost'] = fatal.message;
    }
    if (!fatal && Date.now() - started > DEADLINE_MS) {
      fatal = new Error(`the run passed its ${Math.round(DEADLINE_MS / 60000)} minute limit`);
      d.facts['Time limit'] = fatal.message;
    }
    if (fatal) {
      rec.status = 'fail';
      rec.problems.push(`Not run: ${fatal.message}`);
      console.log(`\n▶ ${check.id}: not run (${fatal.message})`);
      continue;
    }
    d.current = rec;
    const t0 = Date.now();
    console.log(`\n▶ ${check.id}: ${check.title}`);
    const ctx = {
      d,
      get page() {
        return d.page;
      },
      note: (m) => {
        rec.notes.push(m);
        console.log(`   · ${m}`);
      },
      fail: (m) => {
        rec.problems.push(m);
        console.log(`   ✗ ${m}`);
      },
      // Celebration pop-ups (badges, levels) cover results; close them first so the screenshot shows the screen.
      shot: async (n) => {
        if (d.page) await dismissCelebrations(d.page);
        return d.shot(n);
      },
      screen: (n) => d.screen(n),
    };
    try {
      if (d.page) await dismissCelebrations(d.page);
      await withTimeout(check.run(ctx), check.timeout ?? 180000, check.id);
    } catch (e) {
      rec.problems.push(`Stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`.slice(0, 900));
      console.log(`   ✗ ${e.message.split('\n')[0]}`);
      try {
        await d.shot(`${check.id}-at-failure`);
        const seen = `Screen at failure: ${(await bodyText(d.page)).slice(0, 400)}`;
        rec.notes.push(seen);
        console.log(`   · ${seen}`);
      } catch {
        /* the page is gone */
      }
      // A broken connection (app crash) is retried once, so the next check starts clean.
      if (d.android && /closed|Target|disconnected|crash/i.test(e.message) && adb(['get-state'], { allowFail: true, timeout: 15000 }).trim() === 'device') {
        try {
          await d.launch();
        } catch (e2) {
          rec.problems.push(`Reconnect failed: ${e2.message.split('\n')[0]}`);
        }
      }
    }
    rec.ms = Date.now() - t0;
    if (rec.pageErrors.length) rec.problems.push(`${rec.pageErrors.length} uncaught error(s) in the app`);
    if (check.strictConsole && rec.consoleErrors.length) rec.problems.push(`${rec.consoleErrors.length} console error(s)`);
    rec.status = rec.problems.length ? 'fail' : 'pass';
    console.log(`   ${rec.status.toUpperCase()} in ${Math.round(rec.ms / 1000)} s`);
    d.current = null;
  }
  if (d.android) {
    const crashes = adb(['logcat', '-d', '-b', 'crash']);
    if (/FATAL EXCEPTION|beginning of crash/.test(crashes) && crashes.includes(PKG)) d.facts['Crash buffer'] = crashes.slice(0, 3000);
  }
  await d.browser?.close().catch(() => undefined);
  if (d.android) {
    d.facts['Sound'] =
      process.env.AUDIO_MODE === 'pulse'
        ? 'The emulator had a silent PulseAudio sound card: audio played into it, but nobody listened to it.'
        : 'The emulator ran without a sound card (-no-audio), because it shut down within a minute of playing sound with one. Playback was checked from the app side only (audio elements playing and advancing, speech start and end events); real sound output was not checked.';
  }
  writeReport(results, d.facts, Date.now() - started);
  const failed = results.filter((r) => r.status === 'fail');
  console.log(`\n${results.length} checks: ${results.filter((r) => r.status === 'pass').length} passed, ${failed.length} failed, ${results.filter((r) => r.status === 'skip').length} skipped.`);
  process.exit(failed.length ? 1 : 0);
}

function md(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function writeReport(results, facts, ms) {
  const icon = { pass: 'PASS', fail: '**FAIL**', skip: 'skip' };
  const lines = [];
  lines.push(`# Android checks: ${results.filter((r) => r.status === 'fail').length ? 'some checks failed' : 'all checks passed'}`);
  lines.push('');
  lines.push(`Mode: ${MODE}. Commit: ${process.env.CHECK_SHA || 'local'}. Run time: ${Math.round(ms / 60000)} min. Generated ${new Date().toISOString()}.`);
  lines.push('');
  lines.push('| Check | Result | Time | Problems |');
  lines.push('| --- | --- | --- | --- |');
  for (const r of results) lines.push(`| ${md(r.id)}: ${md(r.title)} | ${icon[r.status]} | ${Math.round(r.ms / 1000)} s | ${md(r.problems.join('; ').slice(0, 300))} |`);
  lines.push('');
  if (Object.keys(facts).length) {
    lines.push('## Device facts');
    lines.push('');
    for (const [k, v] of Object.entries(facts)) {
      lines.push(`### ${k}`);
      lines.push('');
      lines.push('```');
      lines.push(String(v).trim().slice(0, 6000));
      lines.push('```');
      lines.push('');
    }
  }
  lines.push('## Details');
  for (const r of results) {
    lines.push('');
    lines.push(`### ${r.id}: ${r.title} (${r.status})`);
    lines.push('');
    for (const p of r.problems) lines.push(`- Problem: ${p}`);
    for (const n of r.notes) lines.push(`- ${n}`);
    if (r.pageErrors.length) {
      lines.push('- Uncaught errors:');
      for (const e of [...new Set(r.pageErrors)].slice(0, 15)) lines.push(`  - \`${e.replace(/`/g, "'")}\``);
    }
    if (r.consoleErrors.length) {
      lines.push(`- Console errors (${r.consoleErrors.length}):`);
      for (const e of [...new Set(r.consoleErrors)].slice(0, 15)) lines.push(`  - \`${e.replace(/`/g, "'")}\``);
    }
    if (r.shots.length) lines.push(`- Screenshots: ${r.shots.join(', ')}`);
  }
  fs.writeFileSync(path.join(OUT, 'report.md'), `${lines.join('\n')}\n`);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ facts, results }, null, 2));
  console.log(`Report: ${path.join(OUT, 'report.md')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
