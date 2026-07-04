# Mushroom-Seeker 🍄🚀

A blazing-fast, lightweight command-line tool to find the largest Mushroom Island in a Minecraft world from a seed.

Optimized with a custom C-native WebAssembly scanner (`api_fast.wasm`) leveraging `cubiomes`, bypassing the Node.js event loop for maximum performance.

## Features
- **Ludicrous Speed**: Uses native WebAssembly code to scan up to 30,000,000 blocks in seconds.
- **Adaptive Grid Scanning**: Skips non-ocean sectors automatically to minimize CPU usage.
- **Minimal Resource Footprint**: Runs asynchronously, yielding back to the system so it won't lag your machine.
- **ASCII Map Visualization**: Real-time terminal progress representation.

## Usage
Run the tool using:
```bash
node find-island.cjs --seed <SEED> --radius <RADIUS> --version <MC_VERSION>
```

For a 30M radius border scan:
```bash
node find-island.cjs --seed -1042403899 --radius 30000000
```
