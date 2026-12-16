import { defineRoutePluginConfig } from '@binaryfrost/snowcms/server';
import testRoutes from './test-plugin-routes';

export default defineRoutePluginConfig({
  plugins: [
    testRoutes
  ]
});
