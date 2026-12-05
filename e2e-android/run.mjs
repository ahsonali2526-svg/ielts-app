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
import { writeReport } from './report.mjs';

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
// A group of checks running on its own emulator: its screenshots get the group's name as a prefix.
const GROUP = arg('group', '');
// Start from a learner who has finished the welcome setup, for groups that do not run onboarding themselves.
const SEED = argv.includes('--seed');
// Slower emulators (graphics drawn inside the phone) get proportionally longer per check.
const TIMEOUT_SCALE = Number(process.env.TIMEOUT_SCALE || 1);

mkdirp(path.join(OUT, 'shots'));

class Driver {
  constructor() {
    this.mode = MODE;
    this.android = MODE === 'android';
    this.page = null;
    this.out = OUT;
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
    const oldPid = appPid();
    sh(`am force-stop ${PKG}`);
    // Wait for the old process to be gone, so the new WebView is not mistaken for the dying one.
    for (let i = 0; i < 20 && oldPid && appPid() === oldPid; i += 1) await sleep(250);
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
        if (this.page.isClosed()) {
          await sleep(500);
          continue;
        }
        this.attach(this.page);
        try {
          await this.page.waitForFunction(() => document.readyState === 'complete' && (document.getElementById('root')?.children.length ?? 0) > 0, null, { timeout: 60000 });
        } catch (e) {
          // The page went away while loading (an old process ending): look again.
          if (/closed/i.test(e.message) && Date.now() < deadline) {
            await sleep(500);
            continue;
          }
          throw e;
        }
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
    const base = `${GROUP ? `${slug(GROUP)}-` : ''}${String(this.shotIndex).padStart(3, '0')}-${slug(name)}.${ext}`;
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

/**
 * A fresh install with the welcome setup already done (name Tester, Academic, target 7.0), written to the app's own
 * storage before it reads it, so a group can start straight at Home without going through onboarding.
 */
async function seedLearner(d) {
  await d.launch({ clear: true });
  await d.page.evaluate(() => {
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    localStorage.setItem(
      'c9.profile',
      JSON.stringify({
        state: {
          profile: { name: 'Tester', module: 'academic', targetBand: 7, currentBand: 5.5, testDate: null, dailyGoalMin: 20, onboarded: true, createdAt: day, avatar: 0 },
          settings: { theme: 'light', sound: true, motion: 'system', fontScale: 1, ttsRate: 1, ttsAccent: 'auto', hints: true },
        },
        version: 1,
      }),
    );
  });
  // Reload in the same app process rather than restarting it: the WebView writes localStorage to disk a moment
  // later, so a force-stop straight after the write can lose it and bring the welcome setup back.
  await d.page.evaluate(() => { location.hash = '#/'; });
  await d.page.reload();
  await d.page.waitForFunction(() => document.readyState === 'complete' && (document.getElementById('root')?.children.length ?? 0) > 0, null, { timeout: 60000 });
  await settle(d.page, 1500);
  // Before the reload the app (not yet onboarded) sent '#/' back to the welcome setup, so go Home now it has the learner.
  await d.page.evaluate(() => { location.hash = '#/'; });
  await settle(d.page, 1500);
  await sleep(4000); // give the WebView time to commit the seeded storage before any check restarts the app
  const text = await bodyText(d.page);
  if (/welcome/.test(await d.page.evaluate(() => location.hash)) || !/Tester/.test(text)) throw new Error(`Seeding a learner did not reach Home (${text.slice(0, 200)})`);
  d.facts[`Start (${GROUP || 'run'})`] = 'A learner who had finished the welcome setup (Tester, Academic, target 7.0) was written to the app storage before this group.';
}

async function main() {
  const d = new Driver();
  const results = [];
  const started = Date.now();
  let fatal = null;
  try {
    await d.start();
    if (SEED) await seedLearner(d);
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
    // A check that left the app closed (the back button, a crash) must not take the next check down with it.
    if (d.android && (!d.page || d.page.isClosed() || !appPid() || !sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"').includes(PKG))) {
      console.log('   (the app was not running: relaunching it before this check)');
      await d.launch().catch((e) => rec.notes.push(`Relaunch before the check failed: ${e.message.split('\n')[0]}`));
    }
    // Checks after the welcome setup need a learner: if onboarding failed earlier in this group, write one so its
    // failure is reported once and does not cascade into every later check.
    if (!fatal && !['device', 'first-launch', 'onboarding', 'release-apk', 'reset'].includes(check.id) && d.page) {
      const onboarded = await d.page.evaluate(() => /"onboarded":true/.test(localStorage.getItem('c9.profile') || '')).catch(() => true);
      if (!onboarded) {
        console.log('   (no learner has finished the welcome setup: writing one before this check)');
        try {
          await seedLearner(d);
          rec.notes.push('The welcome setup had not been finished, so a learner was written to the app storage first');
        } catch (e) {
          rec.notes.push(`Writing a learner first failed: ${e.message.split('\n')[0]}`);
        }
      }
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
    // Google Play services on the emulator image can update itself mid-run; its persistent process then dies and
    // Android kills every app that uses its font provider, ours included. That is the test phone, not the app, so a
    // check stopped by it is run once more and the note says why.
    const gmsKills = () =>
      new Set(d.android ? sh(`logcat -d | grep -E "Killing [0-9]+:${PKG}/.*depends on provider com\\.google\\.android\\.gms" || true`).split('\n').filter(Boolean) : []);
    for (let attempt = 1; attempt <= 2; attempt++) {
      const killsBefore = gmsKills();
      const problemsBefore = rec.problems.length;
      try {
        if (d.page) await dismissCelebrations(d.page);
        await withTimeout(check.run(ctx), (check.timeout ?? 180000) * TIMEOUT_SCALE, check.id);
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
        if (attempt === 1 && d.android && /closed|Target|disconnected/i.test(e.message) && [...gmsKills()].some((l) => !killsBefore.has(l))) {
          const why = `Run again: during the first try Android killed the app because Google Play services restarted on the emulator (logcat: "Killing ${PKG} ... depends on provider com.google.android.gms"). The first try stopped with: ${e.message.split('\n')[0]}`;
          rec.problems.splice(problemsBefore);
          rec.notes.push(why.slice(0, 600));
          console.log(`   · ${why.slice(0, 300)}`);
          if (!d.page || d.page.isClosed()) await d.launch().catch(() => undefined);
          continue;
        }
      }
      break;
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
  writeReport(OUT, { mode: MODE, sha: process.env.CHECK_SHA || 'local', group: GROUP, results, facts: d.facts, ms: Date.now() - started });
  const failed = results.filter((r) => r.status === 'fail');
  console.log(`\n${results.length} checks: ${results.filter((r) => r.status === 'pass').length} passed, ${failed.length} failed, ${results.filter((r) => r.status === 'skip').length} skipped.`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
