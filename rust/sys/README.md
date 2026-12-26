# ubichi emulator engine

Builds `math/sys/ubichi_emu.wasm`. No threads or SharedArrayBuffer.

1. Clone https://github.com/jsgroth/jgenesis next to this folder at commit `0c8b052428efc1567d902694ca8e70481edf4bf8`
2. Run `git apply ../emulator/jgenesis.patch` inside it
3. Run `cargo build --release` here (needs the `wasm32-unknown-unknown` target)

GPL-3.0, like jgenesis. The Game Boy Advance BIOS is the MIT-licensed Cult of GBA replacement.
