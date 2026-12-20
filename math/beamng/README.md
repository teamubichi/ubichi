# BeamNG in Ubichi

## Single-file launcher

Open Ubichi and select BeamNG.drive, or append `?game=beamng` to the launcher URL. The single-file player reads the game directory from the catalog and uses the same asset root as the other games. A downloaded launcher needs network access to the published repository files.

The launcher loads `js/threadless.js` in Memory64 mode inside the existing player. WebAssembly JSPI suspends guest calls for file reads, host commands and atomic waits. Guest tasks run cooperatively in one document. The engine still uses a fixed 8.02 GiB WebAssembly memory with shared semantics, which stays within the document. This mode requires WebGPU, Memory64, JSPI and Atomics.waitAsync. No game worker or service worker is needed in single-file mode.

The wait adapter targets the shipped core and JIT binaries. Recheck wait sites and run the Freeroam test after changing either module. A working menu alone does not establish that physics, audio or all maps work.

## Local installation

The installation was moved into `math/beamng` and registered in Ubichi's `json/math.json`. Ubichi loads play.html inside its existing player iframe. Its WebAssembly modules and 20 MB asset parts remain alongside it. Your supplied icon and card are `cover.webp` and `card.webp`. The entry page includes Ubichi's existing analytics script, which skips localhost.

The main-menu Quit tile now reads `ubichi` and has no click action. Engine quit commands from the UI are also ignored. The UI applies Low once when the main menu first opens. The graphics menu displayed Low for textures, lighting, shaders and post-processing. Grass density is zero and the decal limit is 500. These changes passed JavaScript syntax and HTTP route checks, and Brave displayed the Ubichi tile. Cliff, Gridmap v2 and Small Island reached driving with visible terrain. The first Cliff test showed cyan water and a black horizon before the water shader change.

On localhost static servers such as Python on port 8000, launch from Ubichi. The site may reload once to enable isolation. A service worker scoped to math/beamng streams the split files and decodes Brotli locally. The game uses its canvas directly and retains its built-in local menu frames.

The asset download is resumable with `pwsh -File download.ps1`. It checks SHA-256 before accepting each asset. The original download needs approximately 25 GB before compression. The current installation uses approximately 9.99 GB after lossless compression, excluding the removed template map.

Serve the Ubichi root on HTTPS or localhost and choose Games → BeamNG.drive. The player uses math/beamng/play.html on the same origin. No separate game server is required. The local menu documents use the same origin so the browser can route their requests through the game service worker.

Memory adjustments enable critical mode, reduce the VFS cache to 16 MiB, limit read concurrency to two, limit read-ahead to one block, and stream WebAssembly compilation to reduce startup copies. The runtime still requires its original 8.02 GiB virtual memory allocation.

The installation contains 2581 manifest entries and 2539 unique assets. Menu previews were extracted from the local archives.

The complete installation reaches the main menu and renders a truck with a live driving HUD in freeroam. The graphics worker produced a black canvas, so the main-thread renderer is now the default. The tested map displayed color artifacts. Small Island peaked at about 3.85 GB resident memory in the test renderer. Offline gameplay has not been verified.

Files larger than 100,000,000 bytes have been split into parts of at most 20,000,000 bytes. `parts-index.json` records the original sizes and SHA-256 hashes. The server streams requested byte ranges across these parts without reassembling archives in memory. All 61 remaining split files passed HTTP checks across part boundaries and at their final bytes. `node check-parts.cjs` repeats those checks while the server is running.

Parts now use Brotli compression when it saves at least 2%. `compress-parts.cjs` verifies a decompressed SHA-256 before replacing an original part. The server serializes decompression and caches at most two decoded parts, approximately 40 MB. Compression changes storage size without removing content or changing the bytes supplied to the engine.

Executable loading now reads its 4 MiB blocks sequentially to reduce temporary memory peaks. A strict 2 GB physical RAM limit cannot be guaranteed by this host because the supplied compiled engine uses a fixed 8.02 GiB virtual memory layout.

Map and options routes now override the native gameplay input state so the canvas cannot intercept menu clicks. Low-memory terrain atlases use 512-pixel slices with 64 layers instead of 1024-pixel slices with 16 layers. This preserves the previous maximum atlas memory budget while allowing more terrain textures.

The water shader uses the horizon factor and camera height. Cliff rendered with blue water and a visible horizon. Renderer working set peaked at 2.86 GB on Cliff and 5.62 GB on East Coast USA in separate tests. These measurements exclude other browser processes and the GPU. The 3 GB goal remains unmet.

For shader diagnosis, `?render_diagnostics=1` records missing named shader families to `render-diagnostics.jsonl` on the local server. Missing families previously selected the generic shader silently. This diagnostic does not establish that a missing shader family is the terrain fault. The current upstream renderer still uses the same shader-family fallback and does not include a directly applicable terrain fix found during comparison.
