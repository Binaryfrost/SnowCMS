import { defineInputPluginConfig } from '@binaryfrost/snowcms';
import testPluginAlert from './test-plugin-alert';
import testPluginJson from './test-plugin-json';

export default defineInputPluginConfig({
  plugins: [
    testPluginAlert,
    testPluginJson
  ]
});
