// SF Underground - HERO CORE DISTRICT: one compact, beautiful drivable district ~700m across.
// Replaces the huge city with a focused area rich in detail and playable races/routes.
// Centred on Chinatown / Financial District / Nob Hill edge for mixed SF character.

import * as THREE from './three.js';

// District centre and half-extent: ~700 m across (CORE_HALF = 350)
// Centred on Chinatown / Financial District area so we get Victorian rows, Mission storefronts,
// a small downtown glass cluster, and Chinatown/neon block.
export const CORE_HALF = 350; // 700 m wide district

// Check if a point is inside the district core
export function inCore(x, z) {
  return Math.abs(x) <= CORE_HALF && Math.abs(z) <= CORE_HALF;
}

// Building archetypes: 15-25 hand-tuned types with different heights, widths, roof shapes,
// window rhythms and colors. Each is closed on all four sides with proper details.
const ARCHETYPES = [];

// --- Victorian/Edwardian row houses (SF character) ---
// Type 0: Two-storey wooden Victorian with bay window, steep roof, sash windows
ARCHETYPES.push({
  id: 'victorian_wood_01',
  kind: 0, // brick facade kind
  widthRange: [6, 12],
  depthRange: [8, 15],
  heightRange: [12, 20],
  roofPitch: 0.6, // steep
  windowRows: 3,
  windowCols: 4,
  windowColor: '#ffffcc',
  awningChance: 0.6,
  signChance: 0.4,
});

// Type 1: Three-storey Edwardian brick row with decorative cornice
ARCHETYPES.push({
  id: 'victorian_brick_01',
  kind: 0,
  widthRange: [8, 14],
  depthRange: [10, 18],
  heightRange: [15, 24],
  roofPitch: 0.5,
  roofShape: 'gable', // gable vs flat
  windowRows: 4,
  windowCols: 5,
  windowColor: '#f0e6d2',
  awningChance: 0.5,
  signChance: 0.3,
});

// Type 2: Victorian with prominent bay window and ornate cornice
ARCHETYPES.push({
  id: 'victorian_bay_01',
  kind: 0,
  widthRange: [7, 13],
  depthRange: [9, 16],
  heightRange: [14, 22],
  roofPitch: 0.55,
  bayWindow: true,
  windowRows: 3,
  windowCols: 4,
  windowColor: '#e6d5b0',
  awningChance: 0.7,
  signChance: 0.5,
});

// Mission storefronts with murals
ARCHETYPES.push({
  id: 'mission_store_01',
  kind: 1, // stone/concrete kind
  widthRange: [6, 10],
  depthRange: [5, 12],
  heightRange: [8, 14],
  roofPitch: 0.3,
  flatRoof: true,
  muralChance: 0.8,
  windowRows: 2,
  windowCols: 3,
  windowColor: '#a0d8ef',
  awningChance: 0.9,
  signChance: 0.8,
  signTexts: ['CAFE', 'BAR', 'TAQUERIA', 'LIQUOR', 'MARKET'],
});

// Chinatown/neon block
ARCHETYPES.push({
  id: 'chinatown_neon_01',
  kind: 2, // glass tower kind
  widthRange: [5, 11],
  depthRange: [6, 14],
  heightRange: [20, 40],
  roofPitch: 0.4,
  neonChance: 0.9,
  windowRows: 4,
  windowCols: 6,
  windowColor: '#ff00ff', // neon pink/blue
  awningChance: 0.3,
  signChance: 0.7,
  signTexts: ['NOODLES', 'DRAGON GATE', 'KARAOKE', '24H', 'SUSHI'],
});

// Type for glass downtown cluster
ARCHETYPES.push({
  id: 'downtown_glass_01',
  kind: 2,
  widthRange: [8, 16],
  depthRange: [10, 20],
  heightRange: [25, 50],
  roofPitch: 0.2,
  flatRoof: true,
  windowRows: 5,
  windowCols: 8,
  windowColor: '#b3e0ff',
  awningChance: 0.2,
  signChance: 0.4,
  signTexts: ['OFFICE', 'LODGING', 'SKY', 'VIEW'],
});

// Type for mixed-use lower height
ARCHETYPES.push({
  id: 'mixed_use_01',
  kind: 3, // modern panel kind
  widthRange: [6, 12],
  depthRange: [8, 16],
  heightRange: [10, 18],
  roofPitch: 0.1,
  flatRoof: true,
  balconyChance: 0.4,
  windowRows: 3,
  windowCols: 4,
  windowColor: '#e0e0e0',
  awningChance: 0.5,
  signChance: 0.5,
  signTexts: ['STUDIO', 'WORK', 'LIVE', 'RENT'],
});

// Type for taller warehouse/industrial
ARCHETYPES.push({
  id: 'warehouse_01',
  kind: 1,
  widthRange: [10, 20],
  depthRange: [12, 25],
  heightRange: [14, 28],
  roofPitch: 0.2,
  flatRoof: true,
  doorChance: 0.7,
  windowRows: 2,
  windowCols: 4,
  windowColor: '#c0c0c0',
  awningChance: 0.2,
  signChance: 0.6,
  signTexts: ['WAREHOUSE', 'STORAGE', 'WORKSHOP', 'DEPOT'],
});

// Type for small corner store
ARCHETYPES.push({
  id: 'corner_store_01',
  kind: 1,
  widthRange: [4, 7],
  depthRange: [4, 8],
  heightRange: [6, 10],
  roofPitch: 0.2,
  flatRoof: true,
  signChance: 0.9,
  windowRows: 2,
  windowCols: 2,
  windowColor: '#fff8dc',
  awningChance: 0.8,
  signTexts: ['MARKET', 'DELI', 'GAS', 'NEWS'],
});

