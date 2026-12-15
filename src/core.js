// Deep Light · core: renderer, scene, shared state, timeline, helpers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const mergeGeo = mergeGeometries;

// =====================================================================
// TIMELINE (seconds). Everything fits in 60 s, credits included.
// The secret: the whole seabed is the back of one sleeping Leviathan.
// =====================================================================
export const T = {
  // 1 · the beautiful ocean
  STIR: 4.6,                                         // something under the sand shifts (most people miss it)
  // 2 · the warning
  WHALE: 6.2, WHALE_LOOK: 8.6, WHALE_OUT: 12.4,
  DOLPHIN: 8.2, D_TURN: 10.9, D_FLEE: 12.3, FISH_FLEE: 12.0,
  // 3 · something is hunting you
  TORCH_FAIL: 13.0, DARK: 14.4, ANG: 14.0, ANG_REVEAL: 17.0, ANG_END: 20.2,
  DIVER: 14.6, DIVER_YANK: 18.1, RADIO1: 18.6,
  // 4 · the shark
  SHARK: 20.0, S_SWING: 23.2, S_CHARGE: 24.3, S_BITE: 25.4, S_SENSE: 25.8, S_FLEE: 26.5, BOOM: 26.2, SHARK_END: 28.6,
  // 5 · the kraken and the parasite
  KRAKEN: 28.0, WRIST: 30.0, PARASITE: 30.6, KBODY: 31.6, K_SENSE: 34.2, K_FLEE: 34.8, KRAKEN_END: 36.6,
  // 6 · the beautiful lie
  REEF: 36.2, LURE: 39.0, RADIO2: 39.5, LURE_MOVE: 41.6,
  // 7 · the Leviathan
  LIGHTOUT: 43.0, HEAVE: 43.5, EYE_OPEN: 46.0, EYE_LOCK: 47.8, TURN: 50.2, MOUTH: 51.6, LUNGE: 54.2, SWALLOW: 55.7, INSIDE: 55.9, BLACK: 57.0,
  // credits
  CREDITS: 57.0, AGAIN: 60.0, LOOP: 150,
};
export const SCENES = [['The beautiful ocean', 0], ['The warning', 6.0], ['Something is hunting you', 12.8], ['The shark', 19.8],
  ['The kraken', 27.8], ['The beautiful lie', 36.0], ['The Leviathan', 42.8], ['The eye', 45.6], ['Credits', 56.9]];

// =====================================================================
// RENDERER / SCENE / CAMERA
// =====================================================================
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
export const BG = new THREE.Color(0x021520), BG_DARK = new THREE.Color(0x000203), FOG = new THREE.Color(0x03202e);
scene.background = BG.clone();
scene.fog = new THREE.FogExp2(FOG.getHex(), 0.028);

export const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.03, 400);
camera.rotation.order = 'YXZ';
export const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
camera.position.set(0, 1.5, 0);

// every light lives in the scene from the start: changing the light count would recompile every shader mid-dive
export const hemi = new THREE.HemisphereLight(0x6fd6ff, 0x021018, 1.1); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0x9fe8ff, 1.4); sun.position.set(3, 20, 2); scene.add(sun);
export const lureLight = new THREE.PointLight(0x9fffe0, 0, 9, 1.6); scene.add(lureLight);   // anglerfish lure, kraken glow, the false rescue light
export const levLight = new THREE.PointLight(0x46ffd2, 0, 40, 1.2); scene.add(levLight);     // the Leviathan's own glow
export const fillLight = new THREE.PointLight(0x88ffcc, 0, 6, 2); scene.add(fillLight);       // the lost diver's glow stick, the parasite

