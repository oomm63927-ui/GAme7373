import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import HDR_DAY from '../assets/belfast_sunset_puresky_2k.hdr';
import HDR_NIGHT from '../assets/kloppenheim_02_puresky_1k.hdr';
import CAR_HI from '../assets/car_hi.glb';
import CAR_LO from '../assets/car_lo.glb';
import KC_HI from '../assets/concept_hi.glb';
import KC_LO from '../assets/concept_lo.glb';
import CAR_AO from '../assets/ferrari_ao.png';
import WATER_N from '../assets/w/waternormals.webp';
import TREE1 from '../assets/w/tree_imp.webp';
import TREE2 from '../assets/w/tree_imp2.webp';
import ASPH_D from '../assets/w/asphalt_track_diff_1k.webp';
import ASPH_N from '../assets/w/asphalt_track_nor_gl_1k.webp';
import ASPH_A from '../assets/w/asphalt_track_arm_1k.webp';
import GRASS_D from '../assets/w/aerial_grass_rock_diff_1k.webp';
import GRASS_N from '../assets/w/aerial_grass_rock_nor_gl_1k.webp';
import GRASS_A from '../assets/w/aerial_grass_rock_arm_1k.webp';
import CONC_D from '../assets/w/concrete_wall_008_diff_1k.webp';
import CONC_N from '../assets/w/concrete_wall_008_nor_gl_1k.webp';
import CONC_A from '../assets/w/concrete_wall_008_arm_1k.webp';
import { Lensflare, LensflareElement } from 'three/examples/jsm/objects/Lensflare.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ==========================================================================
   1. CONFIGURATION
   ========================================================================== */
const TRACKS = {
  coast: {
    name: 'SUNSET COAST', hdr: 'day',
    pts: [[0,250],[150,262],[262,205],[305,80],[240,-10],[300,-130],[250,-250],[100,-285],[-20,-205],[-90,-262],[-225,-250],[-295,-130],[-232,0],[-285,120],[-205,232],[-95,198]],
    fog: 0xb9a596, fogD: .00055, sunI: 2.6, sun: 0xffd9b0, envI: .8, bgI: .75, night: false, exposure: .62, bloom: .1, roadRough: 1
  },
  night: {
    name: 'MIDNIGHT CIRCUIT', hdr: 'night',
    pts: [[-250,-205],[0,-225],[250,-205],[285,-60],[175,0],[285,85],[252,222],[60,242],[0,140],[-80,242],[-252,222],[-292,0]],
    fog: 0x05070e, fogD: .0016, sunI: .5, sun: 0x9fb0ff, envI: .3, bgI: .1, night: true, exposure: 1.0, bloom: .5, roadRough: .5
  }
};
const DIFF = { easy: { ai: .84, rub: .7 }, normal: { ai: .95, rub: .45 }, hard: { ai: 1.03, rub: .25 } };
const CAR_COLORS = [0xb80d12, 0x1d4fb8, 0xf2b705, 0x0f6b45, 0xe9e9e9, 0x16171a, 0xff5a00, 0x5a1aa8];
/* garage: two real body shapes, six tuned cars */
const CARS = [
  { name: 'FERRO 458', tag: 'Balanced V8 coupé', model: 'f', color: 0xb80d12, rim: 0xd0d3d8, stats: { vmax: 70, acc: 22, grip: 10, steer: 2.1, nos: 1 } },
  { name: 'FERRO 458 STRADALE', tag: 'Lighter, quicker, twin stripes', model: 'f', color: 0x1d4fb8, rim: 0x202124, livery: { type: 1, color: 0xf4f4f4 }, stats: { vmax: 72, acc: 23.5, grip: 9.6, steer: 2.1, nos: 1 } },
  { name: 'FERRO GT3 RACE', tag: 'Downforce king, sticks in corners', model: 'f', color: 0x16171a, rim: 0xf2c200, livery: { type: 2, color: 0xffcc00 }, stats: { vmax: 68, acc: 23, grip: 11.6, steer: 2.25, nos: .9 } },
  { name: 'KHRONOS CONCEPT', tag: 'Highest top speed', model: 'k', color: 0xe9e9e9, two: 0x1c1d20, rim: 0xc8ccd2, stats: { vmax: 75, acc: 20.5, grip: 9.4, steer: 2.0, nos: 1.1 } },
  { name: 'KHRONOS NEON', tag: 'Pearl paint, huge nitro tank', model: 'k', color: 0x4b1aa0, two: 0x00d5ff, rim: 0x101012, pearl: true, stats: { vmax: 73, acc: 21, grip: 9.8, steer: 2.1, nos: 1.5 } },
  { name: 'KHRONOS DRIFT', tag: 'Loose rear, drifts charge 2× nitro', model: 'k', color: 0xf2b705, two: 0xff3d00, rim: 0x202124, stats: { vmax: 69, acc: 22.5, grip: 7.6, steer: 2.45, nos: 1.2, drift: 2 } }
];
const AI_COLORS = [0xff6a00, 0x00a3b3, 0xd8d8d8, 0x202226, 0xc8004e, 0x5e9b2a];
const AI_NAMES = ['VEGA', 'NOVA', 'KAITO', 'RAVEN', 'LUNA', 'DRAKE'];
const ROAD_HALF = 7, WALL = 11.5, N = 1400;
const MAXV = 70, ACC = 22, BRK = 42;
const settings = { track: 'coast', diff: 'normal', laps: 3, car: 0, paint: -1, sound: true, gfx: isTouchDev() ? 'medium' : 'high' };
function isTouchDev() { return ('ontouchstart' in window) || navigator.maxTouchPoints > 0; }
try { Object.assign(settings, JSON.parse(localStorage.getItem('apex_real_settings') || '{}')); } catch (e) { }

/* ==========================================================================
   2. RENDERER / SCENE / POST
   ========================================================================== */
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.domElement.className = 'gl';
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, .1, 4000);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .3, .45, .92); composer.addPass(bloom);
composer.addPass(new OutputPass());
const GFX = { high: { pr: 2, shadow: 2048, post: true, water: 512, treeShadow: true, shadowEvery: 1 },
  medium: { pr: 1.3, shadow: 1024, post: true, water: 256, treeShadow: false, shadowEvery: 2 },
  low: { pr: 1, shadow: 1024, post: false, water: 0, treeShadow: false, shadowEvery: 3 } };
if (!GFX[settings.gfx]) settings.gfx = 'medium';
let prScale = 1;   // adaptive resolution multiplier (lowered automatically when FPS drops)
function gfx() { return GFX[settings.gfx]; }
function applyGfx() {
  const pr = Math.max(.6, Math.min(devicePixelRatio, gfx().pr) * prScale);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', () => { applyGfx(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
applyGfx();

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const smokeTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

/* ---------- asset loading (everything is embedded in this file) ---------- */
const ASSETS = {};
const texLoader = new THREE.TextureLoader();
const maxAniso = renderer.capabilities.getMaxAnisotropy();
function loadTex(url, srgb) {
  return new Promise(res => texLoader.load(url, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, maxAniso); res(t); }));
}
function loadHDR(url) { return new Promise(res => new RGBELoader().setDataType(THREE.FloatType).load(url, res)); }
function loadGLB(url) { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return new Promise(res => l.load(url, g => res(g.scene))); }
/* find the sun in the HDR: the brightest region gives the light direction */
function sunFromHDR(tex) {
  const { data, width: W, height: H } = tex.image; let best = 0, bi = 0;
  for (let y = 0; y < H * .55; y += 2) for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 4, l = data[i] * .3 + data[i + 1] * .6 + data[i + 2] * .1; if (l > best) { best = l; bi = y * W + x; } }
  const x = bi % W, y = Math.floor(bi / W), u = (x + .5) / W, v = 1 - (y + .5) / H;
  const phi = (u - .5) * Math.PI * 2, th = (v - .5) * Math.PI;
  const d = new THREE.Vector3(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi));
  d.y = Math.max(d.y, .18); return d.normalize();   // keep shadows a sensible length
}
async function loadAssets(progress) {
  const jobs = [
    ['hdrDay', loadHDR(HDR_DAY)], ['hdrNight', loadHDR(HDR_NIGHT)], ['fHi', loadGLB(CAR_HI)], ['fLo', loadGLB(CAR_LO)], ['kHi', loadGLB(KC_HI)], ['kLo', loadGLB(KC_LO)],
    ['carAO', loadTex(CAR_AO, true)], ['waterN', loadTex(WATER_N, false)], ['tree1', loadTex(TREE1, true)], ['tree2', loadTex(TREE2, true)],
    ['asphD', loadTex(ASPH_D, true)], ['asphN', loadTex(ASPH_N, false)], ['asphA', loadTex(ASPH_A, false)],
    ['grassD', loadTex(GRASS_D, true)], ['grassN', loadTex(GRASS_N, false)], ['grassA', loadTex(GRASS_A, false)],
    ['concD', loadTex(CONC_D, true)], ['concN', loadTex(CONC_N, false)], ['concA', loadTex(CONC_A, false)]
  ];
  let done = 0;
  await Promise.all(jobs.map(([k, p]) => p.then(v => { ASSETS[k] = v; progress(++done / jobs.length); })));
  const pm = new THREE.PMREMGenerator(renderer);
  for (const k of ['hdrDay', 'hdrNight']) {
    const t = ASSETS[k]; t.mapping = THREE.EquirectangularReflectionMapping;
    ASSETS[k + 'Sun'] = sunFromHDR(t); ASSETS[k + 'Env'] = pm.fromEquirectangular(t).texture;
  }
  pm.dispose();
  initShared(); for (const k of ['fHi', 'fLo', 'kHi', 'kLo']) ASSETS[k] = prepCarTemplate(ASSETS[k], k[0]);
}

/* ==========================================================================
   3. TRACK GENERATION — closed spline → road, paint, curbs, walls, scenery
   ========================================================================== */
