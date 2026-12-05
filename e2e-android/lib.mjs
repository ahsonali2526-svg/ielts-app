/**
 * Shared helpers for the Android checks: adb, connecting Playwright to the app's WebView, and page helpers that
 * fill in whatever question is on screen.
 *
 * Two modes:
 *   android: the real app on an emulator (or phone) through adb; Playwright drives its WebView over CDP.
 *   web:     the built web app in a plain Chromium (for writing and debugging the checks on a computer).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** playwright-core from this folder, or PLAYWRIGHT_MODULE (a path) when developing without `npm ci` here. */
export function playwright() {
  const mod = process.env.PLAYWRIGHT_MODULE;
  return require(mod || 'playwright-core');
}

export const PKG = 'com.cloudnine.ielts';
export const ACTIVITY = `${PKG}/.MainActivity`;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- adb */

export function adb(args, { timeout = 60000, allowFail = true } = {}) {
  const r = spawnSync('adb', args, { encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.status !== 0 && !allowFail) throw new Error(`adb ${args.join(' ')} failed: ${out.slice(0, 400)}`);
  return out;
}

export const sh = (cmd, opts) => adb(['shell', cmd], opts);

/** A PNG of the whole phone screen (native dialogs, share sheet, notifications). */
export function screencap(file) {
  const buf = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024, timeout: 30000 });
  fs.writeFileSync(file, buf);
  return file;
}

/** The current native UI tree (uiautomator), as XML text. */
export function uiDump() {
  sh('rm -f /sdcard/c9-ui.xml');
  for (let i = 0; i < 3; i += 1) {
    const out = sh('uiautomator dump /sdcard/c9-ui.xml', { timeout: 30000 });
    if (/dumped to/i.test(out)) return sh('cat /sdcard/c9-ui.xml');
  }
  return '';
}

/** Nodes of a uiautomator dump whose text, content-desc or resource-id matches. */
export function uiFind(xml, re) {
  const nodes = [];
  for (const m of xml.matchAll(/<node [^>]*>/g)) {
    const tag = m[0];
    const attr = (n) => (tag.match(new RegExp(`${n}="([^"]*)"`)) ?? [])[1] ?? '';
    const text = attr('text');
    const desc = attr('content-desc');
    const id = attr('resource-id');
    if (re.test(text) || re.test(desc) || re.test(id)) {
      const b = attr('bounds').match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
      nodes.push({ text, desc, id, pkg: attr('package'), bounds: b ? b.slice(1).map(Number) : null });
    }
  }
  return nodes;
}

export function uiTap(node) {
  if (!node?.bounds) return false;
  const [x1, y1, x2, y2] = node.bounds;
  sh(`input tap ${Math.round((x1 + x2) / 2)} ${Math.round((y1 + y2) / 2)}`);
  return true;
}

export function appPid() {
  return sh(`pidof ${PKG}`).trim().split(/\s+/)[0] || '';
}

/* ---------------------------------------------------------------- page helpers */

/** Visible text of the page, whitespace collapsed. */
export async function bodyText(page) {
  return page.evaluate(() => (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim()).catch(() => '');
}

export const ERROR_BOUNDARY = /Something went wrong|Unexpected Application Error|This screen hit a snag|Error: Minified React error/i;

/** Waits until the screen has drawn something and lazy chunks have settled. */
export async function settle(page, ms = 700) {
  await page
    .waitForFunction(() => {
      const root = document.getElementById('root');
      if (!root || root.children.length === 0) return false;
      return !document.querySelector('main [aria-busy="true"]');
    }, null, { timeout: 6000 })
    .catch(() => undefined);
  await sleep(ms);
}

/**
 * Closes celebration pop-ups (badge unlocked, level up, streak) that appear over any screen after an activity.
 * Leaves every other dialog alone. Returns how many were closed.
 */
export async function dismissCelebrations(page) {
  let closed = 0;
  for (let i = 0; i < 4; i += 1) {
    const did = await page
      .evaluate(() => {
        const dialogs = [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].filter((d) => d.getBoundingClientRect().height > 0);
        for (const d of dialogs) {
          const text = d.textContent ?? '';
          if (!/Badge unlocked|Level up|level \d+|day streak|Streak|quest|unlocked|Goal met|daily goal|Nimbus is cheering/i.test(text + (d.getAttribute('aria-label') ?? ''))) continue;
          if (/Reset|Restore|Delete|Leave|Finish|Submit/i.test(d.querySelector('h2, h1')?.textContent ?? '')) continue;
          const btn = d.querySelector('[data-autofocus]') ?? [...d.querySelectorAll('button')].find((b) => /Close|Dismiss|Brilliant|Nice|Great|Continue|Keep going|Got it/i.test(b.getAttribute('aria-label') ?? b.textContent ?? ''));
          if (btn) {
            btn.click();
            return true;
          }
        }
        return false;
      })
      .catch(() => false);
    if (!did) break;
    closed += 1;
    await sleep(500);
  }
  return closed;
}

/** Moves the hash router to a route (no reload) and waits for it to draw. */
export async function go(page, route, ms) {
  await page.evaluate((r) => {
    window.location.hash = r;
  }, route);
  await settle(page, ms);
  await dismissCelebrations(page);
}

/** First visible, enabled element of a locator, or null. */
export async function visible(locator, { enabled = false } = {}) {
  const n = await locator.count().catch(() => 0);
  for (let i = 0; i < n; i += 1) {
    const el = locator.nth(i);
    if (!(await el.isVisible().catch(() => false))) continue;
    if (enabled && !(await el.isEnabled().catch(() => false))) continue;
    return el;
  }
  return null;
}

/** Clicks an element; when something covers it (a toast, an animating sheet), a DOM click still reaches React. */
export async function press(el, wait = 300) {
  await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined);
  try {
    await el.click({ timeout: 5000 });
  } catch {
    // Gone or replaced while waiting (a slow transition): nothing left to press.
    await el.evaluate((node) => node.click(), undefined, { timeout: 5000 }).catch(() => undefined);
  }
  await sleep(wait);
}

