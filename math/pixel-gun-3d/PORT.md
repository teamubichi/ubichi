# Pixel Gun 3D

Added locally from the owner's existing Unity web build, preserving its game code, existing in-game credits, save tools and network URL compatibility behavior.

The Unity data, framework, WebAssembly and StreamingAssets configuration are stored in 28 numbered BIN parts, each at most 20,000,000 bytes. pack.json records virtual file offsets and SHA-256 hashes. The existing 19 MiB data fragments were repacked as a contiguous virtual Unity data file. The compressed payloads remain compressed inside the BIN files. pack.js streams them through browser-native gzip decompression, then feeds Unity without its decompression workers.

The game uses Ubichi's custom loader and is listed immediately after Beatblock. Its icon and card are the owner-supplied pg3d.jpg and pg3dcard.jpg, copied without modification and registered in the artwork and offline catalogs.

A bounded local Brave test, with external network connections blocked, rendered the real main menu after the game's own loading scene. This verifies local startup, not online matchmaking, accounts or full gameplay. The existing external backend remains necessary for its online services.

No publishing, staging, commit or push was performed.
