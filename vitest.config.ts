import path from 'path';
import { defineConfig } from 'vitest/config';

const root = path.resolve(import.meta.dirname);

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/unit/**/*.test.ts'],
    setupFiles: ['test/unit/setup.ts'],
    clearMocks: true,
    restoreMocks: true,
    typecheck: {
      ignoreSourceErrors: true
    }
  },
  resolve: {
    alias: [
      {
        find: '@binaryfrost/snowcms/server/services',
        replacement: path.join(root, 'src/lib/services.ts')
      },
      {
        find: '@binaryfrost/snowcms/server/models',
        replacement: path.join(root, 'src/lib/models.ts')
      },
      {
        find: '@binaryfrost/snowcms/server/providers',
        replacement: path.join(root, 'src/lib/providers.ts')
      },
      {
        find: '@binaryfrost/snowcms/server/repositories',
        replacement: path.join(root, 'src/lib/repositories.ts')
      },
      {
        find: '@binaryfrost/snowcms/server',
        replacement: path.join(root, 'src/lib/server.ts')
      },
      {
        find: '@binaryfrost/snowcms-client',
        replacement: path.join(root, 'src/lib/client')
      },
      {
        find: '@binaryfrost/snowcms',
        replacement: path.join(root, 'src/lib/index.ts')
      }
    ]
  }
});