/** Clicks the first visible, enabled button (or link) whose accessible name matches. */
export async function tap(page, name, { role = 'button', timeout = 15000, wait = 500, exact } = {}) {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline) {
    const roles = Array.isArray(role) ? role : [role];
    for (const r of roles) {
      const el = await visible(page.getByRole(r, { name, exact }), { enabled: true });
      if (el) {
        try {
          await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined);
          await el.click({ timeout: 5000 });
        } catch (e) {
          last = e.message.split('\n')[0];
          // Something (a toast, an animation) covered it: a DOM click still reaches React.
          await el.evaluate((node) => node.click()).catch(() => undefined);
        }
        await sleep(wait);
        return el;
      }
    }
    await sleep(300);
  }
  throw new Error(`No visible ${Array.isArray(role) ? role.join('/') : role} named ${name}${last ? ` (${last})` : ''}`);
}

export async function has(page, name, role = 'button') {
  return Boolean(await visible(page.getByRole(role, { name }), { enabled: true }));
}

/** Clicks a control by its visible text (labels of hidden radio inputs, cards). */
export async function tapText(page, text, { exact = true, wait = 400 } = {}) {
  const el = await visible(page.getByText(text, { exact }));
  if (!el) throw new Error(`No visible text ${text}`);
  await el.click({ timeout: 5000 }).catch(() => el.evaluate((node) => node.click()));
  await sleep(wait);
}

export async function waitText(page, re, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let t = '';
  while (Date.now() < deadline) {
    t = await bodyText(page);
    if (re.test(t)) return t;
    await sleep(400);
  }
  throw new Error(`Timed out waiting for ${re} (screen shows: ${t.slice(0, 300)})`);
}

/**
 * Answers whatever is on screen without submitting: picks the first option of every unanswered radio group, ticks
 * one box of every checkbox group, types into empty text boxes and chooses in empty selects. Done with DOM events
 * (fast on a slow emulator); React sees them as real input. Returns how many controls were answered.
 */