let world = null, T = null, water = null;
function buildTrack(def) {
  const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
  const pts = curve.getSpacedPoints(N); pts.pop();
  const len = curve.getLength(), ds = len / N;
  const tan = [], nor = [], curv = [];
  for (let i = 0; i < N; i++) { const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N]; const t = b.clone().sub(a).normalize(); tan.push(t); nor.push(new THREE.Vector3(t.z, 0, -t.x)); }
  for (let i = 0; i < N; i++) { const a = tan[(i - 4 + N) % N], b = tan[(i + 4) % N]; curv.push(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (8 * ds)); }
  const lim = curv.map(k => Math.min(MAXV, Math.sqrt(42 / Math.max(Math.abs(k), 1e-4))));
  for (let pass = 0; pass < 3; pass++) for (let j = N - 1; j >= -N; j--) { const i = (j + N) % N, n = (i + 1) % N; lim[i] = Math.min(lim[i], Math.sqrt(lim[n] * lim[n] + 2 * 24 * ds)); }
  return { curve, pts, tan, nor, curv, lim, len, ds };
}
/* ribbon between two lateral offsets; uScale/vScale set texture tiling in metres */
function ribbon(off0, off1, y0, y1, filter, color, mat, side, uRep, vLen) {
  const pos = [], col = [], uv = [], idx = []; let v = 0; const c = new THREE.Color();
  uRep = uRep || 1; vLen = vLen || 10;
  for (let i = 0; i < N; i++) {
    if (!filter(i)) continue;
    const j = (i + 1) % N;
    for (const k of [i, j]) {
      const p = T.pts[k], n = T.nor[k], s = side || 1;
      let a = off0 * s, b = off1 * s, ya = y0, yb = y1;
      if (a > b) { [a, b] = [b, a]; [ya, yb] = [yb, ya]; }
      pos.push(p.x + n.x * a, ya, p.z + n.z * a, p.x + n.x * b, yb, p.z + n.z * b);
      c.set(color(i)); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      const vv = (k === 0 && i === N - 1 ? N : k) * T.ds / vLen;
      uv.push(0, vv, uRep, vv);
    }
    idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals(); geo.computeTangents && 0;
  return new THREE.Mesh(geo, mat);
}
function farFromTrack(x, z, minD) {
  for (let i = 0; i < N; i += 8) { const p = T.pts[i]; if ((p.x - x) ** 2 + (p.z - z) ** 2 < minD * minD) return false; }
  return true;
}
function pbr(d, n, a, opts) {
  return new THREE.MeshStandardMaterial(Object.assign({ map: d, normalMap: n, aoMap: a, roughnessMap: a, metalnessMap: a, metalness: 1, roughness: 1 }, opts || {}));
}
function cloneTex(t, rx, ry) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }
function buildWorld(key) {
  const def = TRACKS[key];
  if (world) { scene.remove(world); world.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  world = new THREE.Group(); scene.add(world); water = null;
  T = buildTrack(def); seed = key === 'coast' ? 7 : 99; terrainOn = false;
  renderer.toneMappingExposure = def.exposure;
  const hdr = ASSETS[def.hdr === 'day' ? 'hdrDay' : 'hdrNight'];
  scene.background = hdr; scene.environment = ASSETS[def.hdr === 'day' ? 'hdrDayEnv' : 'hdrNightEnv'];
  scene.backgroundIntensity = def.bgI; scene.environmentIntensity = def.envI;
  scene.fog = new THREE.FogExp2(def.fog, def.fogD);
  bloom.strength = def.bloom;
  // --- sun matched to the HDR sky
  const sunDir = def.night ? new THREE.Vector3(.35, .85, .25).normalize() : ASSETS.hdrDaySun.clone();
  const sun = new THREE.DirectionalLight(def.sun, def.sunI); sun.castShadow = true;
  sun.shadow.mapSize.set(gfx().shadow, gfx().shadow); sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 500 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = .02;
  world.add(sun); world.add(sun.target); world.userData.sun = sun; world.userData.sunDir = sunDir;
  if (!def.night) world.add(new THREE.HemisphereLight(0xffe7cf, 0x3b4a2a, .25));
  // --- ground
  const gMat = pbr(cloneTex(ASSETS.grassD, 90, 90), cloneTex(ASSETS.grassN, 90, 90), cloneTex(ASSETS.grassA, 90, 90), { metalness: 0, metalnessMap: null, color: def.night ? 0x4a5048 : 0xffffff, normalScale: new THREE.Vector2(.8, .8) });
  if (def.night) { gMat.map = null; gMat.color.set(0x1b1f22); gMat.normalScale.set(.4, .4); }
  let ground;
  if (def.night) { ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), gMat); ground.rotation.x = -Math.PI / 2; }
  else ground = new THREE.Mesh(buildTerrain(), gMat);
  ground.receiveShadow = true; world.add(ground);
  if (!def.night) {
    const sandTex = cloneTex(ASSETS.asphD, 60, 6);
    const sand = new THREE.Mesh(new THREE.RingGeometry(600, 700, 96), new THREE.MeshStandardMaterial({ color: 0xe6d2a6, map: sandTex, roughness: 1 }));
    sand.rotation.x = -Math.PI / 2; sand.position.y = -.9; world.add(sand);
    if (gfx().water) {
      water = new Water(new THREE.PlaneGeometry(8000, 8000), { textureWidth: gfx().water, textureHeight: gfx().water, waterNormals: ASSETS.waterN, sunDirection: sunDir.clone(), sunColor: 0xffe2c0, waterColor: 0x0d3a52, distortionScale: 2.2, fog: true });
      water.rotation.x = -Math.PI / 2; water.position.y = -.5; world.add(water);
    } else {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ color: 0x0f3f58, roughness: .08, metalness: .2 }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = -.5; world.add(sea);
    }
  }
  // --- road (PBR race asphalt)
  const roadMat = pbr(ASSETS.asphD, ASSETS.asphN, ASSETS.asphA, { metalness: 0, metalnessMap: null, roughness: def.roadRough, color: def.night ? 0x9a9a9a : 0xffffff });
  const road = ribbon(-ROAD_HALF, ROAD_HALF, .03, .03, () => true, () => 0xffffff, roadMat, 1, 3, 4.7); road.receiveShadow = true; world.add(road);
  // paint: edge lines + dashed centre
  const paint = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2 });
  const yPaint = new THREE.MeshStandardMaterial({ color: def.night ? 0xffc928 : 0xf4f4f0, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [1, -1]) world.add(Object.assign(ribbon(ROAD_HALF - .75, ROAD_HALF - .45, .035, .035, () => true, () => 0xffffff, paint, s), { receiveShadow: true }));
  world.add(Object.assign(ribbon(-.15, .15, .035, .035, i => (i % 6) < 3, () => 0xffffff, yPaint), { receiveShadow: true }));
  // run-off strips
  const runMat = pbr(ASSETS.asphD, ASSETS.asphN, ASSETS.asphA, { metalness: 0, metalnessMap: null, color: def.night ? 0x55595e : 0xc9b48c });
  for (const s of [1, -1]) world.add(Object.assign(ribbon(ROAD_HALF, WALL, .02, .02, () => true, () => 0xffffff, runMat, s, 1, 4.7), { receiveShadow: true }));
  // curbs
  const curbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, normalMap: ASSETS.asphN, normalScale: new THREE.Vector2(.3, .3) });
  for (const s of [1, -1]) world.add(Object.assign(ribbon(ROAD_HALF - .3, ROAD_HALF + 1.3, .05, .1, i => Math.abs(T.curv[i]) > .0045, i => (Math.floor(i / 2) % 2) ? 0xf0f0f0 : 0xc8141a, curbMat, s), { receiveShadow: true }));
  // concrete barriers with painted top band
  const wallMat = pbr(ASSETS.concD, ASSETS.concN, ASSETS.concA, { metalness: 0, metalnessMap: null, side: THREE.DoubleSide, color: def.night ? 0x8a8f99 : 0xffffff });
  const bandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide, emissive: def.night ? 0x1a3a90 : 0, emissiveIntensity: def.night ? .6 : 0 });
  for (const s of [1, -1]) {
    const w = ribbon(WALL, WALL, 0, 1.0, () => true, () => 0xffffff, wallMat, s, 1, 3); w.castShadow = true; w.receiveShadow = true; world.add(w);
    const b = ribbon(WALL, WALL, 1.0, 1.25, () => true, i => def.night ? ((Math.floor(i / 6) % 2) ? 0x2a5cff : 0xe6ecff) : ((Math.floor(i / 6) % 2) ? 0xc8141a : 0xf2f2f2), bandMat, s); world.add(b);
  }
  // start line + gantry + grandstand
  const chk = canvasTex(128, 32, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#151515' : '#f2f2f2'; g.fillRect(x * 8, y * 8, 8, 8); } });
  const p0 = T.pts[0], t0 = T.tan[0], ang0 = Math.atan2(t0.x, t0.z);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 2.5), new THREE.MeshStandardMaterial({ map: chk, roughness: .6, polygonOffset: true, polygonOffsetFactor: -3 }));
  line.rotation.x = -Math.PI / 2; line.rotation.z = ang0; line.position.set(p0.x, .04, p0.z); line.receiveShadow = true; world.add(line);
  const gantry = new THREE.Group(); gantry.position.set(p0.x, 0, p0.z); gantry.rotation.y = ang0 + Math.PI / 2; world.add(gantry);
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3e46, metalness: .85, roughness: .35 });
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.6, 8, .6), metal); post.position.set(0, 4, s * (WALL + .5)); post.castShadow = true; gantry.add(post); }
  const banner = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#0d0f14'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcc00'; g.fillRect(0, h - 10, w, 10); g.fillStyle = '#fff'; g.font = 'italic 900 62px Arial'; g.textAlign = 'center'; g.fillText('APEX RUSH  ·  ' + def.name, w / 2, 82); });
  const bMat = new THREE.MeshStandardMaterial({ map: banner, emissive: 0xffffff, emissiveMap: banner, emissiveIntensity: def.night ? 1.2 : .25, roughness: .4 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(.8, 2.2, WALL * 2 + 1.6), [bMat, bMat, metal, metal, metal, metal]); beam.position.y = 8; beam.castShadow = true; gantry.add(beam);
  const stand = new THREE.Group(); stand.position.copy(p0).add(T.nor[0].clone().multiplyScalar(WALL + 6)); world.add(stand); stand.lookAt(p0.x, 0, p0.z);
  const crowd = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#2a2c30'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `hsl(${Math.random() * 360},${30 + Math.random() * 50}%,${35 + Math.random() * 35}%)`; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.fillRect(x - 1.5, y + 1.5, 3, 4); } }, [3, 1]);
  const crowdMat = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1 });
  for (let r = 0; r < 5; r++) { const step = new THREE.Mesh(new THREE.BoxGeometry(40, 1 + r * 1.1, 3), [metal, metal, metal, metal, crowdMat, metal]); step.position.set(0, (1 + r * 1.1) / 2, -r * 2.6); step.castShadow = step.receiveShadow = true; stand.add(step); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(42, .4, 15), metal); roof.position.set(0, 9.5, -5.5); roof.castShadow = true; stand.add(roof);
  for (const x of [-20, 20]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.5, 9.5, .5), metal); post.position.set(x, 4.75, -12); stand.add(post); }
  if (!def.night) buildCoastScenery(); else buildCityScenery();
  buildTrackDetails(def);
  buildMinimap();
  initSkids();
  afterWorld(def);
}
/* photographic tree impostors: two crossed quads per tree, instanced */
function treeLayer(tex, list) {
  const g1 = new THREE.PlaneGeometry(1, 1); g1.translate(0, .5, 0);
  const g2 = g1.clone(); g2.rotateY(Math.PI / 2);
  const geo = mergeGeos([g1, g2]);
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, side: THREE.DoubleSide, roughness: .9, metalness: 0 });
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((t, k) => { q.setFromAxisAngle(up, t.a); m.compose(new THREE.Vector3(t.x, terrainH(t.x, t.z) - .2, t.z), q, new THREE.Vector3(t.s * .96, t.s, t.s * .96)); im.setMatrixAt(k, m); });
  im.castShadow = gfx().treeShadow; im.receiveShadow = false;
  im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .45 });
  world.add(im);
}
function mergeGeos(gs) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of gs) { const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array; pos.push(...p); nor.push(...n); uv.push(...u); for (const i of g.index.array) idx.push(i + off); off += p.length / 3; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); return geo;
}
function buildCoastScenery() {
  seed = 11; const a = [], b = [];
  for (let g = 0; a.length + b.length < 700 && g < 30000; g++) {
    const ang = rnd() * 6.28, r = 26 + rnd() * 590, x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    if (!farFromTrack(x, z, 16) || terrainH(x, z) > 26 || terrainH(x, z) < .2 && r > 560) continue;
    const t = { x, z, s: 8 + rnd() * 6, a: rnd() * 6.28 }; (rnd() < .5 ? a : b).push(t);
  }
  treeLayer(ASSETS.tree1, a); treeLayer(ASSETS.tree2, b);
  const rock = new THREE.MeshStandardMaterial({ color: 0x8d877f, roughness: .95, map: ASSETS.concD, normalMap: ASSETS.concN });
  const rg = new THREE.DodecahedronGeometry(1.4, 1); const p = rg.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + Math.sin(i * 7.1) * .15), p.getY(i) * (1 + Math.cos(i * 3.3) * .15), p.getZ(i)); rg.computeVertexNormals();
  const im = new THREE.InstancedMesh(rg, rock, 140), m = new THREE.Matrix4(); let n = 0, guard = 0;
  while (n < 140 && guard++ < 5000) { const ang = rnd() * 6.28, r = 30 + rnd() * 600, x = Math.cos(ang) * r, z = Math.sin(ang) * r; if (!farFromTrack(x, z, 15)) continue; const s = .5 + rnd() * 1.8; m.compose(new THREE.Vector3(x, terrainH(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new THREE.Vector3(s, s * (.5 + rnd() * .6), s)); im.setMatrixAt(n++, m); }
  im.count = n; im.castShadow = im.receiveShadow = true; world.add(im);
}
function buildCityScenery() {
  const winTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#0a0d14'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 12) for (let x = 5; x < w; x += 10) { const r = Math.random(); if (r < .42) { g.fillStyle = r < .3 ? '#ffd68a' : '#a8d8ff'; g.globalAlpha = .55 + Math.random() * .45; g.fillRect(x, y, 6, 7); g.globalAlpha = 1; } } g.fillStyle = 'rgba(255,255,255,.04)'; for (let x = 0; x < w; x += 10) g.fillRect(x, 0, 1, h); }, [2, 3]);
  const bMat = new THREE.MeshStandardMaterial({ color: 0x8e96a8, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.3, roughness: .25, metalness: .6 });
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
  const im = new THREE.InstancedMesh(geo, bMat, 280); const m = new THREE.Matrix4(); let n = 0, guard = 0;
  while (n < 280 && guard++ < 9000) {
    const x = -700 + rnd() * 1400, z = -700 + rnd() * 1400, w = 14 + rnd() * 22, d = 14 + rnd() * 22, h = 20 + rnd() * rnd() * 160;
    if (!farFromTrack(x, z, 22 + Math.max(w, d) * .7)) continue;
    m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)); im.setMatrixAt(n++, m);
  }
  im.count = n; im.castShadow = true; im.receiveShadow = true; world.add(im);
  const pole = new THREE.MeshStandardMaterial({ color: 0x50565f, metalness: .8, roughness: .35 });
  const bulb = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 6 });
  const glowMat = new THREE.SpriteMaterial({ map: smokeTex, color: 0xffbf70, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending });
  const poolMat = new THREE.MeshBasicMaterial({ map: smokeTex, color: 0xffb060, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 });
  const poleGeo = new THREE.CylinderGeometry(.12, .18, 9, 8), armGeo = new THREE.BoxGeometry(.15, .15, 3), bulbGeo = new THREE.BoxGeometry(.5, .18, 1.2), poolGeo = new THREE.PlaneGeometry(18, 18);
  for (let i = 0; i < N; i += 24) {
    const s = (i / 24) % 2 ? 1 : -1, p = T.pts[i], nn = T.nor[i];
    const g = new THREE.Group(); g.position.set(p.x + nn.x * s * (WALL + 1.2), 0, p.z + nn.z * s * (WALL + 1.2)); g.rotation.y = Math.atan2(nn.x * s, nn.z * s) + Math.PI;
    const pl = new THREE.Mesh(poleGeo, pole); pl.position.y = 4.5; pl.castShadow = true; g.add(pl);
    const arm = new THREE.Mesh(armGeo, pole); arm.position.set(0, 9, 1.4); g.add(arm);
    const b = new THREE.Mesh(bulbGeo, bulb); b.position.set(0, 8.85, 2.6); g.add(b);
    const gl = new THREE.Sprite(glowMat); gl.scale.set(6, 6, 1); gl.position.set(0, 8.6, 2.6); g.add(gl);
    world.add(g);
    const pool = new THREE.Mesh(poolGeo, poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(p.x + nn.x * s * (WALL - 4.5), .06, p.z + nn.z * s * (WALL - 4.5)); world.add(pool);
  }
}
/* skid marks: instanced dark quads laid while sliding */
let skids = null, skidI = 0; const SKID_N = 1500;
function initSkids() {
  const g = new THREE.PlaneGeometry(.32, .7); g.rotateX(-Math.PI / 2);
  skids = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }), SKID_N);
  const m = new THREE.Matrix4().makeTranslation(0, -50, 0); for (let i = 0; i < SKID_N; i++) skids.setMatrixAt(i, m);
  skids.frustumCulled = false; world.add(skids); skidI = 0;
}
const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _sv = new THREE.Vector3(), _ss = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);
function addSkid(x, z, th) { _sq.setFromAxisAngle(_up, th); _sv.set(x, .045, z); _sm.compose(_sv, _sq, _ss); skids.setMatrixAt(skidI++ % SKID_N, _sm); skids.instanceMatrix.needsUpdate = true; }