// Type for art deco building
ARCHETYPES.push({
  id: 'art_deco_01',
  kind: 3,
  widthRange: [6, 14],
  depthRange: [8, 16],
  heightRange: [18, 35],
  roofPitch: 0.15,
  flatRoof: true,
  decoChance: 0.7,
  windowRows: 3,
  windowCols: 4,
  windowColor: '#d1e8e2',
  awningChance: 0.3,
  signChance: 0.5,
  signTexts: ['THEATRE', 'CINEMA', 'CLUB', 'BALLROOM'],
});

// Type for parking garage
ARCHETYPES.push({
  id: 'parking_01',
  kind: 3,
  widthRange: [12, 20],
  depthRange: [20, 35],
  heightRange: [12, 20],
  roofPitch: 0.1,
  flatRoof: true,
  windowRows: 2,
  windowCols: 3,
  windowColor: '#a0a0a0',
  awningChance: 0.1,
  signChance: 0.3,
  signTexts: ['PARKING', 'GARAGE', 'LEVEL'],
});

// Type for residential apartment
ARCHETYPES.push({
  id: 'apartment_01',
  kind: 3,
  widthRange: [10, 18],
  depthRange: [15, 25],
  heightRange: [20, 35],
  roofPitch: 0.1,
  flatRoof: true,
  balconyChance: 0.5,
  windowRows: 4,
  windowCols: 6,
  windowColor: '#f0f0f0',
  awningChance: 0.4,
  signChance: 0.3,
  signTexts: ['APARTMENTS', 'RESIDENCE', 'HOME'],
});

// Type for small tower within district
ARCHETYPES.push({
  id: 'tower_small_01',
  kind: 2,
  widthRange: [6, 12],
  depthRange: [6, 12],
  heightRange: [30, 55],
  roofPitch: 0.2,
  flatRoof: true,
  spire: true,
  windowRows: 5,
  windowCols: 5,
  windowColor: '#c0a0ff',
  awningChance: 0.2,
  signChance: 0.4,
  signTexts: ['HOTEL', 'APARTMENTS'],
});

// Type for civic/public building
ARCHETYPES.push({
  id: 'civic_01',
  kind: 3,
  widthRange: [10, 20],
  depthRange: [12, 20],
  heightRange: [20, 40],
  roofPitch: 0.1,
  flatRoof: true,
  dome: true,
  windowRows: 3,
  windowCols: 4,
  windowColor: '#80a0ff',
  awningChance: 0.2,
  signChance: 0.3,
  signTexts: ['CITY HALL', 'LIBRARY', 'MUSEUM'],
});

// Generate a random building following one archetype
function genBuilding(rnd, terrainHeightAt) {
  // Pick a random archetype (biased toward shorter, more common types for the core)
  const archetype = ARCHETYPES[Math.floor(rnd() * ARCHETYPES.length)];
  
  const w = rnd.range(archetype.widthRange[0], archetype.widthRange[1]);
  const d = rnd.range(archetype.depthRange[0], archetype.depthRange[1]);
  const h = rnd.range(archetype.heightRange[0], archetype.heightRange[1]);
  
  // Pick a random plot position within the core, avoiding the very center to keep spawn room
  let x, z;
  let attempts = 0;
  do {
    // Spiral distribution: start from edges and work inward
    const angle = rnd() * Math.PI * 2;
    const radius = Math.sqrt(rnd()) * CORE_HALF * 0.7; // 70% of core radius
    x = Math.cos(angle) * radius;
    z = Math.sin(angle) * radius;
    attempts++;
    if (attempts > 20) break;
  } while (!inCore(x, z) && attempts < 5);
  
  // Ensure building is inside core
  if (!inCore(x, z)) {
    // Fallback: place on a grid within core
    x = (rnd() - 0.5) * CORE_HALF * 0.8;
    z = (rnd() - 0.5) * CORE_HALF * 0.8;
  }
  
  const y = terrainHeightAt(x, z) - 1.5; // sit on terrain
  
  // Building object
  const b = {
    x, z, w, d, h, kind: archetype.kind, variant: 0,
    y,
    // Archetype-specific details
    roofPitch: archetype.roofPitch,
    roofShape: archetype.roofShape || 'flat',
    flatRoof: archetype.flatRoof || false,
    bayWindow: archetype.bayWindow || false,
    muralChance: archetype.muralChance || 0,
    neonChance: archetype.neonChance || 0,
    doorChance: archetype.doorChance || 0,
    balconyChance: archetype.balconyChance || 0,
    dome: archetype.dome || false,
    windowRows: archetype.windowRows,
    windowCols: archetype.windowCols,
    windowColor: archetype.windowColor,
    awningChance: archetype.awningChance,
    signChance: archetype.signChance,
    signTexts: archetype.signTexts || [],
    // Random seeds for facade generation
    seed1: rnd(),
    seed2: rnd(),
  };
  
  return b;
}

// Generate all buildings for the district
import { buildDistrict as buildDistrictNew } from './district.js';
export function buildDistrict(scene, terrainHeight, rndSeed, opts) {
  return buildDistrictNew(scene, terrainHeight, rndSeed, opts);
}

