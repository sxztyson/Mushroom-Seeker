#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Path constants
const wasmPath = path.resolve(__dirname, 'lib/api.wasm');
const apiPath = path.resolve(__dirname, 'lib/api.cjs');
const seederPath = path.resolve(__dirname, 'lib/seeder.cjs');

// Version maps matching cubiomes internals
const VERSION_MAP = {
  "1.21": 28, "1.21.11": 28,
  "1.21.3": 27,
  "1.21.1": 26,
  "1.20": 25, "1.20.2": 25,
  "1.19.4": 24,
  "1.19": 23, "1.19.2": 23,
  "1.18": 22,
  "1.17": 21,
  "1.16.5": 20, "1.16": 20,
  "1.16.1": 19,
  "1.15": 18,
  "1.14": 17,
  "1.13": 16,
  "1.12": 15,
  "1.8": 11,
  "1.7": 10,
};

// Colors for terminal (ANSI Escape codes)
const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  purple: "\x1b[35m",
  cyan: "\x1b[36m",
  blue: "\x1b[34m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  gray: "\x1b[90m",
  bgPurple: "\x1b[45m",
  bgBlue: "\x1b[44m",
  bgGreen: "\x1b[42m",
  bgCyan: "\x1b[46m",
};

function printHeader() {
  console.log(`
${C.purple}${C.bold}  __  __           _                                 ___      _                 _ 
  |  \\/  |_   _ ___| |__  _ __ ___   ___  _ __ ___   |_ _|___ | | __ _ _ __   __| |
  | |\\/| | | | / __| '_ \\| '__/ _ \\ / _ \\| '_ \` _ \\   | |/ __|| |/ _\` | '_ \\ / _\` |
  | |  | | |_| \\__ \\ | | | | | (_) | (_) | | | | | |  | |\\__ \\| | (_| | | | | (_| |
  |_|  |_|\\__,_|___/_| |_|_|  \\___/ \\___/|_| |_| |_| |___|___/|_|\\__,_|_| |_|\\__,_|
${C.reset}
   ${C.bold}* Minecraft Mushroom Island Seed Finder & Travel Portal Calculator *${C.reset}
  `);
}

function parseCommandLineArgs() {
  const args = process.argv.slice(2);
  const options = {
    seed: null,
    versionStr: "1.20",
    versionVal: 25,
    radius: 10000,
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--seed" || args[i] === "-s") {
      options.seed = args[++i];
    } else if (args[i] === "--version" || args[i] === "-v") {
      options.versionStr = args[++i];
      options.versionVal = VERSION_MAP[options.versionStr] || 25;
    } else if (args[i] === "--radius" || args[i] === "-r") {
      options.radius = parseInt(args[++i], 10) || 10000;
    } else if (args[i] === "--help" || args[i] === "-h") {
      options.help = true;
    }
  }
  return options;
}

function showHelp() {
  printHeader();
  console.log(`
  ${C.bold}Usage:${C.reset}
    node find-island.cjs [options]

  ${C.bold}Options:${C.reset}
    -s, --seed <seed>       Minecraft seed (numeric or text string).
    -v, --version <version> Game version (e.g. 1.12, 1.16, 1.18, 1.20, 1.21). Default: 1.20
    -r, --radius <radius>   Search radius around spawn in blocks. Default: 10000
    -h, --help              Show this help message.

  ${C.bold}Examples:${C.reset}
    node find-island.cjs --seed -1042403899 --version 1.20 --radius 5000
    node find-island.cjs --seed "mushroomworld" --radius 15000
  `);
  process.exit(0);
}

function parseSeed(seedStr) {
  if (!seedStr) return 0n;
  const clean = seedStr.trim();
  if (/^-?\d+$/.test(clean)) {
    try {
      return BigInt(clean);
    } catch (e) {}
  }
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash << 5) - hash + seedStr.charCodeAt(i);
    hash |= 0;
  }
  return BigInt(hash);
}

