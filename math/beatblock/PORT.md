# Beatblock

Added locally to Ubichi using the optimized source-based browser port. The original Lua game draws the port credit inside its menu and credits screen.

The game archive and WebAssembly runtime are stored in 10 numbered BIN parts, each at most 20,000,000 bytes. pack.json records virtual file offsets and SHA-256 hashes. pack.js connects the virtual files to the existing BIN reader and reports progress to the custom Ubichi loader. No separate game.love or WASM payload must be uploaded.

The game is the first entry in json/math.json. Its icon and card are the owner-supplied beatblock.png and beatblockcard.png, copied without modification. The artwork is registered in the artwork and offline catalogs.

A local Brave check rendered the actual menu from the BIN files at about 60 FPS. The Ubichi single-file launcher path also loaded the game from a file-URL harness with its asset base directed to the local test server. The single-file launcher continues to fetch the BIN files; it does not embed the entire game into ubichi.html. Full-game and physical-phone verification remain outside this import.

No publishing, staging, commit or push was performed.
