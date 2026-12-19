// SF Underground - garage showroom: a neon-lit turntable to show off your build.
import * as THREE from '../vendor/three-bundle.js';

export function buildShowroom(env) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04050a);
  scene.environment = env;
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 100);

  scene.add(new THREE.AmbientLight(0x7788bb, 0.22));
  const key = new THREE.SpotLight(0xfff2e0, 210, 46, 0.55, 0.85, 1.9);
  key.position.set(2.5, 9.5, 7); key.target.position.set(0, 0.5, 0); scene.add(key, key.target);
  const cyan = new THREE.PointLight(0x19e3ff, 16, 20, 2); cyan.position.set(-5.5, 3.2, -3.5); scene.add(cyan);
  const magenta = new THREE.PointLight(0xff2bd6, 16, 20, 2); magenta.position.set(5.5, 2.8, -4.5); scene.add(magenta);
  const warm = new THREE.PointLight(0xff9c55, 7, 16, 2); warm.position.set(0, 1.4, 6.5); scene.add(warm);

  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 56), new THREE.MeshStandardMaterial({ color: 0x090b12, roughness: 0.2, metalness: 0.7, envMapIntensity: 1.2 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new THREE.GridHelper(26, 26, 0x1d5c72, 0x131b28);
  grid.position.y = 0.012; grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);

  // turntable
  const table = new THREE.Group(); scene.add(table);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.7, 0.14, 72), new THREE.MeshStandardMaterial({ color: 0x141824, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.1 }));
  disc.position.y = 0.07; table.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.045, 8, 90), new THREE.MeshBasicMaterial({ color: 0x19e3ff, toneMapped: false }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.145; scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.025, 6, 80), new THREE.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.146; table.add(ring2);

  // backdrop wall + neon tubes
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 18, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x05070e, roughness: 0.9, metalness: 0.1, side: THREE.BackSide }));
  wall.position.y = 7; scene.add(wall);
  const tubeCols = [0x19e3ff, 0xff2bd6, 0x8a5cff, 0x19e3ff, 0x2f6bff, 0xff2bd6, 0x19e3ff, 0x8a5cff, 0xff2bd6];
  tubeCols.forEach((col, i) => {
    if (i === 4) return; // keep the centre behind the car clear for the sign
    const a = Math.PI * (0.5 + (i - 4) * 0.19) + Math.PI; // spread across the back
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.16, 9.5, 0.16), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
    tube.position.set(Math.cos(a) * 13.2, 5.2, Math.sin(a) * 13.2 + 2); // shifted so the wall curves behind the car
    scene.add(tube);
  });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(12.6, 0.07, 6, 72, Math.PI * 1.15), new THREE.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false }));
  arc.rotation.x = Math.PI / 2; arc.rotation.z = Math.PI * 0.92; arc.position.set(0, 7.6, 2); scene.add(arc);

  // sign on the back wall
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 128px "Arial Black", Impact, sans-serif';
  g.shadowColor = '#19e3ff'; g.shadowBlur = 34; g.fillStyle = '#19e3ff'; g.fillText('SF UNDERGROUND', 512, 92, 960);
  g.shadowBlur = 12; g.fillStyle = '#dffaff'; g.globalAlpha = 0.55; g.fillText('SF UNDERGROUND', 512, 92, 960); g.globalAlpha = 1;
  g.font = '700 34px "Arial Black", sans-serif'; g.shadowColor = '#ff2bd6'; g.shadowBlur = 16; g.fillStyle = '#ff6fe4'; g.fillText('T U N E R   L A B', 512, 186, 700);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  sign.position.set(0, 4.5, -11.6); sign.scale.setScalar(0.86); scene.add(sign);

  let car = null;
  function setCar(group) {
    if (car) table.remove(car);
    car = group;
    if (car) { car.position.set(0, 0.14, 0); car.rotation.set(0, 0, 0); table.add(car); }
  }
  let spin = 0, camZ = 8.7;
  function update(dt, time, dragging) {
    if (!dragging) spin += dt * 0.32;
    table.rotation.y = spin;
    camera.position.set(Math.sin(time * 0.16) * 0.5, 2.05 + (camZ - 8.7) * 0.1, camZ);
    camera.lookAt(0, 0.95, 0);
    ring.material.color.setHex(time % 4 < 2 ? 0x19e3ff : 0x18c8ff);
  }
  function addSpin(dx) { spin += dx * 0.012; }
  function resetView() { spin = 0; }
  function resize(aspect) {
    camera.aspect = aspect; camera.updateProjectionMatrix();
    camZ = 8.7 * (aspect < 1.2 ? 1 + (1.2 - aspect) * 0.72 : 1);
  }

  return { scene, camera, setCar, update, addSpin, resetView, resize };
}
