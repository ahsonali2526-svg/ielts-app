import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KIND_FOLDER } from './schema';
import { validateContent } from './validate';

/** Every content file in the bank must pass structural and semantic validation. */
const dataDir = join(__dirname, 'data');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

describe('content bank', () => {
  const files = walk(dataDir);
  it('has content', () => {
    expect(files.length).toBeGreaterThan(0);
  });
  it.each(files.map((f) => [f.slice(dataDir.length + 1), f]))('%s is valid', (_rel, file) => {
    const res = validateContent(JSON.parse(readFileSync(file, 'utf8')), basename(file, '.json'));
    expect(res.errors).toEqual([]);
    expect(res.kind && KIND_FOLDER[res.kind]).toBe(basename(dirname(file)));
  });
});