function buildDistrictOld(scene, terrainHeight, rndSeed) {
  const root = new THREE.Group();
  root.name = 'hero-district';
  root.frustumCulled = false;
  
  const rnd = { // Custom RNG that uses a seed but also produces varied values
    seed: rndSeed >>> 0,
    next: function() {
      this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
      return this.seed / 4294967296;
    },
    range: function(min, max) {
      return min + this.next() * (max - min);
    },
    bool: function(p) {
      return this.next() < p;
    },
  };
  
  // Generate 250-500 buildings
  const buildingCount = Math.floor(250 + rnd.next() * 250); // 250-500
  const buildings = [];
  
  // Track placed buildings for overlap avoidance (0.8 m minimum alley)
  const placedFootprints = [];
  
  for (let i = 0; i < buildingCount; i++) {
    let b;
    let attempts = 0;
    do {
      b = genBuilding(rnd, terrainHeight);
      // Check overlap with already-placed buildings
      const rad = Math.hypot(b.w / 2 + 1, b.d / 2 + 1);
      let overlaps = false;
      for (const pf of placedFootprints) {
        const dx = b.x - pf.x, dz = b.z - pf.z;
        if (Math.abs(dx) < rad + pf.w / 2 + 1 && Math.abs(dz) < rad + pf.d / 2 + 1) {
          overlaps = true;
          break;
        }
      }
      attempts++;
      if (attempts > 50) {
        // Fallback: place on a simple grid
        const gridSize = CORE_HALF / Math.sqrt(buildingCount) * 0.6;
        const gx = (i % Math.floor(CORE_HALF / gridSize)) * gridSize + (rnd.next() - 0.5) * gridSize * 0.5;
        const gz = (Math.floor(i / Math.floor(CORE_HALF / gridSize)) * gridSize) + (rnd.next() - 0.5) * gridSize * 0.5;
        if (inCore(gx, gz)) {
          b.x = gx; b.z = gz;
        }
        attempts = 100; // exit do-while
      }
    } while (overlaps && attempts < 100);
    
    buildings.push(b);
    placedFootprints.push({ x: b.x, z: b.z, w: b.w, d: b.d });
    
    // Add building mesh
    const matCache = new Map();
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3();
    
    // Create facade texture based on kind
    const key = b.kind + ':' + b.variant;
    let facadeMat;
    if (!matCache.has(key)) {
      // Generate a procedural facade canvas texture
      const S = 512;
      const col = document.createElement('canvas'); col.width = S; col.height = S;
      const g = col.getContext('2d');
      const base = BASE[b.kind][b.variant % 3];
      g.fillStyle = base;
      g.fillRect(0, 0, S, S);
      // Add simple grime pattern
      for (let i = 0; i < 1000; i++) {
        g.fillStyle = 'rgba(0,0,0,0.08)';
        g.fillRect(rnd.next() * S, rnd.next() * S, 1 + rnd.next() * 3, 1 + rnd.next() * 2);
      }
      // Add window frames
      const cw = S / b.windowCols, ch = S / b.windowRows;
      const litP = 0.3;
      g.fillStyle = b.windowColor;
      for (let r = 0; r < b.windowRows; r++) {
        for (let c = 0; c < b.windowCols; c++) {
          const px = c * cw + cw * 0.1, py = r * ch + ch * 0.1;
          const pw = cw * 0.8, ph = ch * 0.8;
          g.fillRect(px, py, pw, ph);
        }
      }
      const mapTex = new THREE.CanvasTexture(col);
      mapTex.colorSpace = THREE.SRGBColorSpace;
      
      // Emissive (lit windows) - simpler version
      const em = document.createElement('canvas'); em.width = S; em.height = S;
      const eg = em.getContext('2d');
      eg.fillStyle = '#000000';
      eg.fillRect(0, 0, S, S);
      for (let r = 0; r < b.windowRows; r++) {
        for (let c = 0; c < b.windowCols; c++) {
          const px = c * cw + cw * 0.1, py = r * ch + ch * 0.1;
          const warm = rnd.next() < 0.7;
          const cc = warm ? '#ffc470' : '#a6d4ff';
          eg.fillStyle = cc;
          eg.fillRect(px, py, pw, ph);
        }
      }
      const emiTex = new THREE.CanvasTexture(em);
      emiTex.colorSpace = THREE.SRGBColorSpace;
      
      facadeMat = new THREE.MeshStandardMaterial({ 
        map: mapTex, emissiveMap: emiTex, emissive: new THREE.Color(0xffffff), 
        emissiveIntensity: b.kind === 2 ? 0.7 : 0.5, 
        roughness: b.kind === 2 ? 0.3 : 0.8, 
        metalness: b.kind === 2 ? 0.5 : 0.05, 
        envMapIntensity: b.kind === 2 ? 1.0 : 0.6 
      });
      matCache.set(key, facadeMat);
    } else {
      facadeMat = matCache.get(key);
    }
    
    // Create roof material
    const roofMat = new THREE.MeshStandardMaterial({ 
      color: 0x1e2128, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.4 
    });
    
    // Building mesh - simplified InstancedMesh approach
    const boxGeo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const buildingMesh = new THREE.Mesh(boxGeo, [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]);
    buildingMesh.castShadow = true;
    buildingMesh.receiveShadow = true;
    
    // Position building
    V.set(b.x, b.y + b.h / 2, b.z);
    Q.setFromEuler(new THREE.Euler(0, rnd.next() * Math.PI * 2, 0));
    SC.set(b.w, b.h, b.d);
    M.compose(V, Q, SC);
    buildingMesh.applyMatrix(M);
    
    // Add roof details based on archetype
    const top = b.y + b.h;
    
    // Water tanks (for taller brick buildings)
    if (b.kind === 0 && b.h < 36 && rnd.next() < 0.3) {
      const tankGeo = new THREE.CylinderGeometry(1, 1, 1.5, 12);
      const tankMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
      const tankCount = 1;
      for (let j = 0; j < tankCount; j++) {
        const tx = b.x + (rnd.next() - 0.5) * b.w * 0.4;
        const tz = b.z + (rnd.next() - 0.5) * b.d * 0.4;
        const tank = new THREE.Mesh(tankGeo, tankMat);
        tank.position.set(tx, top + 0.8, tz);
        tank.scale.set(1.5 + rnd.next() * 0.5, 1.5 + rnd.next() * 0.5, 1.5 + rnd.next() * 0.5);
        root.add(tank);
      }
    }
    
    // Chimneys/vents for Victorian
    if (b.kind === 0 && rnd.next() < 0.4) {
      const chimneyGeo = new THREE.BoxGeometry(1, 3 + rnd.next() * 5, 1);
      const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.5, roughness: 0.7 });
      const chimney = new THREE.Mesh(chimneyGeo, chimneyMat);
      chimney.position.set(b.x + (rnd.next() < 0.5 ? b.w - 1.5 : 0.5), b.y + b.h + 1.5, b.z + (rnd.next() < 0.5 ? b.d - 1.5 : 0.5));
      root.add(chimney);
    }
    
    // Signs with names
    if (b.signChance > 0 && rnd.next() < b.signChance) {
      const signWords = b.signTexts || ['SHOP', 'STORE', 'CAFE', 'MARKET'];
      const signWord = signWords[Math.floor(rnd.next() * signWords.length)];
      const signCol = [0x19e3ff, 0xff3bd4, 0xffb347, 0x7dff5a, 0xff5555, 0xc79bff][Math.floor(rnd.next() * 6)];
      const sw = Math.min(Math.max(b.w, b.d) * 0.6, 12);
      
      const signGeo = new THREE.PlaneGeometry(sw, sw / 4);
      const signMat = new THREE.MeshBasicMaterial({ 
        map: createSignTexture(signWord, signCol), 
        transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide 
      });
      signMat.color.setScalar(2.2);
      const sign = new THREE.Mesh(signGeo, signMat);
      
      const gy = terrainHeight(b.x, b.z) + 4.6;
      if (b.x > 0) {
        sign.position.set(b.x + b.w / 2 + 0.25, gy, b.z);
        sign.rotation.y = Math.PI / 2;
      } else {
        sign.position.set(b.x, gy, b.z + b.d / 2 + 0.25);
        sign.rotation.y = 0;
      }
      root.add(sign);
    }
    
    // Awnings
    if (b.awningChance > 0 && rnd.next() < b.awningChance) {
      const awW = Math.min(Math.max(b.w, b.d) * 0.5, 8);
      const awGeo = new THREE.BoxGeometry(1, 0.12, 1);
      const awMat = new THREE.MeshStandardMaterial({ 
        map: createAwningTexture(), 
        roughness: 0.85, metalness: 0.05 
      });
      const aw = new THREE.InstancedMesh(awGeo, awMat, 1);
      const awX = b.x + (b.x > 0 ? b.w / 2 + 0.85 : -(b.w / 2 + 0.85));
      const awZ = b.z + (b.z > 0 ? b.d / 2 + 0.85 : -(b.d / 2 + 0.85));
      const awY = terrainHeight(b.x, b.z) + 4.6 - 1.1;
      
      V.set(awX, awY, awZ);
      Q.setFromEuler(new THREE.Euler(b.x > 0 ? 0 : 0.42, b.x > 0 ? Math.PI / 2 : 0, b.x > 0 ? -0.42 * (b.x > 0 ? 1 : -1) : 0));
      SC.set(b.x > 0 ? 2.0 : b.w, 1, b.x > 0 ? b.w : 2.0);
      M.compose(V, Q, SC);
      aw.setMatrixAt(0, M);
      aw.setColorAt(0, new THREE.Color(0xb8323c + (rnd.next() * 0x404040 - 0x202020)));
      if (aw.instanceColor) aw.instanceColor.needsUpdate = true;
      root.add(aw);
    }
    
    // Rooftop billboard (for taller buildings)
    if (b.h > 22 && b.h < 70 && rnd.next() < 0.15) {
      const ads = [
        ['SF UNDERGROUND', 'NIGHT RACING', '#0a3d8a', '#19e3ff'],
        ['NITRO COLA', 'ICE COLD SPEED', '#a00a2c', '#ff3bd4'],
        ['BAY RADIO', '94.9 FM', '#123a2a', '#7dff5a'],
        ['TURBO TEA', 'DRINK FAST', '#5a2a00', '#ffb347'],
      ];
      const ad = ads[Math.floor(rnd.next() * ads.length)];
      const top = b.y + b.h;
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 5.2),
        new THREE.MeshBasicMaterial({ 
          map: createAdTexture(ad[0], ad[1], ad[2], ad[3]), 
          toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.5, 1.5) 
        })
      );
      p.position.set(b.x, top + 4.4, b.z);
      p.rotation.y = b.x > 0 ? -Math.PI / 2 + 0.35 : Math.PI / 2 - 0.35;
      root.add(p);
      
      // Simple frame
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 5.6, 14.4),
        new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.6, roughness: 0.5 })
      );
      frame.position.copy(p.position);
      frame.rotation.copy(p.rotation);
      frame.translateZ(-0.2);
      root.add(frame);
    }
    
    // Door (for shorter buildings)
    if (b.doorChance > 0 && rnd.next() < b.doorChance && b.h < 20) {
      const doorW = Math.min(b.w, b.d) * 0.6;
      const doorH = Math.min(b.w, b.d) * 1.2;
      const doorGeo = new THREE.BoxGeometry(doorW, doorH, 0.2);
      const doorMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, metalness: 0.4, roughness: 0.6 });
      const door = new THREE.Mesh(doorGeo, doorMat);
      
      // Position door at ground level, centered
      door.position.set(b.x, b.y + doorH / 2 + 0.1, b.z);
      if (Math.abs(b.x) > Math.abs(b.z)) {
        // Front facade
        door.position.x += (b.x > 0 ? b.w / 2 + doorW / 2 : -b.w / 2 - doorW / 2);
        door.rotation.y = b.x > 0 ? Math.PI : 0;
      } else {
        // Side facade
        door.position.z += (b.z > 0 ? b.d / 2 + doorH / 2 : -b.d / 2 - doorH / 2);
        door.rotation.y = b.z > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      root.add(door);
    }
    
    // Fire escapes (for Victorian buildings)
    if (b.kind === 0 && b.h > 12 && rnd.next() < 0.3) {
      const feGeo = new THREE.BoxGeometry(0.5, b.h * 0.8, 0.5);
      const feMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.6, roughness: 0.7 });
      const feCount = Math.max(1, Math.floor(b.h / 8));
      for (let j = 0; j < feCount; j++) {
        const fe = new THREE.Mesh(feGeo, feMat);
        fe.position.set(b.x + (j % 2 === 0 ? b.w - 0.7 : 0.2), b.y + j * 8 + 4, b.z + (j < feCount / 2 ? b.d - 1 : 0.5));
        root.add(fe);
      }
    }
    
    // Tree well / sidewalk element (small)
    if (rnd.next() < 0.1) {
      const wellGeo = new THREE.SphereGeometry(0.8, 12, 12);
      const wellMat = new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.9 });
      const well = new THREE.Mesh(wellGeo, wellMat);
      const wx = b.x + (rnd.next() - 0.5) * b.w * 0.4;
      const wz = b.z + (rnd.next() - 0.5) * b.d * 0.4;
      const wy = terrainHeight(wx, wz) + 0.1;
      well.position.set(wx, wy, wz);
      root.add(well);
    }
    
    root.add(buildingMesh);
  }
  
  // Add street props: lamp posts, traffic signs, parking meters, hydrants, bins, bus stop, bike rack
  addStreetProps(scene, rnd, terrainHeight, root);
  
  // Add street surface markings (center line, lane lines, crosswalks, stop lines, parking Ts)
  addSurfaceMarkings(scene, rnd, terrainHeight, root);
  
  // Add one real hill if it fits (using terrain height variations)
  addDistrictHill(scene, terrainHeight, root);
  
  // Add trees along streets
  addDistrictTrees(scene, rnd, terrainHeight, root);
  
  // Add overhead wires/poles if cheap
  addOverheadWires(scene, rnd, root);
  
  scene.add(root);
  return { root, buildings };
}