/* ---------- terrain: rolling hills that stay flat near the circuit ---------- */
function hash2(i, j) { let n = (i * 374761393 + j * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) & 0xffff) / 0xffff; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm(x, z) { let a = 0, amp = 1, f = 1; for (let o = 0; o < 4; o++) { a += vnoise(x * f, z * f) * amp; amp *= .5; f *= 2.03; } return a / 1.875; }
const DG = 220, DEXT = 720; let distGrid = null, terrainOn = false;
function buildDistGrid() {
  distGrid = new Float32Array(DG * DG); const cell = DEXT * 2 / (DG - 1), sp = [];
  for (let i = 0; i < N; i += 4) sp.push(T.pts[i]);
  for (let gz = 0; gz < DG; gz++) for (let gx = 0; gx < DG; gx++) {
    const x = -DEXT + gx * cell, z = -DEXT + gz * cell; let b = 1e12;
    for (const p of sp) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) b = d; }
    distGrid[gz * DG + gx] = Math.sqrt(b);
  }
}
function trackDist(x, z) {
  const cell = DEXT * 2 / (DG - 1), fx = clamp((x + DEXT) / cell, 0, DG - 1.001), fz = clamp((z + DEXT) / cell, 0, DG - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, g = distGrid;
  return lerp(lerp(g[iz * DG + ix], g[iz * DG + ix + 1], u), lerp(g[(iz + 1) * DG + ix], g[(iz + 1) * DG + ix + 1], u), v);
}
function terrainH(x, z) {
  if (!terrainOn) return 0;
  const d = trackDist(x, z), r = Math.hypot(x, z);
  let h = Math.pow(fbm(x / 150 + 7, z / 150 - 3), 1.5) * 70 * smoothstep(34, 190, d);
  h *= 1 - smoothstep(430, 590, r);
  h -= 4.5 * smoothstep(570, 660, r);
  return h;
}
function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function buildTerrain() {
  terrainOn = true; buildDistGrid();
  const g = new THREE.PlaneGeometry(1400, 1400, 170, 170); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrainH(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); return g;
}

/* ---------- trackside detail: tyre walls, ad boards, flags, neon ---------- */
const FLAG_T = { value: 0 };
const BRANDS = [['VOLTA', 'ENERGY', '#00c2ff', '#0b1530'], ['NOVA', 'FUEL', '#ffcc00', '#1b1b1b'], ['KAITO', 'TYRES', '#ffffff', '#d0101a'], ['APEX', 'RUSH', '#111111', '#ffcc00'], ['RAVEN', 'OIL', '#ff5a1f', '#0d0d0d'], ['LUNA', 'WATCHES', '#e8e2d0', '#21304d']];
function brandTex(b, neon) {
  return canvasTex(512, 102, (g, w, h) => {
    g.fillStyle = neon ? '#050508' : b[3]; g.fillRect(0, 0, w, h);
    g.font = 'italic 900 64px Arial'; g.textBaseline = 'middle'; g.textAlign = 'center';
    if (neon) { g.shadowColor = b[2]; g.shadowBlur = 18; }
    g.fillStyle = b[2]; g.fillText(b[0], w * .38, h / 2 + 2);
    g.font = '700 30px Arial'; g.fillText(b[1], w * .78, h / 2 + 4);
    if (!neon) { g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 0, w, 6); }
  });
}
function buildTrackDetails(def) {
  // tyre walls on the outside of fast corners
  const tg = mergeGeometries([0, 1, 2].map(k => { const g = new THREE.TorusGeometry(.33, .15, 6, 14); g.rotateX(Math.PI / 2); g.translate(0, .15 + k * .29, 0); return g; }));
  const tm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92 });
  const spots = [];
  for (let i = 0; i < N; i += 3) { const k = T.curv[i]; if (Math.abs(k) > .0075) { const s = Math.sign(k); for (const o of [.55, 1.25]) spots.push([i, s, WALL + o]); } }
  const tires = new THREE.InstancedMesh(tg, tm, spots.length), m = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach(([i, s, o], k) => { const p = T.pts[i], n = T.nor[i]; m.makeTranslation(p.x + n.x * s * o, 0, p.z + n.z * s * o); tires.setMatrixAt(k, m); tires.setColorAt(k, c.set((Math.floor(i / 3) % 3 === 0) ? (def.night ? 0x2a5cff : 0xd8141a) : (Math.floor(i / 3) % 3 === 1 ? 0xf0f0f0 : 0x141414))); });
  tires.castShadow = true; tires.receiveShadow = true; world.add(tires);
  // advertising boards on the straights
  const mats = BRANDS.map(b => { const t = brandTex(b, def.night); return new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: def.night ? 0xffffff : 0x000000, emissiveMap: def.night ? t : null, emissiveIntensity: def.night ? 1.6 : 0 }); });
  const back = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: .7, metalness: .4 });
  const bGeo = new THREE.BoxGeometry(10, 2, .15), legGeo = new THREE.BoxGeometry(.12, 1.4, .12);
  let bi = 0;
  for (let i = 20; i < N; i += 42) {
    if (Math.abs(T.curv[i]) > .002) continue;
    const s = (bi % 2) ? 1 : -1, p = T.pts[i], n = T.nor[i];
    const g = new THREE.Group(); g.position.set(p.x + n.x * s * (WALL + 1.4), 0, p.z + n.z * s * (WALL + 1.4)); g.lookAt(p.x, 0, p.z);
    const mat = mats[bi % mats.length];
    const board = new THREE.Mesh(bGeo, [back, back, back, back, mat, back]); board.position.y = 2.3; board.castShadow = true; g.add(board);
    for (const x of [-4, 4]) { const l = new THREE.Mesh(legGeo, back); l.position.set(x, .7, -.05); g.add(l); }
    world.add(g); bi++;
  }
  // flags waving at the start/finish
  const flagGeo = new THREE.PlaneGeometry(1.8, 1.1, 14, 6); flagGeo.translate(.9, 0, 0);
  const flagCols = ['#ffcc00', '#d8141a', '#1d4fb8', '#ffffff'];
  const poleGeo = new THREE.CylinderGeometry(.05, .06, 6, 6), poleMat = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: .9, roughness: .3 });
  for (let k = 0; k < 8; k++) {
    const i = (N - 40 + k * 12) % N, s = k % 2 ? 1 : -1, p = T.pts[i], n = T.nor[i];
    const g = new THREE.Group(); g.position.set(p.x + n.x * s * (WALL + 3), 0, p.z + n.z * s * (WALL + 3)); world.add(g);
    const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.y = 3; g.add(pole);
    const ft = k === 0 || k === 7 ? canvasTex(64, 40, (q) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 5; y++) { q.fillStyle = (x + y) % 2 ? '#111' : '#fff'; q.fillRect(x * 8, y * 8, 8, 8); } }) : canvasTex(8, 8, (q) => { q.fillStyle = flagCols[k % 4]; q.fillRect(0, 0, 8, 8); });
    const fm = new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: .8 });
    fm.onBeforeCompile = sh => { sh.uniforms.uT = FLAG_T; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x * 3.2 - uT * 7.0 + position.y) * .14 * position.x; transformed.y -= .06 * position.x * position.x;'); };
    const flag = new THREE.Mesh(flagGeo, fm); flag.position.y = 5.3; flag.rotation.y = rnd() * 6.28; flag.castShadow = true; g.add(flag);
  }
  // night: big neon billboards on masts
  if (def.night) {
    for (let k = 0, i = 60; i < N; i += 170, k++) {
      const s = k % 2 ? 1 : -1, p = T.pts[i], n = T.nor[i], b = BRANDS[(k + 2) % BRANDS.length], t = brandTex(b, true);
      const g = new THREE.Group(); g.position.set(p.x + n.x * s * (WALL + 9), 0, p.z + n.z * s * (WALL + 9)); g.lookAt(p.x, 0, p.z); world.add(g);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.2), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xffffff }));
      panel.position.y = 10; g.add(panel);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(.4, 10, .4), poleMat); mast.position.set(0, 5, -.3); g.add(mast);
    }
  }
}

