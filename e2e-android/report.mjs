/**
 * Writes the Markdown report and results.json of one run of the checks, or of several groups merged into one.
 */
import fs from 'node:fs';
import path from 'node:path';

export function md(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/**
 * @param {string} out folder for report.md and results.json
 * @param {{ mode: string, sha: string, group?: string, groups?: object[], results: object[], facts: object, ms: number }} run
 */
export function writeReport(out, { mode, sha, group = '', groups = [], results, facts, ms }) {
  const icon = { pass: 'PASS', fail: '**FAIL**', skip: 'skip' };
  const failed = results.filter((r) => r.status === 'fail');
  const lines = [];
  lines.push(`# Android checks: ${failed.length ? `${failed.length} of ${results.length} checks failed` : 'all checks passed'}`);
  lines.push('');
  lines.push(`Mode: ${mode}. Commit: ${sha}.${group ? ` Group: ${group}.` : ''} Run time: ${Math.round(ms / 60000)} min. Generated ${new Date().toISOString()}.`);
  lines.push('');
  if (groups.length) {
    lines.push('Each group ran on its own fresh emulator:');
    lines.push('');
    for (const g of groups) lines.push(`- ${g.group}: ${g.checks} checks, ${Math.round(g.ms / 60000)} min${g.note ? `. ${g.note}` : ''}`);
    lines.push('');
  }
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
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'report.md'), `${lines.join('\n')}\n`);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ mode, sha, group, ms, facts, results }, null, 2));
  console.log(`Report: ${path.join(out, 'report.md')}`);
  return failed.length;
}
