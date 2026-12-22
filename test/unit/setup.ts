import { afterEach, vi } from 'vitest';
import { HookRegistry } from '../../src/server/plugins/hooks';

afterEach(() => {
  HookRegistry.clear();
  vi.unstubAllGlobals();
});
