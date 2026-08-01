import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Unit + integration tests. Default environment is `node` (engine + server);
// component tests opt into jsdom with a `// @vitest-environment jsdom` pragma.
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/__tests__/**',
        'src/test/**',
        'src/**/*.d.ts',
        'src/client/main.tsx',
        'src/client/App.tsx',
        'src/client/store/store.ts',
        'src/client/vite-env.d.ts',
        'src/server/index.ts',
        'src/shared/protocol.ts',
        'src/client/config.ts',
      ],
      // Subject requirement: >=70% statements/functions/lines, >=50% branches.
      thresholds: {
        statements: 70,
        functions: 70,
        lines: 70,
        branches: 50,
      },
    },
  },
});