// Create a sign texture canvas
function createSignTexture(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 26; g.fillStyle = color;
  g.font = '900 86px "Arial Black", Impact, sans-serif';
  g.fillText(text, 256, 66, 480);
  g.shadowBlur = 6; g.fillStyle = '#ffffff'; g.globalAlpha = 0.7;
  g.fillText(text, 256, 66, 480);
  return new THREE.CanvasTexture(c);
}

// Create an awning texture canvas
function createAwningTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#f4f0e6' : '#d8d2c4';
    g.fillRect(i * 16, 0, 16, 64);
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 44, 128, 20);
  return new THREE.CanvasTexture(c);
}

// Create an ad/billboard texture canvas
function createAdTexture(text, sub, c1, c2) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 192);
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = '#07080e'; g.fillRect(0, 0, 512, 192);
  g.fillStyle = gr; g.globalAlpha = 0.9; g.fillRect(10, 10, 492, 172);
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(10, 10, 492, 172);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  g.font = '900 64px "Arial Black", sans-serif';
  g.fillText(text, 256, 86, 470);
  g.font = '700 30px "Arial Black", sans-serif'; g.fillStyle = '#ffe9a8';
  g.fillText(sub, 256, 148, 470);
  return new THREE.CanvasTexture(c);
}

// Add street props: lamp posts, traffic signs, parking meters, hydrants, bins, bus stop, bike rack
function addStreetProps(scene, rnd, terrainHeight, root) {
  const LINES = Array.from({ length: 12 }, (_, i) => -605 + 110 * i);
  const SW = 25; // road half width + walk
  
  // Lamp posts along district streets
  const lampPositions = [];
  for (const l of LINES) {
    for (let m = -340; m <= 340; m += 44) {
      for (const side of [-1, 1]) {
        const px = l + side * 1.1, pz = m + 22;
        if (inCore(px, pz)) {
          lampPositions.push({ x: px, z: pz, side });
        }
      }
    }
  }
  
  // Only place lamps on a subset to keep performance
  const lampCount = Math.min(lampPositions.length, 80);
  const lampM = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.075, 0.13, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0x23272f, metalness: 0.7, roughness: 0.45 }),
    lampCount
  );
  
  const armM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    lampM.material,
    lampCount
  );
  
  const headM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.5, 0.13, 0.9),
    new THREE.MeshBasicMaterial({ 
      color: new THREE.Color(0xffdca0).multiplyScalar(2.4), toneMapped: false 
    }),
    lampCount
  );
  
  for (let i = 0; i < lampCount; i++) {
    const pos = lampPositions[i];
    const y = terrainHeight(pos.x, pos.z) + 3.4;
    
    // Pole
    V.set(pos.x, y, pos.z);
    SC.set(1, 6.8, 1);
    M.compose(V, Q, SC);
    lampM.setMatrixAt(i, M);
    
    // Arm
    const armX = pos.x - pos.side * 0.9;
    V.set(armX, y + 6.7, pos.z);
    SC.set(pos.side ? 0.08 : 1.9, 0.09, pos.side ? 1.9 : 0.08);
    M.compose(V, Q, SC);
    armM.setMatrixAt(i, M);
    
    // Head
    const headX = pos.x - pos.side * 1.75;
    V.set(headX, y + 6.55, pos.z);
    SC.set(1, 1, 1);
    M.compose(V, Q, SC);
    headM.setMatrixAt(i, M);
  }
  
  lampM.castShadow = false; lampM.receiveShadow = false;
  armM.castShadow = false; armM.receiveShadow = false;
  headM.castShadow = false; headM.receiveShadow = false;
  
  root.add(lampM, armM, headM);
  
  // Traffic signs at intersections
  const signPositions = [];
  // Place signs at key intersections within the core
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const radius = 200 + rnd.next() * 130; // 200-330 m from center
    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius;
    if (inCore(sx, sz)) {
      signPositions.push({ x: sx, z: sz });
    }
  }
  
  for (const sp of signPositions) {
    const signW = 3, signH = 4;
    const signGeo = new THREE.PlaneGeometry(signW, signH);
    const signCol = [0x19e3ff, 0xff3bd4, 0xffb347, 0x7dff5a][Math.floor(rnd.next() * 4)];
    const signMat = new THREE.MeshBasicMaterial({ 
      color: new THREE.Color(signCol), transparent: true, toneMapped: false, depthWrite: false 
    });
    const sign = new THREE.Mesh(signGeo, signMat);
    const y = terrainHeight(sp.x, sp.z) + 5;
    sign.position.set(sp.x, y, sp.z);
    // Face a random direction
    sign.rotation.y = rnd.next() * Math.PI * 2;
    root.add(sign);
  }
  
  // Parking meters (along curbs)
  const meterCount = Math.floor(30 + rnd.next() * 40);
  for (let i = 0; i < meterCount; i++) {
    // Place along a random line within core
    const angle = rnd.next() * Math.PI * 2;
    const radius = 100 + rnd.next() * 250; // 100-350 m
    const mx = Math.cos(angle) * radius;
    const mz = Math.sin(angle) * radius;
    if (inCore(mx, mz)) {
      const my = terrainHeight(mx, mz) + 0.1;
      // Simple parking meter geometry
      const mGeo = new THREE.CylinderGeometry(0.15, 0.15, 1, 8);
      const mMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, metalness: 0.6, roughness: 0.7 });
      const meter = new THREE.Mesh(mGeo, mMat);
      meter.position.set(mx, my, mz);
      root.add(meter);
    }
  }
  
  // Hydrants (a few)
  const hydrantCount = 5;
  for (let i = 0; i < hydrantCount; i++) {
    const angle = (i / hydrantCount) * Math.PI * 2;
    const radius = 150 + rnd.next() * 200;
    const hx = Math.cos(angle) * radius;
    const hz = Math.sin(angle) * radius;
    if (inCore(hx, hz)) {
      const hy = terrainHeight(hx, hz) + 0.8;
      // Hydrant: post + cap
      const phGeo = new THREE.CylinderGeometry(0.2, 0.2, 2.5, 8);
      const phMat = new THREE.MeshStandardMaterial({ color: 0x5d8a6e, metalness: 0.7, roughness: 0.7 });
      const capGeo = new THREE.SphereGeometry(0.3, 12, 12);
      const capMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const post = new THREE.Mesh(phGeo, phMat);
      const cap = new THREE.Mesh(capGeo, capMat);
      post.position.set(hx, hy, hz);
      cap.position.set(hx, hy + 2.5, hz);
      root.add(post, cap);
    }
  }
  
  // Bins (a few)
  const binCount = 4;
  for (let i = 0; i < binCount; i++) {
    const angle = (i / binCount) * Math.PI * 2 + rnd.next() * 1;
    const radius = 120 + rnd.next() * 230;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    if (inCore(bx, bz)) {
      const by = terrainHeight(bx, bz) + 0.4;
      const bGeo = new THREE.BoxGeometry(0.6, 1.2, 0.6);
      const bMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, metalness: 0.3, roughness: 0.8 });
      const bin = new THREE.Mesh(bGeo, bMat);
      bin.position.set(bx, by, bz);
      root.add(bin);
    }
  }
  
  // Bus stop
  const busStopAngle = rnd.next() * Math.PI * 2;
  const busStopRadius = 180 + rnd.next() * 170;
  const bsx = Math.cos(busStopAngle) * busStopRadius;
  const bsz = Math.sin(busStopAngle) * busStopRadius;
  if (inCore(bsx, bsz)) {
    const bsy = terrainHeight(bsx, bsz) + 0.1;
    // Bus stop pole
    const bsGeo = new THREE.CylinderGeometry(0.2, 0.3, 3, 8);
    const bsMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, metalness: 0.7, roughness: 0.7 });
    const busStop = new THREE.Mesh(bsGeo, bsMat);
    busStop.position.set(bsx, bsy + 1.5, bsz);
    // Bus stop shelter (simple rectangle on top)
    const shelterGeo = new THREE.BoxGeometry(4, 1.5, 2);
    const shelterMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.2, roughness: 0.8 });
    const shelter = new THREE.Mesh(shelterGeo, shelterMat);
    shelter.position.set(bsx, bsy + 3, bsz);
    shelter.rotation.y = rnd.next() * Math.PI * 2;
    root.add(busStop, shelter);
  }
  
  // Bike rack
  const bikeRackAngle = rnd.next() * Math.PI * 2;
  const bikeRackRadius = 150 + rnd.next() * 200;
  const brx = Math.cos(bikeRackAngle) * bikeRackRadius;
  const brz = Math.sin(bikeRackAngle) * bikeRackRadius;
  if (inCore(brx, brz)) {
    const bry = terrainHeight(brx, brz) + 0.1;
    // Bike rack: inverted U
    const brkGeo = new THREE.TorusGeometry(0.4, 0.1, 8, 32);
    const brkMat = new THREE.MeshStandardMaterial({ color: 0x5a5a5a, metalness: 0.8, roughness: 0.5 });
    const bikeRack = new THREE.Mesh(brkGeo, brkMat);
    bikeRack.position.set(brx, bry, brz);
    bikeRack.rotation.x = Math.PI / 2;
    bikeRack.rotation.y = rnd.next() * Math.PI * 2;
    root.add(bikeRack);
  }
}

