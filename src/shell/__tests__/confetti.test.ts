import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const lib = vi.hoisted(() => {
  const shoot = Object.assign(vi.fn(() => Promise.resolve()), { reset: vi.fn() });
  return { shoot, create: vi.fn(() => shoot) };
});
vi.mock('canvas-confetti', () => ({ default: { create: lib.create } }));

// A fresh copy of the module for each test: it keeps its canvas in module state.
async function load() {
  vi.resetModules();
  return import('../celebrations/confetti');
}

beforeEach(() => {
  lib.create.mockClear();
  lib.shoot.mockClear();
  lib.shoot.reset.mockClear();
});

afterEach(() => {
  document.querySelectorAll('canvas[data-c9-confetti]').forEach((node) => node.remove());
  vi.restoreAllMocks();
});

describe('confetti', () => {
  it('sets up one canvas even when bursts arrive together', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
    const { burst, clearConfetti } = await load();
    await Promise.all([burst('big'), burst('small'), burst('medium')]);
    expect(document.querySelectorAll('canvas[data-c9-confetti]')).toHaveLength(1);
    expect(lib.create).toHaveBeenCalledTimes(1);
    expect(lib.shoot).toHaveBeenCalled();
    clearConfetti();
    expect(lib.shoot.reset).toHaveBeenCalled();
  });

  it('does nothing, quietly, where canvas is blocked', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { burst, clearConfetti } = await load();
    await expect(burst('big')).resolves.toBeUndefined();
    expect(document.querySelectorAll('canvas[data-c9-confetti]')).toHaveLength(0);
    expect(lib.create).not.toHaveBeenCalled();
    expect(() => clearConfetti()).not.toThrow();
  });
});
