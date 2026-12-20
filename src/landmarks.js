// SF Underground - San Francisco landmarks with richer geometry and night lighting.
import * as THREE from './three.js';

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const TEX = {};
function clockTexture() {
  if (TEX.clock) return TEX.clock;
  const c = cnv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#f4ecd2'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.strokeStyle = '#2a241a'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#2a241a'; g.font = '700 34px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillText(String(i), 128 + Math.sin(a) * 88, 128 - Math.cos(a) * 88); }
  g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 52, 128 - 30); g.stroke();
  g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 20, 128 - 84); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX.clock = t; return t;
}
function plaqueTexture(text) {
  const key = 'plaque' + text; if (TEX[key]) return TEX[key];
  const c = cnv(512, 128), g = c.getContext('2d');
  g.fillStyle = '#160b08'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#d9a827'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#f2c23a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 76px Georgia, serif'; g.fillText(text, 256, 68, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX[key] = t; return t;
}
function stripTexture() {
  if (TEX.strip) return TEX.strip;
  // warm lit window rows for the pyramid and towers
  let s = 99; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const c = cnv(128, 512), g = c.getContext('2d');
  g.fillStyle = '#0c0e13'; g.fillRect(0, 0, 128, 512);
  for (let y = 6; y < 506; y += 13) for (let x = 6; x < 122; x += 15) {
    if (rnd() < 0.42) { g.fillStyle = rnd() < 0.8 ? '#ffe0a0' : '#cfe8ff'; g.fillRect(x, y, 9, 6); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX.strip = t; return t;
}
function arcadeTexture() {
  if (TEX.arc) return TEX.arc;
  const c = cnv(512, 128), g = c.getContext('2d');
  g.fillStyle = '#c9bfa8'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 8; i++) {
    const x = i * 64 + 10, gr = g.createLinearGradient(0, 20, 0, 112);
    if (i % 3 !== 1) { gr.addColorStop(0, '#ffe2a6'); gr.addColorStop(1, '#c98a44'); } else { gr.addColorStop(0, '#152033'); gr.addColorStop(1, '#0a111c'); }
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, 114); g.lineTo(x, 52); g.arc(x + 22, 52, 22, Math.PI, 0); g.lineTo(x + 44, 114); g.closePath(); g.fill();
    g.strokeStyle = '#8c8472'; g.lineWidth = 4; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX.arc = t; return t;
}
function houseWallTexture(hex) {
  const key = 'hw' + hex; if (TEX[key]) return TEX[key];
  const c = cnv(256, 256), g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 2, 256);
  for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, y, 256, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX[key] = t; return t;
}

