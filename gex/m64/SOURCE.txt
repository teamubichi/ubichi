Memory64 Wine runtime
=====================

Source release: https://github.com/HeyPuter/wine-demo/releases/tag/site-2026-11-23
Release archive SHA-256: 2fed63e255240331a2fe1506bb2b05a3e6a658d0d8da1e83989d3a188462595e

The archive checksum was verified before extracting this directory. Installer
downloads, promotional icons, and the upstream launcher were not included.

Versions reported by the release:

- Wine Demo: https://github.com/HeyPuter/wine-demo/tree/487b41c
- GEX: https://github.com/HeyPuter/gex/tree/6ad5ad1d
- Wine: https://github.com/MercuryWorkshop/wine-wasm/tree/b84976f66f7
- Guest bundle build: 7d49f9e10d4e

The matched runtime, Wine prefix, and 748 memory64 modules are kept together.
Existing `../w64` prefixes are not opened with this build. See `rt/LICENSE`,
`rt/NOTICE`, `rt/THIRD-PARTY`, and `credits.html` for upstream notices.

Local integration changes:

- `site/windemo.mjs`: accepts object environments, a memory64 system option,
  a translation cache name, additional tar layers/xattrs, explicit executable
  and working directory, and hooks before boot and before launching Wine.
  Persistent stores use a 32 MiB filesystem cache.
- `project/build/web/rest-frames/`: one compressed frame per file, below
  3.5 MiB each. Original frame offsets and hashes are retained. The earlier
  16 MiB `rest-parts/` remain temporarily for already-running players.
- `site/lazy-source.mjs`: reads the individually stored frames (including the earlier split-file layout);
  `nt.json` names the part size and directory.
- `rt/worker-ubichi-m64-r1.mjs`: forwards worker warnings and errors to the
  owning player's existing diagnostic handler, keeping the original console output.
  `rt/runtime-DTcSQ82e.mjs` uses this new worker filename so the runtime's
  persistent worker-source cache cannot reuse the earlier unmodified worker.
  The original filename remains available for pages already running.

The executable's virtual permissions and Z: drive are initialized by
`../player64.js`. Only the game requests memory64; helper processes keep their compact layout.
Program files are mounted read-only from the chosen
browser file handles; the new prefix holds settings and saves. No game files
or binaries are bundled in this directory.
