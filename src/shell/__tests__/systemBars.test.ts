import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: false, setStyle: vi.fn(() => Promise.resolve()) }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => native.on },
  SystemBars: { setStyle: native.setStyle },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' },
}));

import { syncSystemBars } from '../systemBars';

beforeEach(() => {
  native.on = false;
  native.setStyle.mockClear();
});

describe('syncSystemBars', () => {
  it('leaves the browser alone', () => {
    syncSystemBars('dark');
    expect(native.setStyle).not.toHaveBeenCalled();
  });

  it('gives the Android app light icons on the dark theme and dark icons on the light one', () => {
    native.on = true;
    syncSystemBars('dark');
    syncSystemBars('light');
    expect(native.setStyle.mock.calls).toEqual([[{ style: 'DARK' }], [{ style: 'LIGHT' }]]);
  });

  it('never throws when the plugin refuses', () => {
    native.on = true;
    native.setStyle.mockImplementationOnce(() => Promise.reject(new Error('not implemented')));
    expect(() => syncSystemBars('light')).not.toThrow();
  });
});