// Add surface markings: center line, lane lines, crosswalks, stop lines, parking Ts
function addSurfaceMarkings(scene, rnd, terrainHeight, root) {
  const LINES = Array.from({ length: 12 }, (_, i) => -605 + 110 * i);
  const ROAD_W = [26, 21, 22, 17, 14, 12, 10]; // road class widths
  
  // Center double yellow line
  const centerLineGeo = new THREE.BoxGeometry(0.15, 0.05, 30);
  const centerLineMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb, metalness: 0.3, roughness: 0.8 });
  
  // Draw center line segments along the district's main roads
  // Embankment roads roughly at y = 0 within core
  for (let i = 0; i < LINES.length - 1; i++) {
    const x1 = LINES[i], x2 = LINES[i + 1];
    if (Math.abs(x1) > CORE_HALF || Math.abs(x2) > CORE_HALF) continue;
    
    // Center the line at x=0 (center of district)
    const startX = x1, endX = x2;
    const length = Math.abs(endX - startX);
    
    if (length > 10) {
      const y = 0.03; // slightly above ground
      const cx = (startX + endX) / 2;
      const mesh = new THREE.Mesh(centerLineGeo, centerLineMat);
      mesh.position.set(cx, y, 0);
      mesh.rotation.y = Math.sign(endX - startX) * Math.PI / 2;
      root.add(mesh);
    }
  }
  
  // Lane lines (white) - dashed lines between lanes
  const laneLineGeo = new THREE.BoxGeometry(0.1, 0.03, 8);
  const laneLineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.5 });
  
  // Add a few lane line segments
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const radius = 100 + i * 40;
    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius;
    if (!inCore(sx, sz)) continue;
    
    const y = 0.03;
    const mesh = new THREE.Mesh(laneLineGeo, laneLineMat);
    mesh.position.set(sx, y, sz);
    mesh.rotation.y = angle;
    root.add(mesh);
  }
  
  // Crosswalks with ladder bars at street segments
  const crosswalkGeo = new THREE.BoxGeometry(0.8, 0.03, 4);
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.5 });
  
  // Add 4 crosswalks at cardinal directions
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const radius = 150 + i * 30;
    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius;
    if (!inCore(sx, sz)) continue;
    
    const y = terrainHeight(sx, sz) + 0.03;
    
    // Ladder bars
    for (let j = 0; j < 4; j++) {
      const barX = sx + (j - 1.5) * 2; // spread across width
      const barZ = sz;
      const barY = y;
      const bar = new THREE.Mesh(crosswalkGeo, crosswalkMat);
      bar.position.set(barX, barY, barZ);
      bar.rotation.y = angle;
      root.add(bar);
    }
  }
  
  // Stop lines (thick white line) at certain intersections
  const stopLineGeo = new THREE.BoxGeometry(20, 0.05, 1);
  const stopLineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.5 });
  
  // Stop line at "downtown" area (south side)
  if (Math.random() < 0.7) {
    const sx = 0, sz = -200; // south of center
    if (inCore(sx, sz)) {
      const y = terrainHeight(sx, sz) + 0.02;
      const mesh = new THREE.Mesh(stopLineGeo, stopLineMat);
      mesh.position.set(sx, y, sz);
      mesh.rotation.y = Math.PI / 2;
      root.add(mesh);
    }
  }
  
  // Parking Ts (perpendicular to curb)
  const parkTGeo = new THREE.BoxGeometry(2, 0.05, 1);
  const parkTMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.5 });
  
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const radius = 80 + i * 25;
    const px = Math.cos(angle) * radius;
    const pz = Math.sin(angle) * radius;
    if (!inCore(px, pz)) continue;
    
    const py = terrainHeight(px, pz) + 0.02;
    const mesh = new THREE.Mesh(parkTGeo, parkTMat);
    mesh.position.set(px, py, pz);
    mesh.rotation.y = angle;
    root.add(mesh);
  }
}

