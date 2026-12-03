/**
 * Validate content JSON files.
 *
 *   npm run content:validate                       -> every file under src/content/data
 *   npm run content:validate -- path/to/file.json  -> just these files (use this while writing content)
 *
 * Exit code 1 when any file has errors. Warnings do not fail, but fix them when you can.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIND_FOLDER } from '../src/content/schema';
import { validateContent } from '../src/content/validate';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/content/data');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const quiet = process.argv.includes('--quiet');
const files = args.length ? args.map((a) => resolve(process.cwd(), a)) : walk(dataDir);

let failed = 0;
let warned = 0;
for (const file of files) {
  const rel = relative(root, file);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    failed += 1;
    console.log(`\n✗ ${rel}\n  not valid JSON: ${(e as Error).message}`);
    continue;
  }
  const res = validateContent(raw, basename(file, '.json'));
  if (res.ok && res.kind) {
    const folder = basename(dirname(file));
    if (file.startsWith(dataDir) && folder !== KIND_FOLDER[res.kind]) {
      res.ok = false;
      res.errors.push(`kind "${res.kind}" belongs in src/content/data/${KIND_FOLDER[res.kind]}/, not ${folder}/`);
    }
  }
  const stats = Object.entries(res.stats).map(([k, v]) => `${k}=${v}`).join('  ');
  if (!res.ok) {
    failed += 1;
    console.log(`\n✗ ${rel}  [${res.kind ?? 'unknown kind'}]  ${stats}`);
    for (const e of res.errors) console.log(`  ERROR  ${e}`);
    for (const w of res.warnings) console.log(`  warn   ${w}`);
  } else if (res.warnings.length) {
    warned += 1;
    console.log(`\n⚠ ${rel}  [${res.kind}]  ${stats}`);
    for (const w of res.warnings) console.log(`  warn   ${w}`);
  } else if (!quiet) {
    console.log(`✓ ${rel}  [${res.kind}]  ${stats}`);
  }
}

console.log(`\n${files.length} file(s): ${files.length - failed} valid, ${failed} with errors, ${warned} with warnings only.`);
process.exit(failed ? 1 : 0);