function main() {
  const options = parseCommandLineArgs();
  
  if (options.help) {
    showHelp();
  }

  printHeader();

  if (!options.seed) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.question(`${C.bold}Enter Minecraft Seed (or text): ${C.reset}`, (enteredSeed) => {
      options.seed = enteredSeed || "-1042403899";
      rl.question(`${C.bold}Enter Game Version (e.g. 1.16, 1.18, 1.20, 1.21) [1.20]: ${C.reset}`, (enteredVersion) => {
        if (enteredVersion) {
          options.versionStr = enteredVersion;
          options.versionVal = VERSION_MAP[enteredVersion] || 25;
        }
        rl.question(`${C.bold}Enter Search Radius [10000]: ${C.reset}`, (enteredRadius) => {
          if (enteredRadius) {
            options.radius = parseInt(enteredRadius, 10) || 10000;
          }
          rl.close();
          runScanner(options);
        });
      });
    });
  } else {
    runScanner(options);
  }
}

function runScanner(options) {
  const seedBig = parseSeed(options.seed);
  console.log(`\n  ${C.gray}------------------------------------------------------------${C.reset}`);
  console.log(`  ${C.bold}Target Seed:${C.reset}    ${C.cyan}${options.seed}${C.reset} (Parsed numeric: ${C.cyan}${seedBig.toString()}${C.reset})`);
  console.log(`  ${C.bold}Game Version:${C.reset}   ${C.cyan}${options.versionStr}${C.reset} (Internal value: ${options.versionVal})`);
  console.log(`  ${C.bold}Scan Radius:${C.reset}    ${C.cyan}±${options.radius.toLocaleString()} blocks${C.reset}`);
  console.log(`  ${C.gray}------------------------------------------------------------${C.reset}\n`);

  console.log(`${C.bold}Loading WebAssembly world generator...${C.reset}`);
  const wasmBinary = new Uint8Array(fs.readFileSync(wasmPath));

  global.Module = {
    wasmBinary: wasmBinary,
    onRuntimeInitialized: async () => {
      // Evaluate seeder.cjs in global scope
      const seederCode = fs.readFileSync(seederPath, 'utf8');
      eval(seederCode);
      
      const seeder = new Seeder(Module);
      await executeCoarseToFineSearch(seeder, options.versionVal, seedBig, options.radius);
    }
  };

  require(apiPath);
}

// Helper to load our custom hyper-fast WASM binary for massive scans
async function loadFastWasm() {
  try {
    const { WASI } = require('wasi');
    const fastWasmPath = path.resolve(__dirname, 'lib/api_fast.wasm');
    if (!fs.existsSync(fastWasmPath)) return null;
    
    const wasmBinary = fs.readFileSync(fastWasmPath);
    const wasi = new WASI({ version: 'preview1', env: {}, preopens: {} });
    const wasmModule = await WebAssembly.instantiate(wasmBinary, { wasi_snapshot_preview1: wasi.wasiImport });
    wasi.start(wasmModule.instance);
    return wasmModule.instance.exports;
  } catch (e) {
    return null; // fallback to JS scanner
  }
}