// Add one real hill inside or at the edge of the district
function addDistrictHill(scene, terrainHeight, root) {
  // Use the existing terrain height system - if there's a hill in the area, it will naturally appear
  // We just need to ensure the terrain mesh covers the district area
  // The existing terrain from sfworld.js should handle this
  
  // Add a subtle height variation marker if needed
  // For the hero core district, we rely on the existing DEM-based terrain
  // but we can add a small "notable hill" as a prop if the terrain is flat
  
  // Check if terrain has sufficient variation; if not, add a small hill prop
  // We'll place a "Terrain Highlight" marker at one location
  const testX = (rnd ? rnd.next() : Math.random()) * CORE_HALF * 0.6;
  const testZ = (rnd ? rnd.next() : Math.random()) * CORE_HALF * 0.6;
  if (inCore(testX, testZ)) {
    const h = terrainHeight(testX, testZ);
    // If terrain is relatively flat (below 15m), add a small artificial hill
    if (h < 15) {
      // Small conical hill
      const hillGeo = new THREE.ConeGeometry(30, 12, 12);
      const hillMat = new THREE.MeshStandardMaterial({ 
        color: 0x2d5a27, roughness: 0.8, metalness: 0.1, 
        envMapIntensity: 0.5 
      });
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(testX, h + 6, testZ); // 6m height
      hill.rotation.x = -Math.PI / 2;
      root.add(hill);
      
      // Add some trees on the hill
      for (let j = 0; j < 3; j++) {
        const leafGeo = new THREE.ConeGeometry(1, 2, 6);
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x1a4a1a, roughness: 0.9, metalness: 0.05 });
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        const offsetX = (j - 1) * 8;
        const offsetZ = j % 2 === 0 ? 5 : -5;
        leaf.position.set(testX + offsetX, h + 8 + j * 1, testZ + offsetZ);
        leaf.rotation.x = -Math.PI / 2;
        root.add(leaf);
      }
    }
  }
}

