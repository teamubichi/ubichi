import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [`${root}/entry.js`],
  outfile: `${root}/toolbar.js`,
  bundle: true,
  minify: true,
  supported: { 'template-literal': false },
  format: 'esm',
  legalComments: 'none',
  conditions: ['browser'],
  plugins: [{
    name: 'svelte',
    setup(plugin) {
      plugin.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
        const source = await readFile(path, 'utf8');
        const result = compile(source, { filename: path, generate: 'client', css: 'injected', dev: false });
        return { contents: result.js.code, resolveDir: dirname(path) };
      });
    },
  }],
});
if (!process.argv.includes('--toolbar-only')) await build({
  entryPoints: [`${root}/vendor/ublock/index.js`],
  outfile: `${root}/vendor/ublock-engine.js`,
  bundle: true,
  minify: true,
  format: 'esm',
  legalComments: 'none',
  platform: 'browser',
});
if (!process.argv.includes('--toolbar-only')) await import('./filters.mjs');
if (!process.argv.includes('--toolbar-only')) await import('./motion.mjs');
