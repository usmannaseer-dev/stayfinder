import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    app: 'src/app.ts',
    server: 'src/server.ts',
  },
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  splitting: false,
  sourcemap: true,
  clean: true,
  noExternal: ['@stayfinder/shared'],
});
