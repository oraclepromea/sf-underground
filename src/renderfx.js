// SF Underground - Phase 4 rendering pipeline (renderfx).
// Owns: renderer setup (pixel ratio cap 2, sRGB output, ACES, 2048 PCFSoft shadows), texture polish
// (mipmaps + anisotropic filtering), selective HDR bloom (neon, street lights, tail lights only),
// GTAO ambient occlusion, SMAA, final grade (ACES tone map, contrast, vignette, subtle chromatic
// aberration, dithering, radial speed blur), day/night light tuning and the Low/Medium/High quality
// switch with saved setting and weak-GPU auto pick.
import * as THREE from './three.js';
import { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, SMAAPass, GTAOPass } from './three.js';

const {
  Vector2, Color, WebGLRenderer, ACESFilmicToneMapping, SRGBColorSpace, PCFSoftShadowMap,
  LinearMipmapLinearFilter, LinearFilter, NearestFilter, NearestMipmapLinearFilter, NearestMipmapNearestFilter,
  ShaderMaterial, DirectionalLight, HemisphereLight, AdditiveBlending, NoBlending,
} = THREE;

export const QUALITY_NAMES = ['low', 'medium', 'high'];
export const QUALITY_KEY = 'sfu-render-quality-v1';
const BLOOM_LAYER = 1;

// Per-level render cost. Every level changes real GPU work, not only a label.
export const PROFILES = {
  low: {
    dpr: 1.0, shadows: 1024, shadowEvery: 2,
    bloom: false, bloomStrength: 0.0, bloomRadius: 0.4, bloomScale: 0.5,
    ao: false, aoScale: 0.5, aoSamples: 6,
    smaa: false, blurTaps: 0, ca: 0.6, vignette: 1.0,
  },
  medium: {
    dpr: 1.5, shadows: 2048, shadowEvery: 1,
    bloom: true, bloomStrength: 0.62, bloomRadius: 0.55, bloomScale: 0.5,
    ao: true, aoScale: 0.5, aoSamples: 8,
    smaa: true, blurTaps: 6, ca: 1.0, vignette: 1.0,
  },
  high: {
    dpr: 2.0, shadows: 2048, shadowEvery: 1,
    bloom: true, bloomStrength: 0.70, bloomRadius: 0.6, bloomScale: 1.0,
    ao: true, aoScale: 1.0, aoSamples: 16,
    smaa: true, blurTaps: 10, ca: 1.25, vignette: 1.0,
  },
};

// ------------------------------------------------------------------ renderer
export function createRenderer(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // Pixel ratio cap 2 (per-level caps are applied in applyResolution).
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  return renderer;
}

// ------------------------------------------------------------------ GPU detection
function gpuString(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  } catch (e) { return ''; }
}

// Weak GPUs (software GL, integrated graphics, phones, very low core/memory) pick Medium.
export function autoPickQuality(renderer, isMobile) {
  const s = gpuString(renderer).toLowerCase();
  const weak = /swiftshader|llvmpipe|software|microsoft basic|intel.*(hd|uhd) graphics|mali|adreno|powervr|videocore/.test(s);
  const strong = /nvidia|geforce|rtx|gtx|quadro|radeon|amd .*rx|apple m[1-9]|apple gpu|intel.*(iris|arc)/.test(s);
  if (isMobile) return 'low';
  if (weak) return 'medium';
  if (strong) return 'high';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  if (cores <= 2 || mem <= 2) return 'medium';
  return 'medium';
}

function resolveQuality(renderer, isMobile, onChange) {
  const q = String(location.search || '');
  const lock = /[?&]lock\b/.test(q);
  if (/[?&]hq\b/.test(q)) return { name: 'high', lock: true, auto: true, force: true };
  const m = /[?&]q=(low|medium|high)\b/.exec(q);
  if (m) return { name: m[1], lock, auto: false, force: false };
  try {
    const saved = localStorage.getItem(QUALITY_KEY);
    if (saved === 'low' || saved === 'medium' || saved === 'high') return { name: saved, lock, auto: false, force: false };
  } catch (e) { /* storage blocked: use auto pick */ }
  return { name: autoPickQuality(renderer, isMobile), lock, auto: true, force: false };
}