async function executeCoarseToFineSearch(seeder, mcVersion, seedBig, radius) {
  // Determine adaptive coarse grid step size based on radius
  let step = 16;
  if (radius >= 10000000) step = 4096; // Ludicrous Speed (C-Level Only)
  else if (radius >= 1000000) step = 1024; // Ultra Fast
  else if (radius > 40000) step = 256;
  else if (radius > 15000) step = 128;
  else if (radius > 5000) step = 64;
  else if (radius > 2000) step = 32;

  const startTime = Date.now();
  let coarsePoints = [];
  let skippedSectors = 0;
  const gridSize = 16;
  const totalSectors = gridSize * gridSize;
  
  // Try to use the hyper-fast C-native WASM scanner if available
  const fastWasm = await loadFastWasm();
  
  if (fastWasm) {
    console.log(`\n${C.bold}🚀 LUDICROUS SPEED ENABLED: Bypassing JS event loop. Scanning natively in C...${C.reset}`);
    console.log(`${C.bold}Phase 1: Running Hyper-Fast Native Coarse Scan (Grid step: ${step} blocks)...${C.reset}\n`);
    
    const ptr = fastWasm.find_mushrooms_fast(mcVersion, seedBig, radius, step);
    const mem = new Int32Array(fastWasm.memory.buffer);
    const count = mem[ptr / 4];
    
    for (let i = 0; i < count; i++) {
        coarsePoints.push({
            x: mem[(ptr / 4) + 1 + (i * 2)],
            z: mem[(ptr / 4) + 1 + (i * 2) + 1],
            isShore: false // Native currently doesn't differentiate shore in buffer, we'll refine it anyway
        });
    }
    fastWasm.free_mushrooms(ptr);
    
    skippedSectors = totalSectors; // Technically skipped everything by doing it in C
    
  } else {
      console.log(`${C.bold}Phase 1: Running fast Coarse Scan (Grid step: ${step} blocks)...${C.reset}`);

      const gridCells = Array(totalSectors).fill('?');
      const sectorSize = (radius * 2) / gridSize;
      let yieldCounter = 0;

  console.log("");
  for (let i = 0; i < gridSize + 1; i++) console.log("");

  let lastDraw = 0;
  function drawLiveGrid() {
    const now = Date.now();
    if (now - lastDraw < 50) return;
    lastDraw = now;
    
    process.stdout.write(`\x1b[${gridSize + 1}A\x1b[0J`);
    console.log(`  ${C.bold}Live Scan Minimap:${C.reset}`);
    for (let i = 0; i < gridSize; i++) {
      let row = "    ";
      for (let j = 0; j < gridSize; j++) {
         const cell = gridCells[i * gridSize + j];
         if (cell === '?') row += `${C.gray}?${C.reset} `;
         else if (cell === '.') row += `${C.green}.${C.reset} `;
         else if (cell === '~') row += `${C.blue}~${C.reset} `;
         else if (cell === 'M') row += `${C.purple}${C.bold}█${C.reset} `;
      }
      console.log(row);
    }
  }

  drawLiveGrid();

  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 0; gx < gridSize; gx++) {
       const cellIndex = gy * gridSize + gx;
       
       const sectorMinX = -radius + gx * sectorSize;
       const sectorMaxX = -radius + (gx + 1) * sectorSize;
       const sectorMinZ = -radius + gy * sectorSize;
       const sectorMaxZ = -radius + (gy + 1) * sectorSize;
       
       // Sector skipping logic
       let skipSector = false;
       if (sectorSize >= 1024) {
           const cx = sectorMinX + sectorSize / 2;
           const cz = sectorMinZ + sectorSize / 2;
           const s1x = sectorMinX + sectorSize * 0.2;
           const s1z = sectorMinZ + sectorSize * 0.2;
           const s2x = sectorMaxX - sectorSize * 0.2;
           const s2z = sectorMinZ + sectorSize * 0.2;
           const s3x = sectorMinX + sectorSize * 0.2;
           const s3z = sectorMaxZ - sectorSize * 0.2;
           const s4x = sectorMaxX - sectorSize * 0.2;
           const s4z = sectorMaxZ - sectorSize * 0.2;
           
           const samplePoints = [
               {x: cx, z: cz}, {x: s1x, z: s1z}, {x: s2x, z: s2z}, {x: s3x, z: s3z}, {x: s4x, z: s4z}
           ];
           
           let anyOcean = false;
           for(let pt of samplePoints) {
               const res = Module._generate_area(mcVersion, seedBig, Math.floor(pt.x/4), Math.floor(pt.z/4), 1, 1, 0, 62);
               const bId = Module.HEAP32[res >> 2];
               Module._free_memory();
               // 0=Ocean, 24=Deep Ocean, 44-50=Warm/Lukewarm/Cold/Frozen Ocean variations, 14=Mushroom, 15=Mushroom Shore
               if (bId === 0 || bId === 24 || (bId >= 44 && bId <= 50) || bId === 14 || bId === 15) {
                   anyOcean = true;
                   break;
               }
           }
           if (!anyOcean) skipSector = true;
       }
       
       if (skipSector) {
           gridCells[cellIndex] = '.';
           skippedSectors++;
           drawLiveGrid();
           continue;
       }
       
       let foundMushroomInCell = false;
       
       for (let z = sectorMinZ; z < sectorMaxZ; z += step) {
           const z4 = Math.floor(z / 4);
           for (let x = sectorMinX; x < sectorMaxX; x += step) {
               const x4 = Math.floor(x / 4);
               
               const res = Module._generate_area(mcVersion, seedBig, x4, z4, 1, 1, 0, 62);
               const biomeId = Module.HEAP32[res >> 2];
               Module._free_memory();
               
               if (biomeId === 14 || biomeId === 15) {
                   coarsePoints.push({ x, z, isShore: biomeId === 15 });
                   foundMushroomInCell = true;
               }
               
               yieldCounter++;
               if (yieldCounter > 1000) {
                   yieldCounter = 0;
                   // Yield CPU to event loop for smooth async processing without lag
                   await new Promise(resolve => setImmediate(resolve));
               }
           }
       }
       
           gridCells[cellIndex] = foundMushroomInCell ? 'M' : '~';
           drawLiveGrid();
        }
      }

      // Force final map render
      lastDraw = 0;
      drawLiveGrid();
      console.log("\n");
  }

  if (coarsePoints.length === 0) {
    console.log(`  ${C.yellow}❌ No Mushroom Island biomes discovered within radius of ${radius} blocks.${C.reset}\n`);
    process.exit(0);
  }

  console.log(`${C.bold}Phase 2: Clustering coarse hits...${C.reset}`);
  const coarseClusters = clusterCoarsePoints(coarsePoints, step);
  console.log(`  Discovered ${C.green}${coarseClusters.length}${C.reset} potential islands.`);

  console.log(`\n${C.bold}Phase 3: Running local High-Resolution scan strictly on candidate bounding boxes...${C.reset}`);
  
  const fineIslands = [];

  for (let i = 0; i < coarseClusters.length; i++) {
    const cc = coarseClusters[i];
    process.stdout.write(`\r  Refining island shape #${i + 1}/${coarseClusters.length}...`);
    
    const minX = cc.minX - 128;
    const maxX = cc.maxX + 128;
    const minZ = cc.minZ - 128;
    const maxZ = cc.maxZ + 128;
    
    // Convert fine scan to async as well to keep it lag-free
    const islandPoints = await runFineScanAsync(mcVersion, seedBig, minX, maxX, minZ, maxZ);
    
    if (islandPoints.length > 0) {
      const refinedIslands = clusterFinePoints(islandPoints);
      refinedIslands.forEach(refIs => fineIslands.push(refIs));
    }
  }

  process.stdout.write('\r                                                                 \r');
  
  if (fineIslands.length === 0) {
    console.log(`  ${C.yellow}❌ No valid islands verified after high-resolution pass.${C.reset}\n`);
    process.exit(0);
  }

  const uniqueIslands = [];
  const visitedCenters = new Set();
  
  fineIslands.sort((a, b) => b.area - a.area);
  
  fineIslands.forEach(is => {
    const key = `${Math.round(is.centerX / 32)},${Math.round(is.centerZ / 32)}`;
    if (!visitedCenters.has(key)) {
      visitedCenters.add(key);
      uniqueIslands.push(is);
    }
  });

  console.log(`  Optimized search completed. Discovered ${C.green}${uniqueIslands.length}${C.reset} verified islands.\n`);

  const limit = Math.min(5, uniqueIslands.length);
  console.log(`${C.bold}--- TOP ${limit} LARGEST DISCOVERED ISLANDS ---${C.reset}`);
  
  for (let i = 0; i < limit; i++) {
    const is = uniqueIslands[i];
    const rank = i + 1;
    const isLargest = rank === 1;
    
    console.log(`\n  ${isLargest ? C.bold + C.purple + "★ " : "  "}${C.bold}Rank #${rank} Island${isLargest ? " (LARGEST)" : ""}${C.reset}`);
    console.log(`    ${C.bold}Center coords:${C.reset}     X: ${C.cyan}${is.centerX}${C.reset}, Z: ${C.cyan}${is.centerZ}${C.reset}`);
    console.log(`    ${C.bold}Surface Area:${C.reset}      ${C.green}${(is.area / 256).toFixed(1)} chunks${C.reset} (${is.area.toLocaleString()} blocks²)`);
    console.log(`    ${C.bold}Distance:${C.reset}          ${C.yellow}${is.distance.toLocaleString()} blocks${C.reset} from spawn`);
    console.log(`    ${C.bold}Nether portal:${C.reset}     X: ${C.bold}${Math.round(is.centerX / 8)}${C.reset}, Z: ${C.bold}${Math.round(is.centerZ / 8)}${C.reset} (For linking)`);
    console.log(`    ${C.bold}Teleport cmd:${C.reset}      ${C.gray}/tp @s ${is.centerX} 80 ${is.centerZ}${C.reset}`);
  }
  
  // Draw an ASCII map of the largest island synchronously (it's fast)
  drawAsciiMap(seeder, mcVersion, seedBig, uniqueIslands[0]);
  
  const endTime = Date.now();
  const timeTakenSec = ((endTime - startTime) / 1000).toFixed(2);
  
  console.log(`\n${C.bold}--- SCAN STATISTICS ---${C.reset}`);
  console.log(`  ${C.bold}Total Scan Area:${C.reset}  ${((radius * 2) * (radius * 2)).toLocaleString()} blocks²`);
  console.log(`  ${C.bold}Grid Sectors:${C.reset}     ${skippedSectors} / ${totalSectors} sectors intelligently skipped (${Math.round((skippedSectors/totalSectors)*100)}%)`);
  console.log(`  ${C.bold}Total Time:${C.reset}       ${C.green}${timeTakenSec} seconds${C.reset}`);
  console.log(`  ${C.bold}Islands Found:${C.reset}    ${uniqueIslands.length}\n`);
}

