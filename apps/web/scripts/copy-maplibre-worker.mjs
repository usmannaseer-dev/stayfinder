/**
 * Copies MapLibre GL JS v6's self-contained ES module worker to `public/maplibre/`
 * before dev/build so Next.js 16 Turbopack/Vercel serves it cleanly from the same origin
 * with zero worker-loading or CSP errors.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve('maplibre-gl/package.json'));
const src = path.join(pkgDir, 'dist', 'maplibre-gl-worker.mjs');
const destDir = path.resolve(process.cwd(), 'public', 'maplibre');
const dest = path.join(destDir, 'maplibre-gl-worker.mjs');

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log(`Copied MapLibre worker -> ${path.relative(process.cwd(), dest)}`);
