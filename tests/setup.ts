// Vitest setup (jsdom). Keep tiny: individual tests add their own mocks.
import { afterEach } from 'vitest';

afterEach(() => {
  try {
    window.localStorage.clear();
  } catch {
    /* storage may be unavailable in some environments */
  }
});