// ------------------------------------------------------------------ final composite shader
// Linear HDR scene (+AO) + selective bloom -> ACES -> sRGB -> grade, vignette, CA, dither, speed blur.
const CompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    uExposure: { value: 1.06 },
    uBloom: { value: 0.6 },
    uContrast: { value: 1.05 },
    uSaturation: { value: 1.08 },
    uVignette: { value: 1.0 },
    uCA: { value: 0.0007 },
    uSpeed: { value: 0.0 },
    uTime: { value: 0.0 },
    uDither: { value: 1.0 },
  },
  defines: { BLUR_TAPS: 6 },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform sampler2D tBloom;
    uniform float uExposure, uBloom, uContrast, uSaturation, uVignette, uCA, uSpeed, uTime, uDither;
    varying vec2 vUv;

    const mat3 sfuACESIn = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 sfuACESOut = mat3(
      vec3( 1.60475, -0.10208, -0.00327),
      vec3(-0.53108,  1.10813, -0.07276),
      vec3(-0.07367, -0.00605,  1.07602)
    );
    vec3 sfuRRTFit(vec3 v) {
      vec3 a = v * (v + 0.0245786) - 0.000090537;
      vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
      return a / b;
    }
    vec3 sfuAces(vec3 color) {
      color *= uExposure / 0.6;
      color = sfuACESIn * color;
      color = sfuRRTFit(color);
      color = sfuACESOut * color;
      return clamp(color, 0.0, 1.0);
    }
    vec3 sfuLin2Srgb(vec3 c) {
      return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
    }
    // scene sample with subtle chromatic aberration (grows toward the edges)
    vec3 sceneSample(vec2 p) {
      vec2 d = p - 0.5;
      float k = uCA * (0.3 + dot(d, d) * 2.4);
      float r = texture2D(tDiffuse, p - d * k).r;
      float g = texture2D(tDiffuse, p).g;
      float b = texture2D(tDiffuse, p + d * k).b;
      return vec3(r, g, b);
    }
    void main() {
      vec2 uv = vUv;
      vec3 col = sceneSample(uv);
      // radial speed blur: zero at the centre, strongest at the edges and when boosting
      #if BLUR_TAPS > 0
      if (uSpeed > 0.004) {
        vec2 dir = uv - 0.5;
        float edge = smoothstep(0.06, 0.52, length(dir));
        float amt = uSpeed * edge;
        vec3 acc = col;
        float wsum = 1.0;
        for (int i = 1; i <= BLUR_TAPS; i++) {
          float f = float(i) / float(BLUR_TAPS);
          vec2 p = 0.5 + dir * (1.0 - amt * 0.11 * f);
          float w = 1.0 - f * 0.55;
          acc += sceneSample(p) * w;
          wsum += w;
        }
        col = acc / wsum;
      }
      #endif
      // selective bloom (neon, street lights, tail lights only)
      col += texture2D(tBloom, uv).rgb * uBloom;
      // tone map + encode
      col = sfuLin2Srgb(sfuAces(col));
      // grade in display space: contrast + saturation
      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = clamp(col, 0.0, 1.0);
      // vignette
      vec2 vc = (uv - 0.5) * vec2(1.0, 0.86);
      float vig = smoothstep(0.86, 0.28, length(vc));
      col *= mix(1.0, 0.62 + vig * 0.38, 0.55 * uVignette);
      // dither to stop banding in dark gradients
      float n = fract(sin(dot(gl_FragCoord.xy + uTime * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * (1.2 / 255.0) * uDither;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

// ------------------------------------------------------------------ post FX
export function createRenderFX({ renderer, world, showroom, cameras, mobile = false }) {
  const w0 = Math.max(2, window.innerWidth), h0 = Math.max(2, window.innerHeight);
  const resolved = resolveQuality(renderer, mobile);
  let quality = resolved.name;
  let profile = PROFILES[quality];
  let locked = !!resolved.lock;
  let forced = !!resolved.force;
  let renderScale = 1;
  let view = { scene: world.scene, camera: cameras.menu };
  let aoOn = profile.ao;
  let bloomOn = profile.bloom;
  let dayMode = false;
  let onChange = null;
  let scanT = 0, frameNo = 0, lastScanCount = -1;
  let blurCur = 0;
  let maxAniso = 8;
  try { maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4); } catch (e) { /* default */ }

  // ---------- post-processing chain
  const postComposer = new EffectComposer(renderer);
  const renderPass = new RenderPass(world.scene, cameras.menu);
  postComposer.addPass(renderPass);

  const gtao = new GTAOPass(world.scene, cameras.menu, w0, h0, undefined,
    { radius: 0.85, distanceExponent: 1.4, thickness: 1.0, scale: 1.0, samples: profile.aoSamples, distanceFallOff: 1.0, screenSpaceRadius: false },
    { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 8 });
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  postComposer.addPass(gtao);

  const composite = new ShaderPass(CompositeShader);
  composite.material.uniforms.tBloom.value = null;
  postComposer.addPass(composite);

  const smaa = new SMAAPass(w0, h0);
  postComposer.addPass(smaa);

  // ---------- selective bloom chain (emitters on layer 1 only)
  const bloomComposer = new EffectComposer(renderer);
  const bloomRenderPass = new RenderPass(world.scene, cameras.menu);
  bloomRenderPass.clearColor = new Color(0x000000);
  bloomRenderPass.clearAlpha = 1;
  bloomComposer.addPass(bloomRenderPass);
  const bloomPass = new UnrealBloomPass(new Vector2(256, 256), 1.0, profile.bloomRadius, 0.0);
  bloomComposer.addPass(bloomPass);

  // ---------- lights (found by type, so sfworld stays untouched)
  const worldLights = { sun: null, moon: null, hemi: null };
  world.scene.traverse((o) => {
    if (o.isDirectionalLight) {
      // sun starts at intensity 0, moon at 0.95 (see sfworld.setDaylight)
      if (!worldLights.sun && o.intensity <= 0.01) worldLights.sun = o;
      else if (!worldLights.moon) worldLights.moon = o;
      if (!worldLights.sun) worldLights.sun = o; else if (!worldLights.moon && o !== worldLights.sun) worldLights.moon = o;
    } else if (o.isHemisphereLight && !worldLights.hemi) worldLights.hemi = o;
  });
  // merged city meshes (emissive windows + map, receive shadow) can cast real sun shadows in daylight
  const cityShadowMeshes = [];
  const roadMats = [];
  world.scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material;
    if (m.isMeshStandardMaterial && m.emissiveMap && m.map && o.receiveShadow && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count > 40000) cityShadowMeshes.push(o);
    if (m.isMeshStandardMaterial && m.color && !roadMats.includes(m) && m.map && o.receiveShadow && m.emissiveMap === undefined) roadMats.push(m);
  });
  function updateCityShadows() {
    const on = dayMode && quality !== 'low';
    for (const m of cityShadowMeshes) m.castShadow = on;
  }
  // tighter shadow frustums around the player/camera target = crisper shadows
  if (worldLights.sun) {
    const sc = worldLights.sun.shadow.camera; sc.left = -44; sc.right = 44; sc.top = 44; sc.bottom = -44; sc.near = 1; sc.far = 420; sc.updateProjectionMatrix();
    worldLights.sun.shadow.bias = -0.0005; worldLights.sun.shadow.normalBias = 0.45;
  }
  if (worldLights.moon) {
    const sc = worldLights.moon.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 320; sc.updateProjectionMatrix();
    worldLights.moon.shadow.bias = -0.0005; worldLights.moon.shadow.normalBias = 0.4;
  }

  // ---------- texture polish: mipmaps + anisotropic filtering, no nearest filters
  const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'bumpMap', 'alphaMap'];
  const seenTex = new Set();
  function polishRoot(root) {
    root.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : null;
      if (!mats) return;
      for (const m of mats) {
        if (!m) continue;
        for (const k of texKeys) {
          const t = m[k];
          if (!t || !t.isTexture || seenTex.has(t)) continue;
          seenTex.add(t);
          let dirty = false;
          if (t.anisotropy !== maxAniso) { t.anisotropy = maxAniso; dirty = true; }
          if (t.minFilter === NearestFilter || t.minFilter === NearestMipmapNearestFilter || t.minFilter === NearestMipmapLinearFilter || t.minFilter === LinearFilter) {
            t.minFilter = LinearMipmapLinearFilter; dirty = true;
          }
          if (t.generateMipmaps === false) { t.generateMipmaps = true; dirty = true; }
          if (dirty) t.needsUpdate = true;
        }
      }
    });
  }
  polishRoot(world.scene);
  polishRoot(showroom.scene);

  // ---------- selective bloom layer tagging
  function isEmitter(m) {
    if (!m) return false;
    if (m.userData && m.userData.noBloom) return false;
    if (m.isMeshBasicMaterial && m.toneMapped === false) {
      // additive soft sprites/ground pools/beams are already halos: do not bloom them twice
      if (m.map && m.blending === AdditiveBlending) return false;
      return true;
    }
    if ((m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && m.emissive && !m.emissiveMap) {
      const e = m.emissive, k = m.emissiveIntensity === undefined ? 1 : m.emissiveIntensity;
      return Math.max(e.r, e.g, e.b) * k >= 0.35;
    }
    return false;
  }
  function tagEmitters(root) {
    root.traverse((o) => {
      if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      let emit = false;
      for (const m of mats) if (isEmitter(m)) { emit = true; break; }
      if (emit) o.layers.enable(BLOOM_LAYER); else o.layers.disable(BLOOM_LAYER);
    });
  }
  function scan(root) {
    tagEmitters(root);
    // pick up new textures (cars, rivals, traffic) without rescanning materials every frame
    seenTex.clear();
    polishRoot(root);
  }
  scan(world.scene);
  scan(showroom.scene);

  // ---------- resolution / quality application
  let cw = w0, ch = h0;
  function applyShadowSize(size) {
    for (const l of [worldLights.sun, worldLights.moon]) {
      if (!l) continue;
      if (l.shadow.mapSize.x !== size) {
        l.shadow.mapSize.set(size, size);
        if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
      }
    }
  }
  function applyResolution() {
    const dpr = window.devicePixelRatio || 1;
    const pr = Math.min(dpr, profile.dpr) * renderScale;
    renderer.setPixelRatio(pr);
    renderer.setSize(cw, ch, false);
    postComposer.setPixelRatio(pr); postComposer.setSize(cw, ch);
    bloomComposer.setPixelRatio(pr); bloomComposer.setSize(cw, ch);
    const bw = Math.max(32, Math.round(cw * pr * profile.bloomScale));
    const bh = Math.max(32, Math.round(ch * pr * profile.bloomScale));
    bloomPass.setSize(bw, bh);
    const aw = Math.max(64, Math.round(cw * pr * profile.aoScale));
    const ah = Math.max(64, Math.round(ch * pr * profile.aoScale));
    gtao.setSize(aw, ah);
  }
  function applyProfile() {
    profile = PROFILES[quality];
    aoOn = profile.ao; bloomOn = profile.bloom;
    applyShadowSize(profile.shadows);
    renderer.shadowMap.autoUpdate = profile.shadowEvery <= 1;
    gtao.enabled = aoOn;
    gtao.blendIntensity = dayMode ? 0.55 : 0.85;
    gtao.updateGtaoMaterial({ samples: profile.aoSamples });
    smaa.enabled = profile.smaa;
    bloomPass.radius = profile.bloomRadius;
    const defs = composite.material.defines;
    if (defs.BLUR_TAPS !== profile.blurTaps) { defs.BLUR_TAPS = profile.blurTaps; composite.material.needsUpdate = true; }
    composite.material.uniforms.uCA.value = 0.0007 * profile.ca;
    composite.material.uniforms.uVignette.value = profile.vignette;
    applyResolution();
    updateCityShadows();
    updateQualityButtons();
  }

  function updateQualityButtons() {
    document.querySelectorAll('[data-quality]').forEach((b) => {
      const on = b.dataset.quality === quality;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setQuality(name, persist) {
    if (!QUALITY_NAMES.includes(name)) name = 'medium';
    quality = name;
    renderScale = 1;
    if (persist) {
      try { localStorage.setItem(QUALITY_KEY, name); } catch (e) { /* ignore */ }
      locked = true;
    }
    applyProfile();
    if (persist && onChange) onChange(name, level());
    return quality;
  }
  function level() { return QUALITY_NAMES.indexOf(quality); }

  // ---------- day / night grading and light tuning (sfworld.setDaylight already ran)
  function setDaylight(on) {
    dayMode = !!on;
    const sc = world.scene;
    const u = composite.material.uniforms;
    if (dayMode) {
      // Day: deep blue sky, light warm haze, a stronger sun and less fill so shapes and shadows read cleanly.
      if (sc.fog) { sc.fog.color.setHex(0xc4d9ea); sc.fog.density = mobile ? 0.00022 : 0.00013; }
      sc.environmentIntensity = 0.45;
      sc.backgroundIntensity = 0.95;
      if (worldLights.hemi) { worldLights.hemi.color.setHex(0xbcd8ff); worldLights.hemi.groundColor.setHex(0x7d6c58); worldLights.hemi.intensity = 0.30; }
      if (worldLights.sun) { worldLights.sun.color.setHex(0xffe9c4); worldLights.sun.intensity = 5.0; worldLights.sun.castShadow = true; }
      // world.setDaylight lightens asphalt and terrain; pull them back so daylight is not washed out
      for (const m of roadMats) {
        const h = m.color.getHex();
        if (h === 0xb9bdc4) m.color.setHex(0x8f96a0);
        else if (h === 0x8e968c) m.color.setHex(0x76806f);
      }
      renderer.toneMappingExposure = 0.80;
      u.uContrast.value = 1.15; u.uSaturation.value = 1.18;
      u.uBloom.value = Math.min(0.34, profile.bloomStrength * 0.6);
      gtao.blendIntensity = 0.5;
    } else {
      // Night keeps the existing neon look; only the grade is set here.
      renderer.toneMappingExposure = 1.06;
      u.uContrast.value = 1.05; u.uSaturation.value = 1.08;
      u.uBloom.value = profile.bloomStrength;
      gtao.blendIntensity = 0.85;
      for (const m of roadMats) {
        const h = m.color.getHex();
        if (h === 0x8f96a0) m.color.setHex(0xb9bdc4);
        else if (h === 0x76806f) m.color.setHex(0x8e968c);
      }
    }
    applyShadowSize(profile.shadows);
    updateCityShadows();
  }

  // ---------- view switching
  function setView(scene, camera) {
    view.scene = scene; view.camera = camera;
    renderPass.scene = scene; renderPass.camera = camera;
    bloomRenderPass.scene = scene; bloomRenderPass.camera = camera;
    gtao.scene = scene; gtao.camera = camera;
    // new view = new objects: rescan emitters and textures at once
    scanT = 0; lastScanCount = -1;
  }

  function resize(w, h) {
    cw = Math.max(2, w || window.innerWidth); ch = Math.max(2, h || window.innerHeight);
    applyResolution();
  }

  // ---------- per-frame render
  const clearCol = new Color();
  function render(dt, now, targetBlur = 0) {
    frameNo++;
    const scene = view.scene, camera = view.camera;
    // rescan emitters/textures a few times a second, or when the scene object count changes
    scanT -= dt;
    if (scanT <= 0 || scene.children.length !== lastScanCount) {
      scanT = 0.35; lastScanCount = scene.children.length;
      scan(scene);
    }
    // speed blur eases in and out
    blurCur += (targetBlur - blurCur) * Math.min(1, dt * 5);
    const uniforms = composite.material.uniforms;
    uniforms.uTime.value = now % 100;
    uniforms.uSpeed.value = blurCur;
    uniforms.uExposure.value = renderer.toneMappingExposure;
    uniforms.uBloom.value = dayMode ? Math.min(0.34, profile.bloomStrength * 0.6) : profile.bloomStrength;

    // shadow updates at the profile rate (low renders shadows every 2nd frame)
    if (!renderer.shadowMap.autoUpdate) renderer.shadowMap.needsUpdate = (frameNo % profile.shadowEvery === 0);

    // 1) selective bloom: emitters only (layer 1), black background, no fog/environment tint
    if (bloomOn) {
      const bg = scene.background, fog = scene.fog, env = scene.environment;
      const savedMask = camera.layers.mask;
      scene.background = null; scene.fog = null; scene.environment = null;
      camera.layers.set(BLOOM_LAYER);
      bloomComposer.render(dt);
      camera.layers.mask = savedMask;
      scene.background = bg; scene.fog = fog; scene.environment = env;
      uniforms.tBloom.value = bloomComposer.readBuffer.texture;
    } else {
      uniforms.tBloom.value = bloomComposer.readBuffer.texture;
    }

    // 2) main scene (layer 0) -> AO -> composite -> SMAA
    camera.layers.set(0);
    postComposer.render(dt);
  }

  // ---------- adaptive fallback (only when the frame rate stays under ~34 fps)
  let qWarm = 3.5, qTime = 0, qFrames = 0;
  function stepAuto(rawDt) {
    if (forced || locked) return null;
    if (qWarm > 0) { qWarm -= rawDt; return null; }
    qTime += rawDt; qFrames++;
    if (qTime < 2.2) return null;
    const fps = qFrames / qTime; qTime = 0; qFrames = 0;
    if (fps >= 34) return null;
    // drop the most costly effect first, then internal resolution; the saved setting stays the same
    if (aoOn) { aoOn = false; gtao.enabled = false; qWarm = 1.2; return 'ao'; }
    if (renderScale > 0.63) { renderScale = Math.max(0.62, renderScale - 0.18); applyResolution(); qWarm = 1.2; return 'scale'; }
    if (bloomOn) { bloomOn = false; qWarm = 1.2; return 'bloom'; }
    return null;
  }

  // ---------- quality buttons (menu + pause)
  function bindQualityUI() {
    document.querySelectorAll('[data-quality]').forEach((b) => {
      if (b.__sfuBound) return;
      b.__sfuBound = true;
      b.addEventListener('click', (e) => { e.stopPropagation(); setQuality(b.dataset.quality, true); });
    });
    updateQualityButtons();
  }

  const api = {
    renderer, postComposer, bloomComposer, bloomPass, gtao, smaa, composite, renderPass,
    PROFILES, get quality() { return quality; }, get level() { return level(); },
    get profile() { return profile; }, get renderScale() { return renderScale; },
    get locked() { return locked; }, get forced() { return forced; },
    get gpu() { return gpuString(renderer); },
    get state() { return { quality, level: level(), ao: aoOn, bloom: bloomOn, smaa: profile.smaa, renderScale, locked, forced, auto: resolved.auto, dprCap: profile.dpr, pixelRatio: +renderer.getPixelRatio().toFixed(2), shadows: profile.shadows }; },
    get dayMode() { return dayMode; },
    setQuality, setDaylight, setView, resize, render, stepAuto, bindQualityUI,
    onQualityChange(fn) { onChange = fn; },
  };
  api.renderPass.scene = view.scene; api.renderPass.camera = view.camera;
  applyProfile();
  setDaylight(!!(world.dayMode));
  return api;
}
