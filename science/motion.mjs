import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [resolve(root, 'motion.js')],
  outfile: resolve(root, '../js/vendor/effects.js'),
  bundle: true,
  minify: true,
  supported: { 'template-literal': false },
  legalComments: 'none',
  format: 'esm',
  plugins: [{
    name: 'material-layer',
    setup(plugin) {
      plugin.onLoad({ filter: /m3-svelte\/package\/etc\/layer\.js$/ }, async ({ path }) => {
        let source = await readFile(path, 'utf8');
        source = source.replace('if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)', 'if (document.documentElement.classList.contains("reduce-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches)');
        source = source.replace('fade.beginElement();', 'fade.beginElement?.();');
        source = source.replace(/    const ua = navigator.userAgent;[\s\S]*?(?=    node.appendChild\(svg\);)/, '');
        source = source.replaceAll('800', '240');
        source = source.replace('document.addEventListener("dragend", cancelPointerRipples);', 'document.addEventListener("dragend", cancelPointerRipples);\n    document.addEventListener("pointercancel", cancelPointerRipples);\n    window.addEventListener("blur", cancelPointerRipples);');
        source += '\nexport function cancelRipples() { for (const cancel of [...activePointerRipples, ...activeKeyboardRipples]) cancel(); activePointerRipples.length = 0; activeKeyboardRipples.length = 0; }';
        return { contents: source, resolveDir: dirname(path) };
      });
      plugin.onLoad({ filter: /m3-svelte\/package\/misc\/animation\.js$/ }, async ({ path }) => ({
        contents: (await readFile(path, 'utf8')).replace('document.body.removeChild(container.e);', 'container.e.remove();'),
        resolveDir: dirname(path),
      }));
    },
  }],
});