/* ==========================================================================
   4. CARS — real models, merged per material, per-car paint & liveries
   ========================================================================== */
const SHARED = {};
function initShared() {
  SHARED.tire = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .88 });
  SHARED.chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .08 });
  SHARED.dark = new THREE.MeshStandardMaterial({ color: 0x0e0f11, metalness: .2, roughness: .55 });
  SHARED.glass = new THREE.MeshPhysicalMaterial({ color: 0x05070a, metalness: .2, roughness: .02, clearcoat: 1, clearcoatRoughness: 0 });
  SHARED.carbon = new THREE.MeshStandardMaterial({ color: 0x151618, metalness: .6, roughness: .35 });
  SHARED.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c200, metalness: .3, roughness: .4 });
  SHARED.signal = new THREE.MeshStandardMaterial({ color: 0x804000, emissive: 0xff8a00, emissiveIntensity: .8 });
}
function classify(mesh, model) {
  const n = mesh.name.toLowerCase(), mn = (mesh.material && mesh.material.name || '').toLowerCase();
  if (model === 'f') {
    if (n.startsWith('body')) return 'paint'; if (n.startsWith('glass')) return 'glass';
    if (n.startsWith('tire') || n.startsWith('wheel')) return 'tire'; if (n.startsWith('rim') || n.startsWith('centre')) return 'rim';
    if (n.startsWith('chrome') || n.startsWith('metal')) return 'chrome'; if (n.startsWith('lights_red')) return 'tail';
    if (n.startsWith('lights') || n.startsWith('leds')) return 'head'; if (n.startsWith('carbon')) return 'carbon';
    if (n.startsWith('yellow') || n.startsWith('blue')) return 'yellow'; return 'dark';
  }
  if (mn.startsWith('paint 1')) return 'paint'; if (mn.startsWith('paint 2')) return 'paint2';
  if (mn.startsWith('glass')) return 'glass'; if (mn.startsWith('brakelight')) return 'tail'; if (mn.startsWith('headlight')) return 'head';
  if (mn.startsWith('signal')) return 'signal'; if (mn.startsWith('mirror')) return 'chrome'; if (mn.startsWith('rim')) return 'rim';
  if (!mn) return 'dark';
  return 'orig:' + mesh.material.uuid;
}
function floatGeo(src, keepUV, M) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.attributes[name]; const sz = name === 'uv' ? 2 : 3;
    if (name === 'uv' && !keepUV) continue;
    const arr = new Float32Array(src.attributes.position.count * sz);
    if (a) for (let i = 0; i < a.count; i++) { arr[i * sz] = a.getX(i); arr[i * sz + 1] = a.getY(i); if (sz === 3) arr[i * sz + 2] = a.getZ(i); }
    g.setAttribute(name, new THREE.BufferAttribute(arr, sz));
  }
  if (src.index) g.setIndex(Array.from(src.index.array));
  if (!src.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(M);
  return g.index ? g.toNonIndexed() : g;
}
function mergeInto(parent, meshes, model, rel) {
  const groups = {};
  for (const mesh of meshes) {
    const key = classify(mesh, model);
    const M = new THREE.Matrix4().copy(rel).multiply(mesh.matrixWorld);
    let g = floatGeo(mesh.geometry, true, M);
    if (model === 'f') g = toCreasedNormals(g, Math.PI / 5);
    (groups[key] = groups[key] || { geos: [], mat: mesh.material }).geos.push(g);
  }
  for (const key in groups) {
    const merged = mergeGeometries(groups[key].geos, false); if (!merged) continue;
    let mat = groups[key].mat;
    if (key.startsWith('orig') && mat) { mat = mat.clone(); for (const t of ['aoMap', 'lightMap']) if (mat[t]) mat[t] = null; if (mat.transmission) mat.transmission = 0; mat.needsUpdate = true; }
    const m = new THREE.Mesh(merged, mat); m.userData.key = key; m.name = key; m.castShadow = !/head|tail|signal/.test(key); parent.add(m);
  }
}
const WHEEL_RX = { f: /^wheel_(fl|fr|rl|rr)$/, k: /^Wheel(Front|Rear)(L|R)$/ };
function prepCarTemplate(root, model) {
  const T0 = new THREE.Group(); T0.add(root); T0.updateMatrixWorld(true);
  let tailZ = 0, headZ = 0; const box = new THREE.Box3(), v = new THREE.Vector3();
  root.traverse(o => { if (!o.isMesh) return; const k = classify(o, model); if (k === 'tail') tailZ = box.setFromObject(o).getCenter(v).z; if (k === 'head') headZ = box.setFromObject(o).getCenter(v).z; });
  if (tailZ > headZ) { root.rotation.y = Math.PI; T0.updateMatrixWorld(true); }
  const wheels = []; root.traverse(o => { const mm = WHEEL_RX[model].exec(o.name); if (mm) wheels.push(o); });
  const inWheel = o => { for (let p = o; p; p = p.parent) if (wheels.includes(p)) return true; return false; };
  const statics = []; root.traverse(o => { if (o.isMesh && !inWheel(o)) statics.push(o); });
  const T = new THREE.Group();
  mergeInto(T, statics, model, new THREE.Matrix4());
  for (const w of wheels) {
    const p = new THREE.Vector3().setFromMatrixPosition(w.matrixWorld);
    const front = p.z > 0, left = p.x > 0, key = (front ? 'f' : 'r') + (left ? 'l' : 'r');
    const pivot = new THREE.Group(); pivot.name = 'PIV_' + key; pivot.position.copy(p);
    const spin = new THREE.Group(); spin.name = 'SPIN_' + key; pivot.add(spin); T.add(pivot);
    const meshes = []; w.traverse(o => { if (o.isMesh) meshes.push(o); });
    mergeInto(spin, meshes, model, new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  }
  const bb = new THREE.Box3().setFromObject(T); T.userData.len = bb.max.z - bb.min.z; T.userData.width = bb.max.x - bb.min.x; T.userData.rearZ = bb.min.z;
  return T;
}
function paintMat(color, spec, which) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: .72, roughness: .3, clearcoat: 1, clearcoatRoughness: .04 });
  if (spec.pearl && which === 1) { m.iridescence = 1; m.iridescenceIOR = 1.7; m.iridescenceThicknessRange = [250, 700]; m.metalness = .85; }
  const L = which === 1 && spec.livery;
  if (L) {
    m.userData.u = { stripeCol: { value: new THREE.Color(L.color) }, mode: { value: L.type } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform vec3 stripeCol; uniform float mode;').replace('#include <color_fragment>', `#include <color_fragment>
        float ax = abs(vObj.x);
        float st = 1.0 - smoothstep(.085, .1, abs(ax - .2));
        float band = mode > 1.5 ? step(.78, ax) * smoothstep(.40, .41, vObj.y) * (1.0 - smoothstep(.55, .56, vObj.y)) : 0.0;
        diffuseColor.rgb = mix(diffuseColor.rgb, stripeCol, clamp(st + band, 0.0, 1.0));`);
    };
    m.customProgramCacheKey = () => 'livery' + L.type;
  }
  return m;
}
function makeCar(spec, color, isPlayer) {
  const night = TRACKS[settings.track].night;
  const tpl = ASSETS[spec.model + (isPlayer ? 'Hi' : 'Lo')];
  const car = tpl.clone(true);
  const mats = {
    paint: paintMat(color, spec, 1), paint2: paintMat(spec.two || 0x1c1d20, spec, 2),
    rim: new THREE.MeshStandardMaterial({ color: spec.rim || 0xd0d3d8, metalness: 1, roughness: .22 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: night ? 3 : 1.5 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1010, emissiveIntensity: 1.2, roughness: .2 })
  };
  car.traverse(o => { if (!o.isMesh || !o.userData.key) return; const k = o.userData.key; if (mats[k]) o.material = mats[k]; else if (SHARED[k]) o.material = SHARED[k]; });
  const get = n => car.getObjectByName(n);
  const spins = ['fl', 'fr', 'rl', 'rr'].map(k => get('SPIN_' + k)).filter(Boolean);
  const front = ['fl', 'fr'].map(k => get('PIV_' + k)).filter(Boolean);
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(.655 * 4 * tpl.userData.width / 2.26, 1.3 * 4 * tpl.userData.len / 4.53), new THREE.MeshBasicMaterial({ map: ASSETS.carAO, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = .02; ao.renderOrder = 2; car.add(ao);
  car.userData = { wheels: spins, pivots: front, tailMat: mats.tail, flip: false, color, rearZ: tpl.userData.rearZ };
  if (isPlayer && night) {
    for (const s of [-.6, .6]) {
      const spot = new THREE.SpotLight(0xfff0d8, 150, 120, .5, .7, 1.3); spot.position.set(s, .75, 2.0);
      const tgt = new THREE.Object3D(); tgt.position.set(s * 2, 0, 22); car.add(tgt); spot.target = tgt; car.add(spot);
    }
  }
  return car;
}
/* ==========================================================================
   5. AUDIO — procedural engine, skid, wind, beeps
   ========================================================================== */
const AU = { ctx: null };
function auInit() {
  if (AU.ctx) return;
  try {
    const A = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.master = A.createGain(); AU.master.gain.value = settings.sound ? .7 : 0; AU.master.connect(A.destination);
    AU.eng = A.createGain(); AU.eng.gain.value = 0; const ef = A.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 800; ef.Q.value = 3;
    AU.o1 = A.createOscillator(); AU.o1.type = 'sawtooth'; AU.o2 = A.createOscillator(); AU.o2.type = 'square'; AU.o3 = A.createOscillator(); AU.o3.type = 'sine';
    const g2 = A.createGain(); g2.gain.value = .5; const g3 = A.createGain(); g3.gain.value = .8;
    AU.o1.connect(ef); AU.o2.connect(g2); g2.connect(ef); AU.o3.connect(g3); g3.connect(AU.eng); ef.connect(AU.eng); AU.eng.connect(AU.master);
    [AU.o1, AU.o2, AU.o3].forEach(o => o.start()); AU.ef = ef;
    const nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, f, q) => { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gg = A.createGain(); gg.gain.value = 0; s.connect(fl); fl.connect(gg); gg.connect(AU.master); s.start(); return gg; };
    AU.skid = mk('bandpass', 1400, 4); AU.wind = mk('lowpass', 500, .5); AU.boost = mk('bandpass', 600, 1);
  } catch (e) { AU.ctx = null; }
}
function beep(f, dur, vol) {
  if (!AU.ctx) return; const A = AU.ctx, o = A.createOscillator(), g = A.createGain(), t = A.currentTime;
  o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol || .15, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur);
}
function thud(v) {
  if (!AU.ctx) return; const A = AU.ctx, o = A.createOscillator(), g = A.createGain(), t = A.currentTime;
  o.type = 'triangle'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + .25); g.gain.setValueAtTime(clamp(v, .05, .5), t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + .3);
}
const GEARS = [0, 13, 24, 35, 46, 57, 80];
function updateAudio(dt) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime, v = Math.abs(P.vf);
  let gi = 0; while (gi < GEARS.length - 2 && v > GEARS[gi + 1]) gi++;
  const frac = clamp((v - GEARS[gi]) / (GEARS[gi + 1] - GEARS[gi]), 0, 1);
  P.rpm = lerp(P.rpm || 0, (state === 'countdown' ? (input.gas ? .9 : .15) : (.18 + frac * .82)), dt * 8);
  const f = 42 + P.rpm * 120 + gi * 6;
  AU.o1.frequency.setTargetAtTime(f, t, .03); AU.o2.frequency.setTargetAtTime(f * .5, t, .03); AU.o3.frequency.setTargetAtTime(f * .25, t, .03);
  AU.ef.frequency.setTargetAtTime(500 + P.rpm * 2200 + (input.gas ? 600 : 0), t, .05);
  const live = state === 'race' || state === 'countdown' || state === 'finished';
  AU.eng.gain.setTargetAtTime(live ? (.06 + (input.gas ? .06 : .02) + P.rpm * .03) : 0, t, .1);
  AU.skid.gain.setTargetAtTime(live ? clamp((Math.abs(P.vl) - 3.5) / 8, 0, .35) : 0, t, .05);
  AU.wind.gain.setTargetAtTime(live ? clamp(v / MAXV, 0, 1) * .25 : 0, t, .2);
  AU.boost.gain.setTargetAtTime(live && P.boosting ? .25 : 0, t, .08);
}

/* ==========================================================================
   6. RACE STATE
   ========================================================================== */
let state = 'loading';     // menu | countdown | race | finished | paused
let prevState = null;
const P = { car: null, x: 0, z: 0, th: 0, vx: 0, vz: 0, vf: 0, vl: 0, steer: 0, idx: 0, cross: 0, half: true, nitro: .5, boosting: false,
  lapStart: 0, lapTimes: [], best: null, finishTime: null, wrong: 0, rpm: 0, driftScore: 0, driftT: 0 };
let AIs = [];
let raceTime = 0, cdTime = 0, camMode = 0, shake = 0;
const input = { gas: false, brake: false, left: false, right: false, drift: false, nitro: false };
const tmp = new THREE.Vector3();

function nearestIdx(x, z, from, win) {
  let best = from, bd = 1e12;
  for (let k = -win; k <= win; k++) { const i = (from + k + N) % N, p = T.pts[i]; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}
function lateral(x, z, i) { const p = T.pts[i], n = T.nor[i]; return (x - p.x) * n.x + (z - p.z) * n.z; }
function posOnTrack(dist, lane) {
  const s = ((dist % T.len) + T.len) % T.len, f = s / T.ds, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f);
  const p = T.pts[i], q = T.pts[j], n = T.nor[i], t = T.tan[i];
  return { x: lerp(p.x, q.x, u) + n.x * lane, z: lerp(p.z, q.z, u) + n.z * lane, th: Math.atan2(t.x, t.z), i };
}
function playerDist() { return (P.cross - 1) * T.len + P.idx * T.ds; }

function setupRace() {
  buildWorld(settings.track);
  if (P.car) scene.remove(P.car);
  AIs.forEach(a => scene.remove(a.mesh));
  // starting grid: 6 slots behind the line, player starts 5th for a fight
  const slots = []; for (let r = 0; r < 3; r++) for (const s of [-3.4, 3.4]) slots.push({ d: -12 - r * 11 - (s > 0 ? 5 : 0), lane: s });
  const playerSlot = 4;
  P.stats = CARS[settings.car].stats; P.car = makeCar(CARS[settings.car], paintColor(), true); scene.add(P.car);
  const ps = posOnTrack(slots[playerSlot].d, slots[playerSlot].lane);
  Object.assign(P, { x: ps.x, z: ps.z, th: ps.th, vx: 0, vz: 0, vf: 0, vl: 0, steer: 0, idx: ps.i, cross: 0, half: true, nitro: .5, lapTimes: [], finishTime: null, wrong: 0, driftScore: 0, driftT: 0 });
  P.idx = nearestIdx(P.x, P.z, ps.i, 40);
  const bestKey = 'apex_best_' + settings.track; P.best = +localStorage.getItem(bestKey) || null;
  AIs = []; let ai = 0;
  slots.forEach((sl, k) => {
    if (k === playerSlot) return;
    const spec = CARS[(settings.car + 1 + ai) % CARS.length], mesh = makeCar(spec, spec.color, false); scene.add(mesh);
    AIs.push({ name: AI_NAMES[ai], color: spec.color, mesh, d: sl.d, lane: sl.lane, laneT: sl.lane, speed: 0, skill: .94 + (ai * .023) + rnd() * .02, laneTimer: 2 + rnd() * 3, finishTime: null, wheelRot: 0 });
    ai++;
  });
  raceTime = 0; cdTime = 3.6; state = 'countdown'; camMode = camMode || 0;
  placeCars(); snapCamera();
  $('hud').classList.remove('hidden'); $('results').classList.add('hidden'); $('pause').classList.add('hidden'); $('menu').classList.add('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  $('hlap').innerHTML = '1<span>/' + settings.laps + '</span>'; $('hlast').textContent = 'LAST —'; $('hbest').textContent = 'BEST ' + (P.best ? fmt(P.best) : '—');
}
function fmt(t) { if (t == null) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); }
let msgTimer = 0;
function flashMsg(text, color, dur) { const m = $('msg'); m.textContent = text; m.style.color = color || '#fff'; m.style.opacity = 1; msgTimer = dur || 1.8; }

/* ==========================================================================
   7. PHYSICS — arcade model with grip, drift, nitro, walls
   ========================================================================== */
function stepPlayer(dt) {
  const canDrive = state === 'race';
  const off = lateral(P.x, P.z, P.idx), offroad = Math.abs(off) > ROAD_HALF + .8;
  const S = P.stats; let vmax = offroad ? 32 : S.vmax, acc = S.acc;
  P.boosting = canDrive && input.nitro && P.nitro > .02 && P.vf > 5;
  if (P.boosting) { vmax += 20; acc *= 1.8; P.nitro = Math.max(0, P.nitro - dt * .33 / S.nos); }
  else P.nitro = Math.min(1, P.nitro + dt * .035);
  const fx = Math.sin(P.th), fz = Math.cos(P.th), rx = Math.cos(P.th), rz = -Math.sin(P.th);
  let vf = P.vx * fx + P.vz * fz, vl = P.vx * rx + P.vz * rz;
  if (canDrive) {
    if (input.gas) vf += acc * (1 - clamp(vf / vmax, -1, 1.2)) * dt;
    if (input.brake) vf -= (vf > 1 ? BRK : 14) * dt;
    if (input.brake && vf < -14) vf = -14;
  }
  if (!input.gas || !canDrive) vf -= vf * .25 * dt;                // engine braking
  vf -= vf * (offroad ? 1.1 : .03) * dt;                           // drag / grass
  if (vf > vmax) vf = lerp(vf, vmax, dt * 2);
  const drifting = canDrive && input.drift && Math.abs(vf) > 12;
  const grip = drifting ? 1.4 * S.grip / 10 : offroad ? 4 : S.grip;
  vl *= Math.exp(-grip * dt);
  if (drifting) vf -= vf * .12 * dt;
  // steering (positive = left)
  const target = canDrive ? ((input.left ? 1 : 0) - (input.right ? 1 : 0)) : 0;
  P.steer = lerp(P.steer, target, clamp(dt * (target === 0 ? 7 : 4.5), 0, 1));
  const sp = Math.abs(vf), yaw = P.steer * S.steer * clamp(sp / 7, 0, 1) * (1 - .5 * clamp(sp / S.vmax, 0, 1)) * Math.sign(vf) * (drifting ? 1.45 : 1);
  P.vx = fx * vf + rx * vl; P.vz = fz * vf + rz * vl;   // keep velocity in the old frame → natural drift
  P.th += yaw * dt;
  P.x += P.vx * dt; P.z += P.vz * dt;
  P.vf = vf; P.vl = vl;
  // track position + walls
  P.idx = nearestIdx(P.x, P.z, P.idx, 25);
  const o2 = lateral(P.x, P.z, P.idx), lim = WALL - 1.15;
  if (Math.abs(o2) > lim) {
    const s = Math.sign(o2), n = T.nor[P.idx], push = Math.abs(o2) - lim;
    P.x -= n.x * s * push; P.z -= n.z * s * push;
    const vn = (P.vx * n.x + P.vz * n.z) * s;
    if (vn > 0) { P.vx -= n.x * s * vn * 1.6; P.vz -= n.z * s * vn * 1.6; P.vx *= .8; P.vz *= .8; if (vn > 4) { thud(vn / 30); shake = Math.min(1, vn / 25); $('shakefx').style.opacity = .6; setTimeout(() => $('shakefx').style.opacity = 0, 120); } }
  }
  // drift scoring rewards nitro
  if (drifting && Math.abs(vl) > 4) { P.driftT += dt; P.driftScore += dt * Math.abs(vl) * 10; P.nitro = Math.min(1, P.nitro + dt * .16 * (S.drift || 1) / S.nos); }
  else if (P.driftT > 0) { if (P.driftScore > 60) flashDrift(Math.round(P.driftScore)); P.driftT = 0; P.driftScore = 0; }
  // lap logic
  const frac = P.idx / N;
  if (frac > .45 && frac < .55) P.half = true;
  if (P.lastFrac > .9 && frac < .1 && P.half) lapCross();
  if (P.lastFrac < .1 && frac > .9 && P.cross > 0) { P.cross--; P.half = true; } // reversed over the line
  P.lastFrac = frac;
  // wrong way
  const t = T.tan[P.idx];
  if (state === 'race' && (fx * t.x + fz * t.z) < -.35 && sp > 6) P.wrong += dt; else P.wrong = 0;
}
let driftTimer = 0;
function flashDrift(n) { const d = $('drift'); d.textContent = 'DRIFT +' + n; d.style.opacity = 1; driftTimer = 1.2; }
function lapCross() {
  P.half = false; P.cross++;
  if (P.cross === 1) { P.lapStart = raceTime; return; }
  const lt = raceTime - P.lapStart; P.lapStart = raceTime; P.lapTimes.push(lt);
  $('hlast').textContent = 'LAST ' + fmt(lt);
  if (!P.best || lt < P.best) { P.best = lt; try { localStorage.setItem('apex_best_' + settings.track, lt); } catch (e) { } $('hbest').textContent = 'BEST ' + fmt(lt); flashMsg('NEW BEST LAP', '#7af7ff'); beep(1320, .25, .12); }
  if (P.cross > settings.laps) return finishRace();
  if (P.cross === settings.laps) setTimeout(() => flashMsg('FINAL LAP', '#ffcc00'), P.best === lt ? 1200 : 0);
  $('hlap').innerHTML = Math.min(P.cross, settings.laps) + '<span>/' + settings.laps + '</span>';
}
function stepAI(dt) {
  const pd = playerDist(), dset = DIFF[settings.diff];
  for (const a of AIs) {
    if (state === 'countdown') continue;
    const pos = posOnTrack(a.d, a.lane), i = pos.i;
    let target = Math.min(MAXV * a.skill * dset.ai, T.lim[(i + 6) % N] * .98 * a.skill * (dset.ai + .04));
    const gap = pd - a.d; // player ahead → positive
    if (a.finishTime == null) { if (gap > 30) target *= 1 + Math.min(.12, gap / 900) * dset.rub * 2; if (gap < -40) target *= 1 - Math.min(.1, -gap / 1200) * dset.rub; }
    else target *= .6;
    const offTrack = false; if (offTrack) target *= .5;
    a.speed += clamp(target - a.speed, -30 * dt, 15 * dt);
    // avoid cars ahead by changing lane
    a.laneTimer -= dt; if (a.laneTimer < 0) { a.laneT = clamp((rnd() - .5) * 8, -4.2, 4.2); a.laneTimer = 2 + rnd() * 4; }
    const pl = lateral(P.x, P.z, P.idx);
    const ahead = (pd - a.d + T.len * 10) % T.len;
    if (ahead > 0 && ahead < 14 && Math.abs(pl - a.lane) < 2.8) { a.laneT = pl > 0 ? pl - 4.5 : pl + 4.5; a.laneT = clamp(a.laneT, -4.5, 4.5); if (ahead < 7) a.speed = Math.min(a.speed, Math.abs(P.vf) * .97); }
    for (const b of AIs) if (b !== a) { const da = (b.d - a.d + T.len * 10) % T.len; if (da > 0 && da < 12 && Math.abs(b.lane - a.lane) < 2.6) { a.laneT = clamp(b.lane + (b.lane > 0 ? -4.4 : 4.4), -4.5, 4.5); if (da < 6) a.speed = Math.min(a.speed, b.speed * .98); } }
    a.lane = lerp(a.lane, a.laneT, dt * .9);
    a.d += a.speed * dt;
    if (a.finishTime == null && a.d >= settings.laps * T.len) a.finishTime = raceTime;
  }
  // player ↔ AI contact
  for (const a of AIs) {
    const p = posOnTrack(a.d, a.lane), dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz);
    if (d < 2.6 && d > .01) {
      const nx = dx / d, nz = dz / d, push = (2.6 - d);
      P.x += nx * push * .8; P.z += nz * push * .8; a.lane -= (nx * T.nor[p.i].x + nz * T.nor[p.i].z) * push * .3;
      const rel = (P.vx - Math.sin(p.th) * a.speed) * nx + (P.vz - Math.cos(p.th) * a.speed) * nz;
      if (rel < 0) { P.vx -= nx * rel * 1.2; P.vz -= nz * rel * 1.2; a.speed *= .96; if (rel < -3) { thud(-rel / 40); shake = Math.min(1, -rel / 20); } }
    }
  }
}
function placeCars(fdt) {
  fdt = fdt || 1 / 60;
  P.car.position.set(P.x, 0, P.z); P.car.rotation.set(0, P.th, 0);
  // body lean (visual only)
  P.car.rotation.z = -P.steer * clamp(Math.abs(P.vf) / MAXV, 0, 1) * .06; P.car.rotation.x = (input.brake ? .02 : 0) - (input.gas ? .012 : 0);
  const ud = P.car.userData, fl = ud.flip ? -1 : 1, roll = P.vf / .34;
  ud.wheels.forEach(w => w.rotation.x += roll * fdt * fl);
  ud.pivots.forEach(p => p.rotation.y = P.steer * .45 * fl);
  ud.tailMat.emissiveIntensity = input.brake ? 6 : 1.2;
  for (const a of AIs) {
    const p = posOnTrack(a.d, a.lane), q = posOnTrack(a.d + 3, a.lane);
    a.mesh.position.set(p.x, 0, p.z); a.mesh.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    const au = a.mesh.userData, af = au.flip ? -1 : 1;
    au.wheels.forEach(w => w.rotation.x += a.speed / .34 * fdt * af);
    const k = T.curv[p.i]; au.pivots.forEach(pv => pv.rotation.y = clamp(k * 40, -.4, .4) * af);
  }
}

/* ==========================================================================
   9. HUD — position, laps, speedometer, minimap
   ========================================================================== */
let miniBase = null, miniTf = null;
function buildMinimap() {
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9; for (const p of T.pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const S = 260 / Math.max(maxX - minX, maxZ - minZ); miniTf = (x, z) => [150 + (x - (minX + maxX) / 2) * S, 150 + (z - (minZ + maxZ) / 2) * S];
  miniBase = document.createElement('canvas'); miniBase.width = miniBase.height = 300; const g = miniBase.getContext('2d');
  g.lineJoin = 'round'; g.beginPath(); T.pts.forEach((p, i) => { const [x, y] = miniTf(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 16; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 8; g.stroke();
  const [sx, sy] = miniTf(T.pts[0].x, T.pts[0].z); g.fillStyle = '#ffcc00'; g.fillRect(sx - 6, sy - 6, 12, 12);
}
function drawMinimap() {
  const c = $('mini'), g = c.getContext('2d'); g.clearRect(0, 0, 300, 300); g.drawImage(miniBase, 0, 0);
  for (const a of AIs) { const p = posOnTrack(a.d, a.lane), [x, y] = miniTf(p.x, p.z); g.fillStyle = '#' + a.color.toString(16).padStart(6, '0'); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); }
  const [x, y] = miniTf(P.x, P.z); g.save(); g.translate(x, y); g.rotate(-P.th + Math.PI); g.fillStyle = '#ffcc00'; g.strokeStyle = '#000'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
}
function drawGauge() {
  const c = $('gauge'), g = c.getContext('2d'), cx = 190, cy = 200, R = 160; g.clearRect(0, 0, 380, 380);
  const kmh = Math.abs(P.vf) * 3.6, max = 340, a0 = Math.PI * .75, a1 = Math.PI * 2.25;
  g.beginPath(); g.arc(cx, cy, R, a0, a1); g.lineWidth = 22; g.strokeStyle = 'rgba(10,12,20,.55)'; g.stroke();
  const af = a0 + (a1 - a0) * clamp(kmh / max, 0, 1);
  const gr = g.createLinearGradient(0, 0, 380, 0); gr.addColorStop(0, '#2fd0ff'); gr.addColorStop(.7, '#ffcc00'); gr.addColorStop(1, '#ff3d6e');
  g.beginPath(); g.arc(cx, cy, R, a0, af); g.strokeStyle = gr; g.lineWidth = 22; g.lineCap = 'round'; g.stroke();
  g.lineCap = 'butt'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3;
  for (let v = 0; v <= max; v += 20) { const a = a0 + (a1 - a0) * v / max, r1 = R - 26, r2 = R - (v % 60 === 0 ? 42 : 34); g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke(); }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'italic 900 78px Arial'; g.fillText(Math.round(kmh), cx, cy + 22);
  g.font = '700 22px Arial'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('KM/H', cx, cy + 58);
  let gi = 0; while (gi < GEARS.length - 2 && Math.abs(P.vf) > GEARS[gi + 1]) gi++;
  g.font = 'italic 900 36px Arial'; g.fillStyle = '#ffcc00'; g.fillText(P.vf < -1 ? 'R' : (Math.abs(P.vf) < 1 ? 'N' : gi + 1), cx, cy + 112);
}
function updateHUD(dt) {
  const pd = playerDist();
  let pos = 1; for (const a of AIs) if (a.d > pd) pos++;
  if (state === 'finished') pos = P.finishPos;
  $('hpos').innerHTML = pos + '<span>/' + (AIs.length + 1) + '</span>';
  if (state === 'race') { let ahead = 1e9, behind = 1e9; for (const a of AIs) { const g = a.d - pd; if (g > 0 && g < ahead) ahead = g; if (g < 0 && -g < behind) behind = -g; } const sp = Math.max(25, Math.abs(P.vf));
    $('hgap').innerHTML = (ahead < 1e8 ? '<b style="color:#ff6b6b">▲ ' + (ahead / sp).toFixed(1) + 's</b>' : '<b style="color:#ffcc00">LEADER</b>') + (behind < 1e8 ? ' &nbsp;<b style="color:#6bffb0">▼ ' + (behind / sp).toFixed(1) + 's</b>' : ''); }
  $('htime').textContent = fmt(state === 'finished' ? P.finishTime : raceTime);
  $('nitrof').style.height = (P.nitro * 100) + '%';
  drawGauge(); drawMinimap();
  if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) $('msg').style.opacity = 0; }
  if (driftTimer > 0) { driftTimer -= dt; if (driftTimer <= 0) $('drift').style.opacity = 0; }
  if (P.wrong > 1.2) { $('msg').textContent = 'WRONG WAY'; $('msg').style.color = '#ff3d6e'; $('msg').style.opacity = 1; msgTimer = .3; }
}

/* ==========================================================================
   10. RACE FLOW — countdown, finish, results
   ========================================================================== */
let cdShown = null;
function updateCountdown(dt) {
  cdTime -= dt; const n = Math.ceil(cdTime - .6);
  const label = cdTime > .6 ? String(Math.min(3, n)) : (cdTime > -0.6 ? 'GO!' : '');
  if (label !== cdShown) {
    cdShown = label; const el = $('cd'); el.textContent = label; el.classList.remove('pop'); void el.offsetWidth; if (label) el.classList.add('pop');
    if (label === 'GO!') beep(1046, .5, .2); else if (label) beep(523, .25, .15);
  }
  if (cdTime <= .6 && state === 'countdown') { state = 'race'; raceTime = 0; }
}
function finishRace() {
  state = 'finished'; P.finishTime = raceTime;
  const pd = settings.laps * T.len; let pos = 1; for (const a of AIs) if (a.finishTime != null && a.finishTime < raceTime) pos++;
  P.finishPos = pos;
  flashMsg(pos === 1 ? 'VICTORY!' : 'FINISH — P' + pos, pos === 1 ? '#ffcc00' : '#fff', 3);
  beep(pos === 1 ? 1318 : 880, .6, .18);
  setTimeout(showResults, 2600);
}
function showResults() {
  const rows = [{ name: 'YOU', t: P.finishTime, me: true }];
  for (const a of AIs) {
    let t = a.finishTime;
    if (t == null) { const rem = settings.laps * T.len - a.d; t = raceTime + rem / Math.max(20, a.speed); }
    rows.push({ name: a.name, t });
  }
  rows.sort((a, b) => a.t - b.t);
  $('rTable').innerHTML = rows.map((r, i) => '<tr class="' + (r.me ? 'me' : '') + '"><td>P' + (i + 1) + '</td><td>' + r.name + '</td><td style="text-align:right">' + fmt(r.t) + '</td></tr>').join('');
  const myPos = rows.findIndex(r => r.me) + 1;
  $('rTitle').textContent = myPos === 1 ? 'VICTORY!' : myPos <= 3 ? 'PODIUM — P' + myPos : 'FINISHED — P' + myPos;
  const bl = P.lapTimes.length ? Math.min(...P.lapTimes) : null;
  $('rBest').textContent = 'Best lap this race: ' + fmt(bl) + '   ·   Track record: ' + fmt(P.best);
  $('results').classList.remove('hidden'); $('touch').classList.add('hidden');
}

/* ==========================================================================
   11. INPUT
   ========================================================================== */
const KEYMAP = { arrowup: 'gas', w: 'gas', arrowdown: 'brake', s: 'brake', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', ' ': 'drift', shift: 'nitro', n: 'nitro' };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); auInit();
  if (KEYMAP[k]) { input[KEYMAP[k]] = true; e.preventDefault(); }
  if (k === 'c' && (state === 'race' || state === 'countdown')) { camMode = (camMode + 1) % 3; }
  if ((k === 'p' || k === 'escape') && (state === 'race' || state === 'countdown' || state === 'paused')) togglePause();
  if (k === 'm') toggleSound();
  if (k === 'enter' && state === 'menu') startRace();
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (KEYMAP[k]) input[KEYMAP[k]] = false; });
const TC = { tcL: 'left', tcR: 'right', tcG: 'gas', tcB: 'brake', tcN: 'nitro', tcD: 'drift' };
for (const id in TC) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); auInit(); el.setPointerCapture(e.pointerId); input[TC[id]] = true; el.classList.add('on'); });
  const up = () => { input[TC[id]] = false; el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
renderer.domElement.addEventListener('pointerdown', () => auInit());
function togglePause() {
  if (state === 'paused') { state = prevState; $('pause').classList.add('hidden'); if (isTouch) $('touch').classList.remove('hidden'); }
  else { prevState = state; state = 'paused'; $('pause').classList.remove('hidden'); $('touch').classList.add('hidden'); }
}
function toggleSound() { settings.sound = !settings.sound; saveSettings(); if (AU.master) AU.master.gain.value = settings.sound ? .7 : 0; $('bSound').textContent = 'SOUND: ' + (settings.sound ? 'ON' : 'OFF'); }
function saveSettings() { try { localStorage.setItem('apex_real_settings', JSON.stringify(settings)); } catch (e) { } }
$('pbtn').onclick = () => { if (state === 'race' || state === 'countdown') togglePause(); };
$('bResume').onclick = togglePause;
$('bRestart').onclick = () => { $('pause').classList.add('hidden'); startRace(); };
$('bSound').onclick = toggleSound;
$('bMenu').onclick = () => { $('pause').classList.add('hidden'); showMenu(); };
$('rAgain').onclick = () => startRace();
$('rMenu').onclick = () => showMenu();

/* ==========================================================================
   12. MENU
   ========================================================================== */
function opts(el, list, key, cb) {
  el.innerHTML = '';
  list.forEach(([v, label]) => { const b = document.createElement('button'); b.className = 'opt' + (settings[key] === v ? ' sel' : ''); b.textContent = label; b.onclick = () => { settings[key] = v; saveSettings(); [...el.children].forEach(c => c.classList.remove('sel')); b.classList.add('sel'); cb && cb(); }; el.appendChild(b); });
}
function paintColor() { return settings.paint >= 0 ? CAR_COLORS[settings.paint] : CARS[settings.car].color; }
const STAT_RANGE = { vmax: [64, 77, 'TOP SPEED'], acc: [19, 25, 'ACCELERATION'], grip: [7, 12, 'GRIP'], nos: [.8, 1.6, 'NITRO'] };
function renderGarage() {
  const c = CARS[settings.car]; $('carName').textContent = c.name; $('carTag').textContent = c.tag;
  $('carStats').innerHTML = Object.entries(STAT_RANGE).map(([k, [a, b, l]]) => '<div class="st"><span>' + l + '</span><i><em style="width:' + Math.round(clamp((c.stats[k] - a) / (b - a), .06, 1) * 100) + '%"></em></i></div>').join('');
  const op = $('optPaint'); op.innerHTML = '';
  [-1, ...CAR_COLORS.keys()].forEach(i => { const d = document.createElement('div'); d.className = 'sw' + (settings.paint === i ? ' sel' : ''); const col = i < 0 ? c.color : CAR_COLORS[i]; d.style.background = '#' + col.toString(16).padStart(6, '0'); if (i < 0) d.title = 'Factory'; if (i < 0) d.style.outline = '2px dashed rgba(255,255,255,.5)'; d.onclick = () => { settings.paint = i; saveSettings(); renderGarage(); previewTrack(); }; op.appendChild(d); });
}
function stepCar(d) { settings.car = (settings.car + d + CARS.length) % CARS.length; settings.paint = -1; saveSettings(); renderGarage(); previewTrack(); }
$('carPrev').onclick = () => stepCar(-1); $('carNext').onclick = () => stepCar(1);
function refreshBest() { const b = +localStorage.getItem('apex_best_' + settings.track); $('bestLine').textContent = b ? 'TRACK RECORD  ' + fmt(b) : ''; }
function showMenu() {
  state = 'menu'; $('hud').classList.add('hidden'); $('results').classList.add('hidden'); $('touch').classList.add('hidden'); $('menu').classList.remove('hidden');
  opts($('optTrack'), [['coast', 'SUNSET COAST'], ['night', 'MIDNIGHT CIRCUIT']], 'track', () => { refreshBest(); previewTrack(); });
  opts($('optDiff'), [['easy', 'EASY'], ['normal', 'NORMAL'], ['hard', 'HARD']], 'diff');
  opts($('optLaps'), [[2, '2'], [3, '3'], [5, '5']], 'laps');
  opts($('optGfx'), [['high', 'HIGH'], ['medium', 'MEDIUM'], ['low', 'LOW']], 'gfx', () => { prScale = 1; applyGfx(); previewTrack(); });
  renderGarage();
  refreshBest(); previewTrack();
}
let menuCar = null;
function previewTrack() {
  buildWorld(settings.track);
  if (P.car) { scene.remove(P.car); P.car = null; } AIs.forEach(a => scene.remove(a.mesh)); AIs = [];
  if (menuCar) scene.remove(menuCar);
  menuCar = makeCar(CARS[settings.car], paintColor(), true); const p = posOnTrack(60, 0); menuCar.position.set(p.x, 0, p.z); menuCar.rotation.y = p.th; scene.add(menuCar);
  Object.assign(P, { x: p.x, z: p.z, th: p.th, vf: 0, vl: 0 });
}
function startRace() { auInit(); if (menuCar) { scene.remove(menuCar); menuCar = null; } setupRace(); }
$('goBtn').onclick = startRace;


/* ==========================================================================
   8. CAMERA & EFFECTS
   ========================================================================== */
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function camTarget() {
  const fx = Math.sin(P.th), fz = Math.cos(P.th);
  const presets = [[7.4, 2.5, 4], [5.0, 1.65, 5], [-.1, 1.05, 12]];
  const [back, up, look] = presets[camMode];
  let vx = fx, vz = fz; const sp = Math.hypot(P.vx, P.vz);
  if (camMode < 2 && sp > 5) { vx = lerp(fx, P.vx / sp, .35); vz = lerp(fz, P.vz / sp, .35); const l = Math.hypot(vx, vz); vx /= l; vz /= l; }
  return { pos: new THREE.Vector3(P.x - vx * back, up, P.z - vz * back), look: new THREE.Vector3(P.x + fx * look, camMode === 2 ? .95 : 1.0, P.z + fz * look) };
}
function snapCamera() { const t = camTarget(); camPos.copy(t.pos); camLook.copy(t.look); }
function updateCamera(dt) {
  if (state === 'finished') {
    const a = raceTime * .25; camPos.lerp(new THREE.Vector3(P.x + Math.cos(a) * 9, 2.6, P.z + Math.sin(a) * 9), dt * 2); camLook.lerp(new THREE.Vector3(P.x, .8, P.z), dt * 4);
  } else {
    const t = camTarget(), k = camMode === 2 ? 1 : clamp(dt * 7, 0, 1);
    camPos.lerp(t.pos, k); camLook.lerp(t.look, camMode === 2 ? 1 : clamp(dt * 12, 0, 1));
  }
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += (Math.random() - .5) * shake * .45; camera.position.y += (Math.random() - .5) * shake * .35; shake = Math.max(0, shake - dt * 2.5); }
  // subtle road vibration at speed
  const vib = clamp(Math.abs(P.vf) / MAXV, 0, 1) * .012; camera.position.y += (Math.random() - .5) * vib;
  camera.lookAt(camLook);
  const fov = 62 + clamp(Math.abs(P.vf) / MAXV, 0, 1.3) * 10 + (P.boosting ? 8 : 0);
  camera.fov = lerp(camera.fov, fov, dt * 3); camera.updateProjectionMatrix();
  $('boostfx').style.opacity = P.boosting ? 1 : 0;
  followSun();
}
function followSun() {
  const sun = world.userData.sun, sd = world.userData.sunDir;
  sun.position.set(P.x + sd.x * 200, sd.y * 200, P.z + sd.z * 200); sun.target.position.set(P.x, 0, P.z);
}
const SMOKE_N = 240;
const smokeGeo = new THREE.BufferGeometry(); const smokePos = new Float32Array(SMOKE_N * 3), smokeLife = new Float32Array(SMOKE_N), smokeVel = [];
for (let i = 0; i < SMOKE_N; i++) { smokePos[i * 3 + 1] = -100; smokeVel.push(new THREE.Vector3()); }
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ map: smokeTex, size: 2.2, transparent: true, opacity: .22, depthWrite: false, color: 0xcfcfcf }));
smoke.frustumCulled = false; scene.add(smoke); let smokeI = 0, skidAcc = 0;
function emitSmoke(x, z) { const i = smokeI++ % SMOKE_N; smokePos[i * 3] = x; smokePos[i * 3 + 1] = .35; smokePos[i * 3 + 2] = z; smokeLife[i] = 1; smokeVel[i].set((Math.random() - .5) * 2, .8 + Math.random(), (Math.random() - .5) * 2); }
function updateSmoke(dt) {
  const sliding = Math.abs(P.vl) > 4.5 && Math.abs(P.vf) > 10, hardBrake = input.brake && P.vf > 25;
  const fx = Math.sin(P.th), fz = Math.cos(P.th), rx = Math.cos(P.th), rz = -Math.sin(P.th);
  if (sliding || (P.boosting && Math.random() < .2)) for (const s of [-1, 1]) emitSmoke(P.x - fx * 1.35 + rx * s * .8, P.z - fz * 1.35 + rz * s * .8);
  skidAcc += Math.hypot(P.vx, P.vz) * dt;
  if ((sliding || hardBrake) && skidAcc > .55 && skids) {
    skidAcc = 0; const dir = Math.atan2(P.vx, P.vz);
    for (const s of [-1, 1]) addSkid(P.x - fx * 1.35 + rx * s * .8, P.z - fz * 1.35 + rz * s * .8, dir);
  }
  for (let i = 0; i < SMOKE_N; i++) { if (smokeLife[i] <= 0) continue; smokeLife[i] -= dt * .8; const v = smokeVel[i]; smokePos[i * 3] += v.x * dt; smokePos[i * 3 + 1] += v.y * dt; smokePos[i * 3 + 2] += v.z * dt; if (smokeLife[i] <= 0) smokePos[i * 3 + 1] = -100; }
  smokeGeo.attributes.position.needsUpdate = true;
}
let frameN = 0, fpsAcc = 0, fpsFrames = 0;
function render(dt) {
  frameN++; FLAG_T.value += dt;
  if (water) water.material.uniforms.time.value += dt * .6;
  if (world && frameN % gfx().shadowEvery === 0) world.userData.sun.shadow.needsUpdate = true;
  if (flare) flare.position.copy(camera.position).addScaledVector(world.userData.sunDir, 1500);
  if (gfx().post) composer.render(); else renderer.render(scene, camera);
  // adaptive resolution: keep the frame rate smooth on slower phones
  if (state === 'race' || state === 'countdown') {
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc > 2) { const fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0;
      if (fps < 42 && prScale > .62) { prScale = Math.max(.6, prScale - .12); applyGfx(); }
      else if (fps > 57 && prScale < 1) { prScale = Math.min(1, prScale + .06); applyGfx(); } }
  }
}
/* lens flare for the low sun + nitro flames */
let flare = null;
const flareTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.2, 'rgba(255,230,190,.6)'); gr.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const ringTex = canvasTex(128, 128, (g) => { g.strokeStyle = 'rgba(180,220,255,.35)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke(); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 60); gr.addColorStop(0, 'rgba(255,200,140,.25)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
function afterWorld(def) {
  flare = null;
  if (!def.night && settings.gfx === 'high') {
    const holder = new THREE.PointLight(0xffffff, 0, 1); const lf = new Lensflare();
    lf.addElement(new LensflareElement(flareTex, 500, 0, new THREE.Color(0xffe2c0)));
    lf.addElement(new LensflareElement(ringTex, 90, .45)); lf.addElement(new LensflareElement(ringTex, 140, .7)); lf.addElement(new LensflareElement(flareTex, 60, .9)); lf.addElement(new LensflareElement(ringTex, 220, 1));
    holder.add(lf); world.add(holder); flare = holder;
  }
}
const flameMat = new THREE.SpriteMaterial({ map: smokeTex, color: 0x7ab8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const flameCore = new THREE.SpriteMaterial({ map: smokeTex, color: 0xffb060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
function updateFlames() {
  const ud = P.car && P.car.userData; if (!ud) return;
  if (!ud.flames) { ud.flames = []; for (const x of [-.42, .42]) { const a = new THREE.Sprite(flameMat), b = new THREE.Sprite(flameCore); a.position.set(x, .4, ud.rearZ - .25); b.position.set(x, .4, ud.rearZ - .12); P.car.add(a); P.car.add(b); ud.flames.push(a, b); } }
  const on = P.boosting; ud.flames.forEach((f, i) => { f.visible = on; if (on) { const s = (i % 2 ? .45 : .9) * (.7 + Math.random() * .6); f.scale.set(s, s, 1); } });
}

/* ==========================================================================
   13. MAIN LOOP + BOOT
   ========================================================================== */
let last = performance.now(), acc = 0, menuT = 0;
function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (state === 'menu' && menuCar) {
    menuT += dt; const a = menuT * .22;
    camera.position.set(P.x + Math.cos(a) * 7.5, 1.7 + Math.sin(menuT * .2) * .4, P.z + Math.sin(a) * 7.5); camera.lookAt(P.x, .6, P.z);
    if (camera.fov !== 50 || !camera.view || !camera.view.enabled) { camera.fov = 50; camera.setViewOffset(innerWidth, innerHeight, -innerWidth * .24, 0, innerWidth, innerHeight); camera.updateProjectionMatrix(); }
    followSun();
  } else if (state === 'countdown' || state === 'race' || state === 'finished') {
    if (camera.view && camera.view.enabled) { camera.clearViewOffset(); }
    if (state === 'countdown') updateCountdown(dt);
    else if (cdTime > -0.6) updateCountdown(dt);
    acc += dt; const h = 1 / 120; let steps = 0;
    while (acc >= h && steps++ < 14) { stepPlayer(h); stepAI(h); acc -= h; if (state === 'race' || state === 'finished') raceTime += h; }
    if (acc > h) acc = 0;
    placeCars(dt); updateSmoke(dt); updateFlames(); updateCamera(dt); updateHUD(dt);
  }
  updateAudio(dt);
  render(dt);
  requestAnimationFrame(loop);
}
window.__S = scene; window.__G = { P, input, sim(sec, pilot) { const h = 1 / 120; for (let t = 0; t < sec; t += h) { if (pilot) pilot(); if (state === 'countdown') updateCountdown(h); else if (cdTime > -0.6) updateCountdown(h); if (state === 'race' || state === 'finished' || state === 'countdown') { stepPlayer(h); stepAI(h); if (state !== 'countdown') raceTime += h; updateSmoke(h); } } placeCars(.016); updateCamera(.1); updateHUD(.016); },
  get T() { return T; }, get AIs() { return AIs; }, get state() { return state; }, get raceTime() { return raceTime; } };
loadAssets(p => { $('lbar').style.width = Math.round(p * 100) + '%'; }).then(() => {
  $('loading').classList.add('hidden'); showMenu(); requestAnimationFrame(loop);
}).catch(e => { $('loading').textContent = 'LOAD ERROR: ' + e.message; console.error(e); });