export function addLandmarks(ctx) {
  const { scene, terrainHeight, addBox, addCircle } = ctx;
  const root = new THREE.Group(); root.name = 'landmarks'; scene.add(root);
  const beacons = [];
  const mat = (o) => new THREE.MeshStandardMaterial(o);
  const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; };

  // =============================================================== Transamerica Pyramid
  {
    const g = new THREE.Group(); g.position.set(330, terrainHeight(330, -330) - 0.5, -330); root.add(g);
    const pale = mat({ color: 0xe6e0d2, roughness: 0.62, metalness: 0.12, envMapIntensity: 0.8 });
    const winMat = mat({ color: 0x9a968c, roughness: 0.5, metalness: 0.3, map: stripTexture(), emissiveMap: stripTexture(), emissive: new THREE.Color(0xffffff), emissiveIntensity: 1.1 });
    add(g, new THREE.BoxGeometry(58, 16, 58), mat({ color: 0x6d6a62, roughness: 0.7 }), 0, 8, 0);
    add(g, new THREE.BoxGeometry(46, 36, 46), winMat, 0, 34, 0);
    add(g, new THREE.BoxGeometry(40, 30, 40), winMat, 0, 67, 0);
    const tower = add(g, new THREE.ConeGeometry(30, 200, 4, 1), pale, 0, 70 + 100, 0, 0, Math.PI / 4);
    tower.scale.set(1, 1, 1);
    // window bands on the pyramid: thin emissive strips on two visible faces
    const bandMat = new THREE.MeshBasicMaterial({ color: 0xffe4b0, toneMapped: false, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 16; i++) {
      const t = i / 16, y = 86 + t * 170, s = 30 * (1 - (y - 70) / 200) * 1.32;
      for (let f = 0; f < 4; f++) {
        const bnd = add(g, new THREE.BoxGeometry(s, 0.9, 0.6), bandMat, 0, y, 0);
        bnd.rotation.y = f * Math.PI / 2 + Math.PI / 4; bnd.translateZ(s + 0.4);
        bnd.rotation.y = f * Math.PI / 2 + Math.PI / 4;
      }
    }
    // elevator wings
    for (const sx of [-1, 1]) { add(g, new THREE.BoxGeometry(6.5, 66, 9), pale, sx * 16.5, 64, 0); add(g, new THREE.BoxGeometry(9, 46, 6.5), pale, 0, 55, sx * 16.5); }
    add(g, new THREE.CylinderGeometry(0.7, 1.3, 34, 8), pale, 0, 286, 0);
    const bc = add(g, new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(2.2), toneMapped: false }), 0, 304, 0);
    beacons.push({ mesh: bc, rate: 1.3, phase: 0.4 });
    addBox(330, -330, 30, 30);
  }

  // =============================================================== Coit Tower
  {
    const cx = -220, cz = 110, y0 = terrainHeight(cx, cz);
    const g = new THREE.Group(); g.position.set(cx, y0 - 0.3, cz); root.add(g);
    const cream = mat({ color: 0xe4dcc6, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.5 });
    add(g, new THREE.CylinderGeometry(11.5, 13.5, 4, 24), cream, 0, 2, 0);
    const pts = [[8.2, 4], [7.4, 30], [7.0, 44], [8.4, 47], [8.4, 50], [7.4, 52], [4.6, 54], [3.2, 58], [0.6, 60]].map(([r, y]) => new THREE.Vector2(r, y));
    add(g, new THREE.LatheGeometry(pts, 22), cream, 0, 0, 0);
    // fluting ribs
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; add(g, new THREE.BoxGeometry(0.9, 38, 0.9), cream, Math.cos(a) * 7.8, 23, Math.sin(a) * 7.8, 0, -a, 0); }
    // lantern crown arches glowing
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd58a).multiplyScalar(1.8), toneMapped: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(g, new THREE.BoxGeometry(2.4, 3.2, 0.3), glow, Math.cos(a) * 6.9, 40, Math.sin(a) * 6.9, 0, -a + Math.PI / 2, 0); }
    const bc = add(g, new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a3a).multiplyScalar(2.2), toneMapped: false }), 0, 61.5, 0);
    beacons.push({ mesh: bc, rate: 1.1, phase: 1.2 });
    addCircle(cx, cz, 14);
  }

  // =============================================================== Painted Ladies
  {
    const pastel = ['#e8b7c6', '#9fd4e8', '#f2dca0', '#b6e3c0', '#e9c3a0', '#c9b8ea'];
    const trim = mat({ color: 0xf4f1e8, roughness: 0.75 });
    const roofM = mat({ color: 0x2f3138, roughness: 0.6, metalness: 0.25 });
    const winGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc878).multiplyScalar(1.4), toneMapped: false });
    const winDark = mat({ color: 0x101826, roughness: 0.25, metalness: 0.6, envMapIntensity: 1.2 });
    for (let i = 0; i < 6; i++) {
      const hx = -332, hz = 300 + i * 12.6, y0 = terrainHeight(hx, hz) - 0.3;
      const g = new THREE.Group(); g.position.set(hx, y0, hz); root.add(g);
      const wm = mat({ color: new THREE.Color(pastel[i]), roughness: 0.8, map: houseWallTexture(pastel[i]) });
      add(g, new THREE.BoxGeometry(14, 13, 10.6), wm, 0, 6.5, 0);
      add(g, new THREE.BoxGeometry(15, 0.9, 11.4), trim, 0, 13.2, 0); // cornice
      add(g, new THREE.BoxGeometry(15.2, 0.5, 11.6), trim, 0, 5.2, 0);
      // bay window tower (two storeys) on the east face
      add(g, new THREE.BoxGeometry(2.6, 9.6, 5.2), wm, 8.0, 5.6, 0);
      add(g, new THREE.BoxGeometry(3.0, 0.5, 5.8), trim, 8.0, 10.5, 0);
      add(g, new THREE.BoxGeometry(2.9, 0.6, 5.6), trim, 8.0, 4.0, 0);
      // gable roof
      const roof = add(g, new THREE.ConeGeometry(8.6, 4.6, 4), roofM, 0, 15.9, 0, 0, Math.PI / 4); roof.scale.set(1.16, 1, 0.9);
      add(g, new THREE.BoxGeometry(2.4, 0.5, 2.4), trim, 0, 14.2, 0); // gable ornament
      // windows and door (east side glows)
      for (let k = 0; k < 3; k++) for (let f = 0; f < 2; f++) {
        const lit = (i * 7 + k * 3 + f) % 3 !== 0;
        add(g, new THREE.BoxGeometry(0.12, 2.3, 1.5), lit ? winGlow : winDark, 7.06, 8.2 + f * 3.4 - 1.5 + 1.5, -3.2 + k * 3.2);
        add(g, new THREE.BoxGeometry(0.12, 2.0, 1.4), lit ? winDark : winGlow, 9.32, 4.2 + f * 3.4, -1.5 + k * 1.5);
      }
      // stairs
      for (let s = 0; s < 4; s++) add(g, new THREE.BoxGeometry(1.6 + s * 0.4, 0.4, 3.2), trim, 7.6 - s * 0.35, 0.2 + s * 0.4, 0);
      addBox(hx, hz, 7.2, 5.4);
    }
    // park in front of the houses
    const park = add(root, new THREE.BoxGeometry(84, 0.3, 84), mat({ color: 0x1c3a24, roughness: 0.95 }), -220, terrainHeight(-220, 330) + 0.05, 330);
    park.rotation.x = 0; 
    const treeM = mat({ color: 0x1c3d26, roughness: 0.9, flatShading: true });
    let s = 5; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 26; i++) {
      const tx = -258 + rnd() * 76, tz = 292 + rnd() * 76, ty = terrainHeight(tx, tz);
      add(root, new THREE.CylinderGeometry(0.22, 0.34, 3.4, 6), mat({ color: 0x33261a, roughness: 0.95 }), tx, ty + 1.6, tz);
      add(root, new THREE.IcosahedronGeometry(2.3 + rnd() * 1.2, 1), treeM, tx, ty + 5.0, tz);
    }
  }

  // =============================================================== Chinatown Dragon Gate
  {
    const gx = 55, gz = -330, y0 = terrainHeight(gx, gz);
    const g = new THREE.Group(); g.position.set(gx, y0, gz); root.add(g);
    const red = mat({ color: 0xb01f24, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.8 });
    const green = mat({ color: 0x1e7a4c, roughness: 0.45, metalness: 0.3, envMapIntensity: 0.9 });
    const gold = mat({ color: 0xe8b93a, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.6 });
    const stone = mat({ color: 0x8c8b86, roughness: 0.85 });
    const lantern = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a2a).multiplyScalar(2.0), toneMapped: false });
    for (const sx of [-1, 1]) {
      add(g, new THREE.BoxGeometry(2.4, 1.3, 2.4), stone, sx * 9.8, 0.65, 0);
      add(g, new THREE.CylinderGeometry(0.52, 0.6, 7.4, 12), red, sx * 9.8, 4.2, 0);
      add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.5, 12), gold, sx * 9.8, 1.6, 0);
      // main roof cap on each column
      add(g, new THREE.BoxGeometry(3.2, 0.45, 3.2), green, sx * 9.8, 8.15, 0);
      add(g, new THREE.ConeGeometry(2.3, 1.1, 4), green, sx * 9.8, 8.85, 0, 0, Math.PI / 4);
      add(g, new THREE.SphereGeometry(0.28, 8, 6), gold, sx * 9.8, 9.5, 0);
      // hanging lanterns
      add(g, new THREE.SphereGeometry(0.55, 10, 8), lantern, sx * 6.8, 5.6, 0);
      add(g, new THREE.BoxGeometry(0.7, 0.12, 0.3), gold, sx * 6.8, 6.25, 0);
      add(g, new THREE.BoxGeometry(0.02, 1.2, 0.02), gold, sx * 6.8, 6.9, 0);
    }
    // beams
    add(g, new THREE.BoxGeometry(22.4, 0.75, 1.1), red, 0, 7.5, 0);
    add(g, new THREE.BoxGeometry(20.6, 0.6, 1.0), red, 0, 6.2, 0);
    for (const sx of [-1, 1]) { add(g, new THREE.BoxGeometry(0.7, 1.8, 0.9), gold, sx * 3.4, 6.85, 0); }
    // tiled roofs with upturned eaves
    const mkRoof = (y, w, d) => {
      add(g, new THREE.BoxGeometry(w, 0.42, d), green, 0, y, 0);
      add(g, new THREE.BoxGeometry(w * 0.86, 0.34, d * 0.62), green, 0, y + 0.42, 0);
      add(g, new THREE.BoxGeometry(w * 0.9, 0.16, 0.3), gold, 0, y + 0.62, 0);
      for (const sx of [-1, 1]) {
        add(g, new THREE.BoxGeometry(2.0, 0.3, d * 0.92), green, sx * (w / 2 + 0.7), y + 0.3, 0, 0, 0, sx * 0.42);
        add(g, new THREE.SphereGeometry(0.26, 8, 6), gold, sx * (w / 2 + 1.55), y + 0.72, 0);
      }
    };
    mkRoof(8.05, 24.6, 2.6);
    mkRoof(9.6, 16.4, 2.3);
    // plaque
    const pl = add(g, new THREE.PlaneGeometry(7.4, 1.85), new THREE.MeshBasicMaterial({ map: plaqueTexture('CHINATOWN'), toneMapped: false }), 0, 7.5, 0.58);
    const pl2 = add(g, new THREE.PlaneGeometry(7.4, 1.85), pl.material, 0, 7.5, -0.58, 0, Math.PI, 0);
    const lg = new THREE.PointLight(0xff6a3a, 22, 26, 2); lg.position.set(0, 5.5, 0); g.add(lg);
    addCircle(gx - 9.8, gz, 1.35); addCircle(gx + 9.8, gz, 1.35);
  }

  // =============================================================== Ferry Building
  {
    const g = new THREE.Group(); g.position.set(592, terrainHeight(592, -592), -592); g.rotation.y = -Math.PI / 4; root.add(g);
    const wall = mat({ color: 0xcfc6b2, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.5 });
    const roofM = mat({ color: 0x4a5560, roughness: 0.6, metalness: 0.4 });
    const arc = mat({ map: arcadeTexture(), emissiveMap: arcadeTexture(), emissive: new THREE.Color(0xffffff), emissiveIntensity: 1.25, roughness: 0.7 });
    add(g, new THREE.BoxGeometry(72, 15, 24), arc, 0, 7.5, 0);
    add(g, new THREE.BoxGeometry(74, 1.2, 26), wall, 0, 15.4, 0);
    add(g, new THREE.BoxGeometry(72, 1.4, 14), roofM, 0, 16.8, 0);
    // central clock tower
    add(g, new THREE.BoxGeometry(13, 20, 13), wall, 0, 21, 0);
    add(g, new THREE.BoxGeometry(11.4, 9, 11.4), arc, 0, 35, 0);
    add(g, new THREE.BoxGeometry(12.6, 1.0, 12.6), wall, 0, 40, 0);
    add(g, new THREE.BoxGeometry(9.6, 12, 9.6), wall, 0, 46.5, 0);
    const cm = new THREE.MeshBasicMaterial({ map: clockTexture(), toneMapped: false });
    for (let i = 0; i < 4; i++) { const pl = add(g, new THREE.PlaneGeometry(7.4, 7.4), cm, 0, 46.5, 0); pl.rotation.y = i * Math.PI / 2; pl.translateZ(4.86); }
    add(g, new THREE.ConeGeometry(7.6, 8, 4), roofM, 0, 56.6, 0, 0, Math.PI / 4);
    add(g, new THREE.CylinderGeometry(0.25, 0.4, 6, 6), roofM, 0, 62.5, 0);
    const bc = add(g, new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a3a).multiplyScalar(2.2), toneMapped: false }), 0, 65.8, 0);
    beacons.push({ mesh: bc, rate: 0.9, phase: 2.1 });
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) add(g, new THREE.BoxGeometry(0.5, 5, 0.5), wall, sx * (30 - i * 1.2), 17.5, 6.2 - i * 1.6);
    addCircle(592, -592, 30);
  }

  // =============================================================== Golden Gate Bridge
  {
    const BX = -495, orange = mat({ color: 0xc0362c, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.7 });
    const deckM = mat({ color: 0x2b2e35, roughness: 0.7, metalness: 0.4 });
    const g = new THREE.Group(); root.add(g);
    add(g, new THREE.BoxGeometry(25, 1.4, 900), deckM, BX, 19, -1050);
    for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.7, 2.2, 900), orange, BX + sx * 12.2, 19.4, -1050);
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd48a).multiplyScalar(1.8), toneMapped: false });
    const lamps = [];
    for (let z = -620; z > -1480; z -= 34) for (const sx of [-1, 1]) lamps.push([BX + sx * 11.6, 21.6, z]);
    const lampGeo = new THREE.BoxGeometry(0.5, 0.5, 1.1);
    const lampInst = new THREE.InstancedMesh(lampGeo, lampM, lamps.length);
    const M = new THREE.Matrix4();
    lamps.forEach((p, i) => { M.makeTranslation(p[0], p[1], p[2]); lampInst.setMatrixAt(i, M); });
    g.add(lampInst);
    const lampPosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 2.4, 0.16), orange, lamps.length);
    lamps.forEach((p, i) => { M.makeTranslation(p[0], p[1] - 1.2, p[2]); lampPosts.setMatrixAt(i, M); });
    g.add(lampPosts);
    const mkTower = (tz) => {
      for (const sx of [-1, 1]) {
        const tx = BX + sx * 12.5;
        add(g, new THREE.BoxGeometry(5.4, 66, 5.4), orange, tx, 29, tz);
        add(g, new THREE.BoxGeometry(4.6, 44, 4.6), orange, tx, 84, tz);
        add(g, new THREE.BoxGeometry(3.8, 28, 3.8), orange, tx, 119, tz);
        add(g, new THREE.BoxGeometry(5.8, 1.4, 5.8), orange, tx, 62, tz);
        add(g, new THREE.BoxGeometry(5.0, 1.2, 5.0), orange, tx, 105, tz);
        add(g, new THREE.BoxGeometry(4.2, 1.0, 4.2), orange, tx, 132.4, tz);
        const bc = add(g, new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(2.2), toneMapped: false }), tx, 135, tz);
        beacons.push({ mesh: bc, rate: 0.8, phase: tz * 0.01 });
      }
      for (const [y, w] of [[40, 25], [68, 25], [90, 25], [112, 25], [124, 25]]) {
        add(g, new THREE.BoxGeometry(w, 2.4, 2.6), orange, BX, y, tz);
        add(g, new THREE.BoxGeometry(w * 0.72, 0.9, 2.9), orange, BX, y + 1.5, tz);
        add(g, new THREE.BoxGeometry(w * 0.44, 0.8, 3.1), orange, BX, y - 1.5, tz);
      }
    };
    mkTower(-770); mkTower(-1235);
    // main cables + suspender ropes
    const ropeM = mat({ color: 0x8a2c24, roughness: 0.6, metalness: 0.3 });
    const susp = [];
    for (const sx of [-1, 1]) {
      const x = BX + sx * 12.5;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 21, -610), new THREE.Vector3(x, 62, -690), new THREE.Vector3(x, 134, -770), new THREE.Vector3(x, 58, -1000), new THREE.Vector3(x, 134, -1235), new THREE.Vector3(x, 62, -1320), new THREE.Vector3(x, 21, -1490),
      ], false, 'catmullrom', 0.5);
      add(g, new THREE.TubeGeometry(curve, 64, 0.62, 6, false), ropeM, 0, 0, 0);
      const pts = curve.getPoints(56);
      for (const p of pts) { if (p.y > 22.5 && p.z < -620 && p.z > -1480) susp.push(p.clone()); }
    }
    const sGeo = new THREE.BoxGeometry(0.14, 1, 0.14);
    const sInst = new THREE.InstancedMesh(sGeo, ropeM, susp.length);
    const Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3();
    susp.forEach((p, i) => { const h = p.y - 20; V.set(p.x, 20 + h / 2, p.z); SC.set(1, h, 1); M.compose(V, Q, SC); sInst.setMatrixAt(i, M); });
    g.add(sInst);
    // anchor housings on land
    for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(34, 14, 16), mat({ color: 0x6b6a66, roughness: 0.85 }), BX, 12, sz > 0 ? -596 : -1505);
  }

  // =============================================================== Bay Bridge
  {
    const A = new THREE.Vector3(660, 26, -205), B = new THREE.Vector3(1650, 26, -340), dir = B.clone().sub(A).normalize(), len = A.distanceTo(B);
    const g = new THREE.Group(); root.add(g);
    const steel = mat({ color: 0x9aa1a8, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.8 });
    const deckM = mat({ color: 0x24272d, roughness: 0.75, metalness: 0.35 });
    const yaw = Math.atan2(dir.x, dir.z);
    const dg = new THREE.Group(); dg.position.copy(A); dg.rotation.y = yaw; g.add(dg);
    add(dg, new THREE.BoxGeometry(23, 1.6, len), deckM, 0, 0, len / 2 - 10);
    for (const sx of [-1, 1]) add(dg, new THREE.BoxGeometry(0.8, 2.6, len), steel, sx * 11.4, 0.2, len / 2 - 10);
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcfe6ff).multiplyScalar(1.8), toneMapped: false });
    const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8ecff).multiplyScalar(2.0), toneMapped: false });
    const leds = [];
    for (const tz of [150, 560]) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(dg, new THREE.BoxGeometry(3.4, 105, 3.4), steel, sx * 9.2, 46, tz + sz * 4.5);
      for (const [y, w] of [[36, 21], [62, 21], [86, 21], [98, 21]]) { add(dg, new THREE.BoxGeometry(w, 2.2, 2.4), steel, 0, y, tz - 4.5 + 9); add(dg, new THREE.BoxGeometry(w, 2.2, 2.4), steel, 0, y, tz); }
      for (const sx of [-1, 1]) { const bc = add(dg, new THREE.SphereGeometry(0.8, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(2.2), toneMapped: false }), sx * 9.2, 101, tz); beacons.push({ mesh: bc, rate: 0.75, phase: tz * 0.02 }); }
    }
    // cables and the LED light sculpture
    const ropeM = mat({ color: 0x7d848c, roughness: 0.5, metalness: 0.6 });
    for (const sx of [-1, 1]) {
      const x = sx * 9.2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, -8, 10), new THREE.Vector3(x, 40, 90), new THREE.Vector3(x, 93, 150), new THREE.Vector3(x, 30, 355), new THREE.Vector3(x, 93, 560), new THREE.Vector3(x, 40, 800), new THREE.Vector3(x, 8, 1080),
      ], false, 'catmullrom', 0.5);
      add(dg, new THREE.TubeGeometry(curve, 60, 0.55, 5, false), ropeM, 0, 0, 0);
      const pts = curve.getPoints(40);
      for (const p of pts) if (p.z > 40) leds.push(p.clone());
    }
    for (let z = 20; z < 1060; z += 26) for (const sx of [-1, 1]) leds.push(new THREE.Vector3(sx * 11.4, 2.4, z));
    const ledInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 6, 5), white, leds.length);
    const M = new THREE.Matrix4();
    leds.forEach((p, i) => { M.makeTranslation(p.x, p.y, p.z); ledInst.setMatrixAt(i, M); });
    dg.add(ledInst);
    // piers
    for (let z = 60; z < 1080; z += 130) add(dg, new THREE.BoxGeometry(20, 30, 8), mat({ color: 0x4c4f55, roughness: 0.9 }), 0, -18, z);
    // approach deck on land linking to the Embarcadero
    add(g, new THREE.BoxGeometry(23, 1.6, 60), deckM, 645, 16, -200, 0, 0.12, -0.18);
    for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(3, 16, 3), mat({ color: 0x55585e, roughness: 0.9 }), 636 + i * 9, 8, -196);
  }

  // =============================================================== Cable car
  let cable = null, cableMats = null;
  {
    const g = new THREE.Group(); root.add(g);
    const maroon = mat({ color: 0x7a1c22, roughness: 0.45, metalness: 0.35, envMapIntensity: 0.9 });
    const cream = mat({ color: 0xe8dfc4, roughness: 0.5, metalness: 0.1 });
    const roofM = mat({ color: 0x2a2622, roughness: 0.8 });
    const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc878).multiplyScalar(1.5), toneMapped: false });
    const lampM = new THREE.MeshBasicMaterial({ color: 0xfff2cc, toneMapped: false });
    add(g, new THREE.BoxGeometry(2.7, 1.0, 8.2), maroon, 0, 1.05, 0);
    add(g, new THREE.BoxGeometry(2.5, 1.5, 7.4), cream, 0, 2.3, 0);
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) add(g, new THREE.BoxGeometry(0.06, 0.85, 0.9), winM, sx * 1.27, 2.45, -2.9 + i * 1.15);
    add(g, new THREE.BoxGeometry(3.0, 0.22, 8.8), roofM, 0, 3.2, 0);
    for (const sz of [-1, 1]) { add(g, new THREE.BoxGeometry(2.4, 0.3, 0.5), maroon, 0, 0.85, sz * 4.2); add(g, new THREE.SphereGeometry(0.24, 8, 6), lampM, 0, 1.5, sz * 4.15); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 12); wg.rotateZ(Math.PI / 2); add(g, wg, roofM, sx * 1.15, 0.42, sz * 2.7); }
    const cl = new THREE.PointLight(0xffd9a0, 14, 18, 2); cl.position.set(0, 2.8, 0); g.add(cl);
    cable = { g, s: 0, dir: 1, z: -168.5, x0: -520, x1: 520 };
  }

  function update(dt, time) {
    for (const b of beacons) b.mesh.visible = Math.sin(time * b.rate * 3 + b.phase) > -0.2;
    if (cable) {
      cable.s += cable.dir * dt * 7.5;
      if (cable.s > 1) { cable.s = 1; cable.dir = -1; }
      if (cable.s < 0) { cable.s = 0; cable.dir = 1; }
      const x = cable.x0 + (cable.x1 - cable.x0) * cable.s;
      cable.g.position.set(x, terrainHeight(x, cable.z) + 0.02, cable.z);
      cable.g.rotation.y = cable.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  return { update };
}