export const U = { uTime: { value: 0 }, uPx: { value: 600 }, uDim: { value: 1 } };
export function updatePx() {
  if (renderer.xr.isPresenting) return;
  U.uPx.value = innerHeight * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
updatePx();

// =====================================================================
// SHARED STATE (one object everyone reads)
// =====================================================================
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const S = {
  t: 0, dt: 0, now: 0, running: false, xr: false, dim: 1,
  head: V(), fwd: V(), fwdFlat: V(), rightFlat: V(), camQ: new THREE.Quaternion(),
  fear: 0.1, o2: 100, torch: 1, battery: 100, flash: 0, blackout: false, fired: {},
  shake: 0,               // seabed tremor 0..1 (environment moves, never the camera)
  breathe: 0,             // Leviathan breathing amplitude 0..1
  sonar: 0,               // 0 calm, 1 unknown, 2 multiple, 3 too large
  signal: 1,              // radio signal 0..1
  warn: '',
};
export const once = (k, fn) => { if (!S.fired[k]) { S.fired[k] = 1; fn(); } };
export const UP = new THREE.Vector3(0, 1, 0);
export const tA = V(), tB = V(), tC = V(), tD = V(), tQ = new THREE.Quaternion();
export { V };

export const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
export const win = (t, a, b, f = 0.8) => smooth(a, a + f, t) * (1 - smooth(b - f, b, t));
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const lerp = (a, b, k) => a + (b - a) * k;
// swing a flat direction round to where you are looking now (works even straight behind you)
export const steer = (dir, rate, dt) => {
  const a = Math.atan2(dir.x, dir.z); let d = Math.atan2(S.fwdFlat.x, S.fwdFlat.z) - a; d = Math.atan2(Math.sin(d), Math.cos(d));
  const n = a + d * Math.min(rate * dt, 1); dir.set(Math.sin(n), 0, Math.cos(n));
};
// deterministic hash noise for canvas textures
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

// =====================================================================
// SHARED MATERIAL HELPERS
// =====================================================================
const SPRITE_FRAG = `varying vec3 vC; varying float vA;
  void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a; gl_FragColor = vec4(vC, a * vA); }`;
export const pointsMat = (vertex, extra = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U, ...extra }, vertexShader: vertex, fragmentShader: SPRITE_FRAG,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
export const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
export const glowSprite = (color, scale, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity, fog: false }));
  s.scale.setScalar(scale); return s;
};
// canvas → texture
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (!opts.linear) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  t.anisotropy = 8; return t;
}
// height canvas → tangent-space normal map (gives skin real relief without extra triangles)
export function normalFromHeight(w, h, heightFn, strength = 2, repeat) {
  const H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = heightFn(x / w, y / h);
  return canvasTex(w, h, (c) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = H[y * w + ((x - 1 + w) % w)], r = H[y * w + ((x + 1) % w)], u = H[((y - 1 + h) % h) * w + x], d = H[((y + 1) % h) * w + x];
      let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1; const k = 1 / Math.hypot(nx, ny, nz);
      img.data.set([(nx * k * 0.5 + 0.5) * 255, (ny * k * 0.5 + 0.5) * 255, (nz * k * 0.5 + 0.5) * 255, 255], (y * w + x) * 4);
    }
    c.putImageData(img, 0, 0);
  }, { linear: true, repeat });
}
// overlapping scale pattern 0..1 (used by the Leviathan, the seabed, the eyelids)
export function scaleHeight(u, v, nu, nv) {
  const y = v * nv, row = Math.floor(y), x = u * nu + (row % 2) * 0.5;
  const fx = x - Math.floor(x) - 0.5, fy = y - row;
  const d = Math.hypot(fx * 1.25, (fy - 0.15) * 1.0);
  return Math.max(0, 1 - d * 1.6) * (0.65 + 0.35 * fy) + hash(Math.floor(x), row) * 0.08;
}

// =====================================================================
// WORLD-SPACE PARTICLE BURSTS (sparkles, bubbles, sand)
// =====================================================================
const bursts = [];
export function spawnBurst(pos, color, n = 70, speed = 1.6, size = 0.05, life = 1.6, up = 0) {
  const P = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(speed * rand(0.3, 1)); v.y += up * rand(0.5, 1); vel.push(v); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.position.copy(pos); p.frustumCulled = false; scene.add(p); bursts.push({ p, vel, age: 0, life });
}
export function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]; b.age += dt; const p = b.p.geometry.attributes.position;
    for (let k = 0; k < b.vel.length; k++) { const v = b.vel[k]; p.setXYZ(k, v.x * b.age, v.y * b.age, v.z * b.age); }
    p.needsUpdate = true; b.p.material.opacity = Math.max(0, 1 - b.age / b.life);
    if (b.age > b.life) { scene.remove(b.p); b.p.geometry.dispose(); b.p.material.dispose(); bursts.splice(i, 1); }
  }
}
export function clearBursts() { bursts.forEach(b => { scene.remove(b.p); b.p.geometry.dispose(); b.p.material.dispose(); }); bursts.length = 0; }

// flicker helper (torch, lure); no strobe: changes at most every ~140 ms
export const flick = p => (Math.sin(Math.floor(performance.now() / 140) * 91.37) * 43758.5453 % 1 + 1) % 1 < p ? 0.08 : 1;

// rumble on Quest controllers (and phone vibration)
export function buzz(intensity, ms) {
  const s = renderer.xr.getSession();
  if (s) for (const src of s.inputSources) {
    const gp = src.gamepad; if (!gp) continue;
    const h = gp.hapticActuators && gp.hapticActuators[0];
    if (h && h.pulse) h.pulse(intensity, ms);
    else if (gp.vibrationActuator && gp.vibrationActuator.playEffect) gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity }).catch(() => {});
  }
  else if (navigator.vibrate) navigator.vibrate(ms);
}
