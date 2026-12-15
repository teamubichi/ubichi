import { build } from 'esbuild';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [`${root}/vendor/ublock/index.js`],
  outfile: `${root}/vendor/ublock-engine.js`,
  bundle: true,
  minify: true,
  format: 'esm',
  legalComments: 'none',
  platform: 'browser',
});
await import('./filters.mjs');
await import('./motion.mjs');