export async function fillVisible(page, { text = 'test', textarea } = {}) {
  return page.evaluate(
    ({ text, textarea }) => {
      const shown = (el) => {
        if (!(el instanceof HTMLElement)) return false;
        const target = el.closest('label') ?? el;
        const r = target.getBoundingClientRect();
        const s = getComputedStyle(target);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      let n = 0;
      const setValue = (el, v) => {
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const main = document.querySelector('main') ?? document.body;
      // Native radio inputs, grouped by name (often visually hidden behind a label card).
      const byName = new Map();
      for (const r of main.querySelectorAll('input[type=radio]:not([disabled])')) {
        if (!byName.has(r.name)) byName.set(r.name, []);
        byName.get(r.name).push(r);
      }
      for (const group of byName.values()) {
        if (group.some((r) => r.checked)) continue;
        const pick = group[Math.min(1, group.length - 1)];
        (pick.closest('label') ?? pick).click();
        n += 1;
      }
      // ARIA radio groups (option cards, TRUE/FALSE/NOT GIVEN), but never the Passage/Questions view switch.
      for (const g of main.querySelectorAll('[role=radiogroup]')) {
        const radios = [...g.querySelectorAll('[role=radio]')].filter((r) => shown(r) && !r.hasAttribute('disabled') && r.getAttribute('aria-disabled') !== 'true');
        if (!radios.length) continue;
        if (radios.some((r) => /^(Passage|Questions|Text|Both)$/i.test((r.textContent ?? '').trim()))) continue;
        if (radios.some((r) => r.getAttribute('aria-checked') === 'true')) continue;
        radios[0].click();
        n += 1;
      }
      // Loose ARIA radios with no group.
      const loose = [...main.querySelectorAll('[role=radio]')].filter((r) => !r.closest('[role=radiogroup]') && shown(r) && !/^(Passage|Questions)$/i.test((r.textContent ?? '').trim()));
      if (loose.length && !loose.some((r) => r.getAttribute('aria-checked') === 'true')) {
        loose[0].click();
        n += 1;
      }
      // Checkboxes (choose TWO / THREE): tick the first ones of each group up to two.
      const boxes = [...main.querySelectorAll('input[type=checkbox]:not([disabled]), [role=checkbox]:not([aria-disabled=true])')].filter(shown);
      const groups = new Map();
      for (const b of boxes) {
        const key = b.closest('fieldset, [role=group]') ?? main;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(b);
      }
      for (const list of groups.values()) {
        const ticked = list.filter((b) => b.checked || b.getAttribute('aria-checked') === 'true').length;
        for (const b of list.slice(0, Math.max(0, 2 - ticked))) {
          (b instanceof HTMLInputElement ? b.closest('label') ?? b : b).click();
          n += 1;
        }
      }
      // Text boxes and text areas.
      for (const el of main.querySelectorAll('input:not([type]), input[type=text], input[type=search], textarea')) {
        if (!shown(el) || el.readOnly || el.disabled || el.value) continue;
        if (/search/i.test(el.getAttribute('aria-label') ?? '') || el.type === 'search') continue;
        setValue(el, el instanceof HTMLTextAreaElement && textarea ? textarea : text);
        n += 1;
      }
      for (const s of main.querySelectorAll('select:not([disabled])')) {
        if (!shown(s) || s.value) continue;
        const opt = [...s.options].find((o) => o.value);
        if (!opt) continue;
        s.value = opt.value;
        s.dispatchEvent(new Event('change', { bubbles: true }));
        n += 1;
      }
      return n;
    },
    { text, textarea },
  );
}

/** Matching questions open a picker: answer each "no answer yet" slot with the first option. */
export async function answerPickers(page, max = 12) {
  let n = 0;
  for (let i = 0; i < max; i += 1) {
    const slot = await visible(page.getByRole('button', { name: /no answer yet/i }), { enabled: true });
    if (!slot) break;
    await slot.scrollIntoViewIfNeeded().catch(() => undefined);
    await slot.click({ timeout: 5000 }).catch(() => slot.evaluate((el) => el.click(), undefined, { timeout: 5000 }).catch(() => undefined));
    await sleep(350);
    // A different option for each slot: in matching, picking one already used moves it from the other slot.
    const options = page.getByRole('option');
    const count = await options.count().catch(() => 0);
    let option = null;
    for (let k = 0; k < count && !option; k += 1) {
      const el = options.nth((n + k) % count);
      if ((await el.isVisible().catch(() => false)) && (await el.isEnabled().catch(() => false))) option = el;
    }
    if (!option) {
      await page.keyboard.press('Escape').catch(() => undefined);
      break;
    }
    await option.click({ timeout: 5000 }).catch(() => option.evaluate((el) => el.click(), undefined, { timeout: 5000 }).catch(() => undefined));
    await sleep(350);
    n += 1;
  }
  return n;
}

/** "Match the pairs" boards: taps each unpaired left card, then an unpaired right card. */
export async function answerMatchPairs(page) {
  const board = page.getByRole('group', { name: 'Match the pairs' });
  if (!(await board.count().catch(() => 0))) return 0;
  let n = 0;
  for (let i = 0; i < 10; i += 1) {
    const left = await visible(board.getByRole('group', { name: 'Left column' }).getByRole('button', { pressed: false }), { enabled: true });
    if (!left) break;
    await left.click({ timeout: 5000 }).catch(() => left.evaluate((el) => el.click(), undefined, { timeout: 5000 }).catch(() => undefined));
    await sleep(300);
    const right = await visible(board.getByRole('group', { name: 'Right column' }).getByRole('button', { pressed: false }), { enabled: true });
    if (!right) break;
    await right.click({ timeout: 5000 }).catch(() => right.evaluate((el) => el.click(), undefined, { timeout: 5000 }).catch(() => undefined));
    await sleep(400);
    n += 1;
  }
  return n;
}

/**
 * Runs a one-question-at-a-time exercise (ExerciseRunner, placement parts, games with Check buttons): answer, Check,
 * Continue, until `stop` matches the screen or nothing can be pressed.
 */
export async function exerciseLoop(page, { stop, max = 40, advance = /^(Check|Check answers?|Submit|Continue|Next|Next question|Finish|See (my )?results?|Done|Save and continue|Got it|Let's go)\b/i } = {}) {
  const log = [];
  let idle = 0;
  for (let i = 0; i < max; i += 1) {
    await dismissCelebrations(page);
    const t = await bodyText(page);
    if (stop && stop.test(t)) {
      log.push('stop');
      break;
    }
    await fillVisible(page);
    await answerPickers(page, 4);
    await answerMatchPairs(page);
    await sleep(150);
    const b = await visible(page.getByRole('button', { name: advance }), { enabled: true });
    if (b) {
      idle = 0;
      log.push((await b.innerText().catch(() => '?')).trim().split('\n')[0]);
      await b.click({ timeout: 5000 }).catch(() => b.evaluate((el) => el.click(), undefined, { timeout: 5000 }).catch(() => undefined));
      await sleep(450);
      continue;
    }
    const skip = await visible(page.getByRole('button', { name: /^Skip$/ }), { enabled: true });
    if (skip) {
      idle = 0;
      log.push('Skip');
      await skip.click({ timeout: 5000 }).catch(() => skip.evaluate((el) => el.click(), undefined, { timeout: 5000 }).catch(() => undefined));
      await sleep(400);
      continue;
    }
    // A countdown ("3, 2, 1, Tap to skip") or a slow transition: tap through it, or wait a moment and look again.
    const countdown = await visible(page.getByText(/^Tap to skip$/));
    if (countdown) {
      await countdown.click({ timeout: 3000 }).catch(() => undefined);
      await sleep(800);
      continue;
    }
    idle += 1;
    if (idle <= 3) {
      await sleep(1200);
      continue;
    }
    log.push('nothing to press');
    break;
  }
  return log;
}

/** Watches speech and media playback inside the page, so a check can tell whether sound really played. */
export async function installSoundSpy(page) {
  return page.evaluate(() => {
    const w = window;
    if (!w.__c9spy) {
      w.__c9spy = { speak: 0, start: 0, end: 0, error: [], media: [], mediaPlaying: 0, mediaTime: 0 };
      const spy = w.__c9spy;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...args) {
        spy.media.push(`play() ${this.currentSrc?.slice(-60) || this.src?.slice(-60) || ''}`);
        spy.media = spy.media.slice(-30);
        if (!this.__c9) {
          // `new Audio()` is not in the document, so its events never reach the listeners above.
          this.__c9 = true;
          this.addEventListener('playing', () => { spy.mediaPlaying += 1; });
          this.addEventListener('timeupdate', () => { spy.mediaTime = Math.max(spy.mediaTime, this.currentTime ?? 0); spy.mediaTotal = (spy.mediaTotal ?? 0) + 0; });
          this.addEventListener('ended', () => { spy.mediaEnded = (spy.mediaEnded ?? 0) + 1; });
          this.addEventListener('error', () => spy.media.push(`error ${this.error?.code ?? ''} ${this.error?.message ?? ''} ${this.currentSrc?.slice(-60) ?? ''}`));
        }
        const p = play.apply(this, args);
        p?.catch?.((err) => spy.media.push(`play rejected: ${err?.name} ${err?.message}`));
        return p;
      };
    }
    const spy = w.__c9spy;
    const s = w.speechSynthesis;
    if (s && !s.__c9wrapped) {
      const speak = s.speak.bind(s);
      s.speak = (u) => {
        spy.speak += 1;
        const { onstart, onend, onerror } = u;
        u.onstart = (e) => { spy.start += 1; onstart?.call(u, e); };
        u.onend = (e) => { spy.end += 1; onend?.call(u, e); };
        u.onerror = (e) => { spy.error.push(String(e?.error ?? e?.detail ?? 'error')); onerror?.call(u, e); };
        return speak(u);
      };
      s.__c9wrapped = true;
    }
    return Boolean(s);
  });
}

export async function readSoundSpy(page) {
  return page.evaluate(() => ({ ...(window.__c9spy ?? {}) })).catch(() => ({}));
}

export function slug(s) {
  return String(s).replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'home';
}

export function mkdirp(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function repoPath(...parts) {
  return path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', ...parts);
}