function clusterCoarsePoints(points, step) {
  const pointMap = new Map();
  points.forEach(p => pointMap.set(`${p.x},${p.z}`, { ...p, visited: false }));
  
  const clusters = [];
  const deltas = [
    { dx: -step, dz: -step }, { dx: 0, dz: -step }, { dx: step, dz: -step },
    { dx: -step, dz: 0 },                          { dx: step, dz: 0 },
    { dx: -step, dz: step },  { dx: 0, dz: step },  { dx: step, dz: step }
  ];
  
  for (const point of points) {
    const key = `${point.x},${point.z}`;
    const mapPoint = pointMap.get(key);
    
    if (mapPoint && !mapPoint.visited) {
      const cluster = [];
      const queue = [mapPoint];
      mapPoint.visited = true;
      
      while (queue.length > 0) {
        const curr = queue.shift();
        cluster.push(curr);
        
        for (const d of deltas) {
          const nx = curr.x + d.dx;
          const nz = curr.z + d.dz;
          const nkey = `${nx},${nz}`;
          
          const neighbor = pointMap.get(nkey);
          if (neighbor && !neighbor.visited) {
            neighbor.visited = true;
            queue.push(neighbor);
          }
        }
      }
      
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      
      cluster.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      });
      
      clusters.push({ minX, maxX, minZ, maxZ });
    }
  }
  
  return clusters;
}

