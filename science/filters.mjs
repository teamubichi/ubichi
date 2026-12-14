import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { StaticNetFilteringEngine } from './vendor/ublock-engine.js';
const engine = await StaticNetFilteringEngine.create();
try {
  const lists = await Promise.all(['easylist', 'easyprivacy'].map(async name => ({ name, raw: await readFile(new URL(`./vendor/ublock/${name}.txt`, import.meta.url), 'utf8') })));
  await engine.useLists(lists);
  await writeFile(new URL('./vendor/study-filters.bin', import.meta.url), gzipSync(await engine.serialize(), { level: 9 }));
} finally { await StaticNetFilteringEngine.release(); }