// Add trees along streets within the district
function addDistrictTrees(scene, rnd, terrainHeight, root) {
  const LINES = Array.from({ length: 12 }, (_, i) => -605 + 110 * i);
  const SW = 25;
  
  // Tree positions on sidewalks within core
  const treePositions = [];
  
  for (const l of LINES) {
    for (let m = -300; m <= 300; m += 30) {
      for (const side of [-1, 1]) {
        const t = (m + 300) / 600; // 0 to 1
        const cx = l;
        const cz = m + 22 + side * (SW - 1);
        if (inCore(cx, cz) && terrainHeight(cx, cz) > 0.4) {
          treePositions.push({ x: cx, z: cz, side });
        }
      }
    }
  }
  
  // Only place a subset of trees
  const treeCount = Math.min(treePositions.length, 40);
  const treeTrunkG = new THREE.CylinderGeometry(0.1, 0.16, 2.6, 6);
  treeTrunkG.translate(0, 1.2, 0);
  const treeLeafG = new THREE.ConeGeometry(1.5, 3.2, 7);
  treeLeafG.translate(0, 3.9, 0);
  
  const trunkM = new THREE.InstancedMesh(treeTrunkG, new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9, metalness: 0.05 }), treeCount);
  const leafM = new THREE.InstancedMesh(treeLeafG, new THREE.MeshStandardMaterial({ color: 0x1f4a2a, roughness: 0.85, metalness: 0.02 }), treeCount);
  
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const pos = treePositions[i];
    const y = terrainHeight(pos.x, pos.z);
    dummy.position.set(pos.x, y, pos.z);
    dummy.rotation.set(0, (i * 0.7) % (Math.PI * 2), 0);
    dummy.scale.setScalar(0.85 + (i % 5) * 0.07);
    dummy.updateMatrix();
    trunkM.setMatrixAt(i, dummy.matrix);
    leafM.setMatrixAt(i, dummy.matrix);
  }
  
  trunkM.castShadow = false; trunkM.receiveShadow = false;
  leafM.castShadow = false; leafM.receiveShadow = false;
  
  root.add(trunkM, leafM);
}

