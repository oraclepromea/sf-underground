// SF Underground - Phase 5 landmark upgrades: real Transamerica Pyramid (faceted 4-sided pyramid + wings + spire),
// Golden Gate Park (Conservatory of Flowers, de Young tower, Japanese Tea Garden, Stow Lake) and Treasure Island.
// Uses the helper functions of addLandmarks() in sfworld.js (add, boxM, glowM, addCircle, addBox, LL, terrainHeight).
export function buildLandmarks5({ THREE, LL, terrainHeight, add, addBox, addCircle, boxM, glowM }) {
  const flat = new THREE.MeshStandardMaterial({ color: 0xd9d3c2, roughness: 0.68, metalness: 0.18, envMapIntensity: 0.6, emissive: 0x3a3222, emissiveIntensity: 0.22, flatShading: true });
  const wingM = boxM(0xbdb7a8, { roughness: 0.7 });

  // ---- Transamerica Pyramid, 600 Montgomery St (37.7952, -122.4028): 53 m square base, pyramid to 212 m, spire to 260 m
  function transamerica() {
    const [x, z] = LL(37.7952, -122.4028), y = terrainHeight(x, z) - 1.2;
    const half = 26.5, H = 212, ry = 0.02;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    // podium + lobby
    const podium = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 6, 14, half * 2 + 6), wingM); podium.position.y = 7; g.add(podium);
    // faceted 4-sided pyramid (flat-shaded faces, not a smooth cone)
    const apex = [0, H, 0], c = [[-half, 0, -half], [half, 0, -half], [half, 0, half], [-half, 0, half]];
    const pos = [];
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pos.push(a[0], a[1], a[2], b[0], b[1], b[2], apex[0], apex[1], apex[2]); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.computeVertexNormals();
    const pyr = new THREE.Mesh(pg, flat); g.add(pyr);
    // fine floor lines: a glowing amber band every 6 floors (reads as the window strips of the real tower)
    const bandM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdca0).multiplyScalar(1.5), toneMapped: false });
    for (let k = 4; k < 34; k++) {
      const yy = k * 6.1, t = yy / H, hw = half * (1 - t) + 0.25, bgeo = new THREE.BoxGeometry(hw * 2, 0.5, hw * 2);
      const b = new THREE.Mesh(bgeo, bandM); b.position.y = yy; b.rotation.y = Math.PI / 4; b.scale.set(1.0, 1, 1.0); g.add(b);
    }
    // east and west elevator wings (the two "wings" of the real building) reach ~150 m
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(7.5, 148, 13), wingM); w.position.set(s * (half * 0.62), 74 + 7, 0); g.add(w);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.2, 14), flat); cap.position.set(s * (half * 0.62), 152, 0); g.add(cap);
    }
    // crown + spire (212 m -> 260 m)
    const neck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 12, 5.5), wingM); neck.position.y = H + 5; g.add(neck);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 40, 4), flat); spire.position.y = H + 30; spire.rotation.y = Math.PI / 4; g.add(spire);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), glowM(0xff4030, 2.4)); tip.position.y = H + 51; g.add(tip);
    // red aviation beacons on the wings
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), glowM(0xff3020, 2.2)); l.position.set(s * (half * 0.62), 154, 0); g.add(l); }
    addCircle(x, z, 33);
    return g;
  }

  // ---- Golden Gate Park: Conservatory of Flowers, de Young tower, Japanese Tea Garden pagoda, Stow Lake, lawns
  function goldenGatePark() {
    const white = boxM(0xe8e4d8, { roughness: 0.55, metalness: 0.15 });
    const glassG = new THREE.MeshStandardMaterial({ color: 0xbfe0d8, roughness: 0.18, metalness: 0.35, envMapIntensity: 1.3, emissive: 0x2a5a50, emissiveIntensity: 0.5 });
    // Conservatory of Flowers (37.7725, -122.4600)
    {
      const [x, z] = LL(37.7725, -122.4600), y = terrainHeight(x, z);
      add(new THREE.BoxGeometry(64, 9, 24), white, x, y + 4.5, z, 0.18);
      add(new THREE.BoxGeometry(40, 9, 16), glassG, x, y + 10.5, z, 0.18);
      const dome = add(new THREE.SphereGeometry(11, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassG, x, y + 14, z); dome.scale.set(1, 1.15, 1);
      add(new THREE.CylinderGeometry(11.3, 11.6, 1.0, 18), white, x, y + 14, z);
      for (const s of [-1, 1]) { const w = add(new THREE.SphereGeometry(6.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), glassG, x + s * 9 * Math.cos(0.18), y + 14, z - s * 9 * Math.sin(0.18)); w.scale.set(1, 1.2, 1); }
      addCircle(x, z, 30);
    }
    // de Young Museum and its twisted copper tower (37.7715, -122.4685)
    {
      const [x, z] = LL(37.7715, -122.4685), y = terrainHeight(x, z), copper = boxM(0x8a5a3c, { roughness: 0.5, metalness: 0.55, envMapIntensity: 0.9 });
      add(new THREE.BoxGeometry(78, 15, 36), boxM(0xb9ada0, { roughness: 0.6, metalness: 0.3 }), x, y + 7.5, z, 0.12);
      const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(9 - 3.2 * t, t * 44)); }
      const tower = add(new THREE.LatheGeometry(pts, 6), copper, x + 22, y + 15, z - 4); tower.rotation.y = 0.5;
      addCircle(x + 8, z, 30);
    }
    // Japanese Tea Garden: five-tier pagoda and a red torii (37.7702, -122.4705)
    {
      const [x, z] = LL(37.7702, -122.4705), y = terrainHeight(x, z), red = boxM(0xb3271e, { roughness: 0.6 }), dark = boxM(0x2a2622), gold = boxM(0xd9b04a, { metalness: 0.5, roughness: 0.4 });
      for (let i = 0; i < 5; i++) { const w = 9 - i * 1.5, yy = y + 4 + i * 4.6; add(new THREE.BoxGeometry(w, 3.2, w), red, x, yy, z); add(new THREE.ConeGeometry(w * 0.95, 1.9, 4), dark, x, yy + 2.5, z, Math.PI / 4); if (i === 4) add(new THREE.CylinderGeometry(0.2, 0.25, 5, 6), gold, x, yy + 5.5, z); }
      const tx = x + 16, tz = z + 8, ty = terrainHeight(tx, tz);
      for (const s of [-2.4, 2.4]) add(new THREE.CylinderGeometry(0.32, 0.38, 7, 8), red, tx + s, ty + 3.5, tz);
      add(new THREE.BoxGeometry(7.4, 0.45, 0.6), red, tx, ty + 7.1, tz); add(new THREE.BoxGeometry(6.2, 0.4, 0.5), red, tx, ty + 6.0, tz);
    }
    // Stow Lake (37.7695, -122.4760) and lawns with a warm night glow of the park lamps
    {
      const [x, z] = LL(37.7695, -122.4760), y = terrainHeight(x, z) + 0.35;
      const lake = add(new THREE.CircleGeometry(52, 26), new THREE.MeshStandardMaterial({ color: 0x0c2438, roughness: 0.08, metalness: 0.8, envMapIntensity: 1.8 }), x, y, z); lake.rotation.x = -Math.PI / 2;
      const isl = add(new THREE.ConeGeometry(16, 7, 10), boxM(0x2f6a3a, { roughness: 0.95 }), x, y + 3.2, z);
      for (const [la, lo, r] of [[37.7682, -122.4725, 60], [37.7665, -122.4660, 54], [37.7688, -122.4820, 48], [37.7705, -122.4550, 40]]) {
        const [lx, lz] = LL(la, lo), ly = terrainHeight(lx, lz) + 0.45;
        const lawn = add(new THREE.CircleGeometry(r, 20), boxM(0x2c5f34, { roughness: 0.96 }), lx, ly, lz); lawn.rotation.x = -Math.PI / 2;
      }
      // park lamps along John F. Kennedy Drive
      const lampM = glowM(0xffd9a0, 2.1), poleM = boxM(0x1c1f26, { metalness: 0.7, roughness: 0.5 });
      for (let i = 0; i < 10; i++) {
        const [lx, lz] = LL(37.7702 + (i % 2 ? 0.0008 : -0.0008), -122.4820 + i * 0.0026), ly = terrainHeight(lx, lz);
        add(new THREE.CylinderGeometry(0.08, 0.11, 4.8, 5), poleM, lx, ly + 2.4, lz);
        add(new THREE.SphereGeometry(0.32, 8, 6), lampM, lx, ly + 5.0, lz);
      }
    }
  }

  // ---- Treasure Island: Administration building rotunda and two hangars beside the new street grid
  function treasureIsland() {
    const [x, z] = LL(37.8245, -122.3712), y = terrainHeight(x, z);
    add(new THREE.CylinderGeometry(13, 14, 11, 16), boxM(0xd6cfbe), x, y + 5.5, z);
    add(new THREE.CylinderGeometry(15, 15, 1.2, 16), boxM(0x5a5f66), x, y + 11.6, z);
    add(new THREE.CylinderGeometry(9, 9, 4, 16), boxM(0xd6cfbe), x, y + 14, z);
    const dome = add(new THREE.SphereGeometry(9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), boxM(0x8a8f8c, { metalness: 0.4, roughness: 0.5 }), x, y + 16, z);
    add(new THREE.CylinderGeometry(0.3, 0.3, 5, 6), glowM(0xffd68a, 1.6), x, y + 27, z);
    addCircle(x, z, 16);
  }

  return { transamerica, goldenGatePark, treasureIsland };
}
