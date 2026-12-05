#!/usr/bin/env node
/**
 * Merges the results of the check groups (each run on its own emulator) into one report, in the order the checks
 * are listed, with every group's screenshots in one folder.
 *
 *   node e2e-android/merge.mjs --out out/android-checks groups/a groups/b ...
 *
 * A group folder holds results.json, report.md and shots/ from run.mjs. A group that left no results (its job did
 * not get that far) shows up as failed checks, so nothing goes missing silently. Exit code 1 when any check failed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { checks } from './checks.mjs';
import { writeReport } from './report.mjs';

const argv = process.argv.slice(2);
const outAt = argv.indexOf('--out');
const OUT = path.resolve(outAt >= 0 ? argv[outAt + 1] : 'out/android-checks');
const dirs = argv.filter((a, i) => !a.startsWith('--') && i !== outAt + 1);
const ONLY = (process.env.ONLY || '').split(',').map((x) => x.trim()).filter(Boolean);
// The checks each group was asked to run: CHECK_GROUPS='a=device,first-launch;b=listening,...'
const planned = Object.fromEntries(
  (process.env.CHECK_GROUPS || '')
    .split(';')
    .filter(Boolean)
    .map((g) => {
      const [name, ids] = g.split('=');
      return [name.trim(), ids.split(',').map((x) => x.trim()).filter((x) => x && (!ONLY.length || ONLY.includes(x)))];
    }),
);

fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
const byId = new Map();
const facts = {};
const groups = [];
let ms = 0;

for (const dir of dirs) {
  const name = path.basename(dir).replace(/^android-checks-/, '');
  const file = path.join(dir, 'results.json');
  if (!fs.existsSync(file)) {
    if (name in planned && !planned[name].length) continue;
    groups.push({ group: name, checks: 0, ms: 0, note: 'No results: the job stopped before writing them' });
    continue;
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const note = fs.existsSync(path.join(dir, 'retried')) ? 'Run a second time on a new emulator after the first one stopped' : '';
  groups.push({ group: name, checks: data.results.length, ms: data.ms ?? 0, note });
  ms = Math.max(ms, data.ms ?? 0);
  for (const r of data.results) byId.set(r.id, { ...r, notes: [...r.notes, `Group: ${name}`] });
  for (const [k, v] of Object.entries(data.facts ?? {})) {
    const key = k in facts && facts[k] !== v ? `${k} (${name})` : k;
    if (/Emulator lost|Time limit/.test(k)) facts[`${k} (${name})`] = v;
    else facts[key] = v;
  }
  const shots = path.join(dir, 'shots');
  if (fs.existsSync(shots)) for (const f of fs.readdirSync(shots)) fs.copyFileSync(path.join(shots, f), path.join(OUT, 'shots', f));
}

// Checks a group was meant to run but never reported (its emulator job failed early).
for (const [name, ids] of Object.entries(planned)) {
  for (const id of ids) {
    if (byId.has(id)) continue;
    const check = checks.find((c) => c.id === id);
    byId.set(id, { id, title: check?.title ?? id, status: 'fail', ms: 0, notes: [`Group: ${name}`], problems: [`Not run: group ${name} left no result for it`], pageErrors: [], consoleErrors: [], shots: [] });
  }
}

const order = checks.map((c) => c.id);
const results = [...byId.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
const failed = writeReport(OUT, { mode: 'android', sha: process.env.CHECK_SHA || 'unknown', groups, results, facts, ms });
console.log(`${results.length} checks: ${results.filter((r) => r.status === 'pass').length} passed, ${failed} failed, ${results.filter((r) => r.status === 'skip').length} skipped.`);
fs.writeFileSync(path.join(OUT, 'exit-code'), failed ? '1\n' : '0\n');