// Add overhead wires/poles if cheap
function addOverheadWires(scene, rnd, root) {
  const LINES = Array.from({ length: 12 }, (_, i) => -605 + 110 * i);
  
  // Simple overhead wire representation: just a few pole pairs with lines
  const wirePoleCount = 10;
  
  for (let i = 0; i < wirePoleCount; i++) {
    // Place poles at regular intervals along a road
    const lineIdx = i % (LINES.length - 1);
    const l = LINES[lineIdx];
    const m = -300 + (i * 70); // space them out
    
    for (const side of [-1, 1]) {
      const px = l + side * 1.1;
      const pz = m + 22;
      
      if (!inCore(px, pz)) continue;
      
      const y = terrainHeight(px, pz) + 3.4;
      
      // Pole
      const poleGeo = new THREE.CylinderGeometry(0.05, 0.08, 4, 6);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.7, roughness: 0.5 });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(px, y, pz);
      pole.rotation.x = -Math.PI / 2;
      root.add(pole);
      
      // Wire (simple line between two poles)
      if (i < wirePoleCount - 1) {
        const wireGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(px, y + 0.1, pz),
          new THREE.Vector3(px + (LINES[lineIdx + 1] - l) * 0.1, y + 0.1, pz + 22)
        ]);
        const wireMat = new THREE.LineBasicMaterial({ color: 0x888888 });
        const wire = new THREE.Line(wireGeo, wireMat);
        root.add(wire);
      }
    }
  }
}

// ---- backdrop: distant skyline ring around the district
export function buildBackdrop(scene, terrainHeight) {
  const root = new THREE.Group(); root.name = 'backdrop';
  root.frustumCulled = false;
  const CORE_HALF = 350;
  const ringR = CORE_HALF + 200; // 550 m radius ring
  const skylineMat = new THREE.MeshBasicMaterial({ color: 0x050509, side: THREE.DoubleSide, depthWrite: false });
  const skylineGeo = new THREE.CylinderGeometry(ringR, ringR, 80, 32, 1, true);
  const skyline = new THREE.Mesh(skylineGeo, skylineMat);
  skyline.position.y = 40;
  root.add(skyline);
  // Add some simple building silhouettes on the ring
  for (let i = 0; i < 40; i++) {
    const angle = (i / 40) * Math.PI * 2;
    const x = Math.cos(angle) * ringR;
    const z = Math.sin(angle) * ringR;
    const w = 8 + Math.random() * 12;
    const h = 20 + Math.random() * 40;
    const bGeo = new THREE.BoxGeometry(w, h, 12);
    const bMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x08080c), side: THREE.DoubleSide });
    const b = new THREE.Mesh(bGeo, bMat);
    b.position.set(x, h / 2, z);
    b.rotation.y = -angle;
    root.add(b);
  }
  scene.add(root);
  return root;
}

// ---- street trees (simple instanced) along district roads
export function buildStreetTrees(scene, terrainHeight, rnd) {
  const root = new THREE.Group(); root.name = 'street-trees';
  root.frustumCulled = false;
  const CORE_HALF = 350;
  const trunkG = new THREE.CylinderGeometry(0.1, 0.16, 2.6, 6);
  trunkG.translate(0, 1.3, 0);
  const leafG = new THREE.IcosahedronGeometry(1.55, 1);
  leafG.translate(0, 2.6 + 1.1, 0);
  const trunkM = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x2c2118, roughness: 0.95 }), 80);
  const leafM = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: 0x16301f, roughness: 0.9, metalness: 0.05, flatShading: true }), 80);
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3();
  let idx = 0;
  for (let i = 0; i < 80; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 100 + Math.random() * 240;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.abs(x) > CORE_HALF - 20 || Math.abs(z) > CORE_HALF - 20) continue;
    const y = terrainHeight(x, z);
    if (y < 0.4) continue;
    V.set(x, y, z); SC.set(0.8 + Math.random() * 0.5, 0.8 + Math.random() * 0.5, 0.8 + Math.random() * 0.5); M.compose(V, Q, SC);
    trunkM.setMatrixAt(idx, M); leafM.setMatrixAt(idx, M);
    idx++;
    if (idx >= 80) break;
  }
  trunkM.count = idx; leafM.count = idx;
  trunkM.instanceMatrix.needsUpdate = true; leafM.instanceMatrix.needsUpdate = true;
  root.add(trunkM, leafM);
  scene.add(root);
  return root;
}

// BASE textures for facade generation (simple color fills)
const BASE = [
  ['#7a4331', '#643829', '#8a523c'],   // 0 brick
  ['#8a8275', '#6f675c', '#9a9080'],   // 1 stone / concrete
  ['#122236', '#0c1a2b', '#182c4c'],   // 2 glass tower
  ['#343c48', '#272e38', '#3f4956'],   // 3 modern panel
];

// RNG helper that works with the module's seed
export function createRng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
