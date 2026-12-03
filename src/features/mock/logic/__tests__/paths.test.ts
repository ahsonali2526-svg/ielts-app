import { describe, expect, it } from 'vitest';
import { resultPath, runnerPath } from '../../paths';

describe('paths', () => {
  it('builds runner and result routes', () => {
    expect(runnerPath('academic-1')).toBe('/mock/academic-1');
    expect(runnerPath('academic-1', 'full')).toBe('/mock/academic-1');
    expect(runnerPath('general-2', 'reading')).toBe('/mock/general-2?scope=reading');
    expect(resultPath('a 1')).toBe('/mock/result/a%201');
  });
});
