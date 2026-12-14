import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [resolve(root, 'library.js')],
  outfile: resolve(root, '../js/vendor/controls.js'),
  bundle: true,
  minify: true,
  supported: { 'template-literal': false },
  legalComments: 'none',
  format: 'esm',
  define: { 'process.env.NODE_ENV': '"production"' },
  conditions: ['svelte', 'browser'],
  plugins: [{
    name: 'svelte',
    setup(plugin) {
      plugin.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
        let source = await readFile(path, 'utf8');
        source = source.replace(/--translucent\((var\([^)]*\)),\s*([\d.]+)\)/g, (_, color, alpha) => `color-mix(in srgb, ${color} ${Number(alpha) * 100}%, transparent)`);
        const result = compile(source, { filename: path, generate: 'client', css: 'injected', dev: false });
        return { contents: result.js.code, resolveDir: dirname(path) };
      });
    },
  }],
});
