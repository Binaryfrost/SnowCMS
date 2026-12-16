import { defineHookPluginConfig } from '@binaryfrost/snowcms/server';
import testHooks from './test-plugin-hooks';

export default defineHookPluginConfig({
  plugins: [
    testHooks
  ]
});