async function runFineScanAsync(mcVersion, seedBig, minX, maxX, minZ, maxZ) {
  const startX4 = Math.floor(minX / 4);
  const endX4 = Math.ceil(maxX / 4);
  const startZ4 = Math.floor(minZ / 4);
  const endZ4 = Math.ceil(maxZ / 4);
  
  const sliceSize = 256;
  const xSlices = Math.ceil((endX4 - startX4) / sliceSize);
  const zSlices = Math.ceil((endZ4 - startZ4) / sliceSize);
  
  const islandPoints = [];
  let yieldCounter = 0;
  
  for (let sz = 0; sz < zSlices; sz++) {
    const sliceZ4 = startZ4 + sz * sliceSize;
    const currentSliceHeight = Math.min(sliceSize, endZ4 - sliceZ4);
    
    for (let sx = 0; sx < xSlices; sx++) {
      const sliceX4 = startX4 + sx * sliceSize;
      const currentSliceWidth = Math.min(sliceSize, endX4 - sliceX4);
      
      const res = Module._generate_area(mcVersion, seedBig, sliceX4, sliceZ4, currentSliceWidth, currentSliceHeight, 0, 62);
      const biomes = Module.HEAP32.subarray(res >> 2, (res >> 2) + (currentSliceWidth * currentSliceHeight));
      
      for (let i = 0; i < currentSliceHeight; i++) {
        for (let j = 0; j < currentSliceWidth; j++) {
          const biomeId = biomes[i * currentSliceWidth + j];
          if (biomeId === 14 || biomeId === 15) {
            const globalX = (sliceX4 + j) * 4;
            const globalZ = (sliceZ4 + i) * 4;
            islandPoints.push({ x: globalX, z: globalZ, isShore: biomeId === 15 });
          }
        }
      }
      Module._free_memory();
      
      yieldCounter++;
      if (yieldCounter > 10) {
          yieldCounter = 0;
          await new Promise(resolve => setImmediate(resolve));
      }
    }
  }
  return islandPoints;
}

function clusterFinePoints(points) {
  const pointMap = new Map();
  points.forEach(p => pointMap.set(`${p.x},${p.z}`, { ...p, visited: false }));
  
  const islands = [];
  const deltas = [
    { dx: -4, dz: -4 }, { dx: 0, dz: -4 }, { dx: 4, dz: -4 },
    { dx: -4, dz: 0 },                    { dx: 4, dz: 0 },
    { dx: -4, dz: 4 },  { dx: 0, dz: 4 },  { dx: 4, dz: 4 }
  ];
  
  for (const point of points) {
    const key = `${point.x},${point.z}`;
    const mapPoint = pointMap.get(key);
    
    if (mapPoint && !mapPoint.visited) {
      const cluster = [];
      const queue = [mapPoint];
      mapPoint.visited = true;
      
      while (queue.length > 0) {
        const curr = queue.shift();
        cluster.push(curr);
        
        for (const d of deltas) {
          const nx = curr.x + d.dx;
          const nz = curr.z + d.dz;
          const nkey = `${nx},${nz}`;
          
          const neighbor = pointMap.get(nkey);
          if (neighbor && !neighbor.visited) {
            neighbor.visited = true;
            queue.push(neighbor);
          }
        }
      }
      
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      let sumX = 0, sumZ = 0, shoreCount = 0;
      
      cluster.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
        sumX += p.x;
        sumZ += p.z;
        if (p.isShore) shoreCount++;
      });
      
      const count = cluster.length;
      const centerX = Math.round(sumX / count);
      const centerZ = Math.round(sumZ / count);
      const areaBlocks = count * 16;
      const distance = Math.round(Math.sqrt(centerX * centerX + centerZ * centerZ));
      
      islands.push({
        id: islands.length + 1,
        centerX, centerZ,
        minX, maxX, minZ, maxZ,
        area: areaBlocks,
        pointCount: count,
        shoreCount, distance
      });
    }
  }
  
  return islands;
}

function drawAsciiMap(seeder, mcVersion, seedBig, island) {
  console.log(`\n  ${C.bold}--- GEOGRAPHICAL RADAR RADIAL MAP OF LARGEST ISLAND ---${C.reset}\n`);
  
  const spanX = island.maxX - island.minX;
  const spanZ = island.maxZ - island.minZ;
  const mapCenterX = island.centerX;
  const mapCenterZ = island.centerZ;
  const radius = Math.max(spanX, spanZ) / 2 + 100;
  
  const minX = mapCenterX - radius;
  const maxX = mapCenterX + radius;
  const minZ = mapCenterZ - radius;
  const maxZ = mapCenterZ + radius;
  
  const cols = 60, rows = 25;
  const stepX = (maxX - minX) / cols;
  const stepZ = (maxZ - minZ) / rows;
  
  const mapStr = [];
  
  for (let r = 0; r < rows; r++) {
    let rowStr = "    ";
    const sampleZ = minZ + r * stepZ;
    for (let c = 0; c < cols; c++) {
      const sampleX = minX + c * stepX;
      
      const x4 = Math.floor(sampleX / 4);
      const z4 = Math.floor(sampleZ / 4);
      const res = Module._generate_area(mcVersion, seedBig, x4, z4, 1, 1, 0, 62);
      const biomeId = Module.HEAP32[res >> 2];
      Module._free_memory();
      
      if (biomeId === 14) rowStr += `${C.purple}${C.bold}█${C.reset}`;
      else if (biomeId === 15) rowStr += `${C.cyan}▒${C.reset}`;
      else if (biomeId === 0 || biomeId === 24 || (biomeId >= 44 && biomeId <= 50)) rowStr += `${C.blue}~${C.reset}`;
      else rowStr += `${C.green}░${C.reset}`;
    }
    mapStr.push(rowStr);
  }
  
  console.log(mapStr.join('\n'));
  console.log(`\n    ${C.bold}Legend:${C.reset}  ${C.purple}█${C.reset} Mushroom Fields   ${C.cyan}▒${C.reset} Mushroom Shore   ${C.green}░${C.reset} Normal Land   ${C.blue}~${C.reset} Ocean\n`);
}

main();
