// Deep Light · core: renderer, scene, shared state, timeline, helpers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const mergeGeo = mergeGeometries;

// =====================================================================
// TIMELINE (seconds). Hard cap: 60 s, credits included.
// One continuous world; the beats overlap. The secret: the seabed is one sleeping creature.
// =====================================================================
export const T = {
  // 1 · the beautiful ocean (jellies, schools, a whale far off); the sand breathes once; most people miss it
  STIR: 4.0, CALM: 9.0,
  // 2 · the mantas: one glides right past your face. Its eyes are red.
  MANTA: 4.0, MANTA_CLOSE: 6.5, MANTA_GONE: 9.6,
  // 3 · something on your hand  · 4 · something round your wrist
  PARASITE: 10.0, P_WRIST: 12.6, P_GROW: 13.4, COIL: 14.6, WRAP: 16.0, TUG: 18.0, RELEASE: 19.8,
  // 4b · the arm on your wrist belongs to a kraken: it rises in front of you and stares (red eyes), then the shark scares it off
  KRAKEN: 13.7, KBODY: 15.8, K_STARE: 18.1, K_FLEE: 20.0, K_GONE: 21.5,
  // 5 · the shark (your torch stutters as it charges)
  PRED: 18.4, P_CIRCLE: 18.4, P_SWING: 22.4, P_CHARGE: 24.0, P_BITE: 25.0, P_FLEE: 26.0, PRED_END: 28.6, FISH_FLEE: 18.8, TORCH_FAIL: 23.8, TORCH_BACK: 26.3,
  // 6 · the light that is not the surface
  LURE: 26.4, RADIO: 27.0, LURE_NEAR: 29.0, ANG_REVEAL: 30.2, ANG_LUNGE: 31.9, ANG_SNAP: 32.45, ANG_FLEE: 33.0,
  // 7 · the seabed gives way: you fall, deep, into the dark, and land on something
  FALL: 32.6, LAND: 36.3,
  // 8 · the Leviathan
  BREATHE: 36.8, HEAVE: 38.4, SAND: 39.6, EYE_OPEN: 41.0, EYE_WIDE: 43.6, TRACK: 44.0, ROCKS: 46.0,
  ROLL: 48.6, MOUTH: 50.6, SWALLOW: 53.4, INSIDE: 55.0, JAW2: 55.15, FEINT: 55.94, STRIKE: 56.68, CLAMP: 57.03, BLACK: 57.4,
  // credits
  CREDITS: 57.5, AGAIN: 60.0, LOOP: 150,
};
export const SCENES = [['The beautiful ocean', 0], ['The mantas', 5.0], ['On your hand', 9.6], ['The kraken', 13.5], ['The shark', 21.8], ['The light', 26.2],
  ['The fall', 32.0], ['The seabed', 36.4], ['The eye', 40.6], ['Swallowed', 48.4]];

// =====================================================================
// RENDERER / SCENE / CAMERA
// =====================================================================
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
// clear blue-green water: visibility ~40 m, colour shifts to blue with distance (not mud)
export const BG = new THREE.Color(0x06324a), BG_DARK = new THREE.Color(0x00060a), FOG = new THREE.Color(0x0a3e58);
scene.background = BG.clone();
scene.fog = new THREE.FogExp2(FOG.getHex(), 0.019);

export const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 400);
camera.rotation.order = 'YXZ';
export const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
camera.position.set(0, 1.5, 0);

// every light lives in the scene from the start: changing the light count would recompile every shader mid-dive
export const hemi = new THREE.HemisphereLight(0x8fe4ff, 0x0c2a30, 1.25); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xbff0ff, 1.6); sun.position.set(3, 20, 2); scene.add(sun);
export const lureLight = new THREE.PointLight(0x9fffe0, 0, 9, 1.6); scene.add(lureLight);   // anglerfish lure, kraken glow, the false rescue light
export const levLight = new THREE.PointLight(0x46ffd2, 0, 40, 1.2); scene.add(levLight);     // the Leviathan's own glow
export const fillLight = new THREE.PointLight(0x88ffcc, 0, 6, 2); scene.add(fillLight);       // the parasite's glow, the parasite
export const throatLight = new THREE.PointLight(0xff5a3a, 0, 30, 1.4); scene.add(throatLight); // the inside of the Leviathan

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
// SHARED GLSL: value noise / fbm / caustics (used by seabed, skin, light shafts, flesh)
// =====================================================================
export const NOISE_GLSL = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
  // cheap animated caustics: two warped interference layers, sharpened
  float caustic(vec2 p, float t){
    vec2 q = p + vec2(sin(p.y*1.3 + t*0.7), cos(p.x*1.1 - t*0.6)) * 0.45;
    float a = sin(q.x*2.7 + t*1.1) + sin(q.y*2.3 - t*0.9) + sin((q.x+q.y)*1.9 + t*0.8);
    vec2 r = p*1.7 + vec2(cos(p.y*0.9 - t*0.5), sin(p.x*1.4 + t*0.4)) * 0.6;
    float b = sin(r.x*2.9 - t*0.8) + sin(r.y*3.1 + t*1.0) + sin((r.x-r.y)*2.2 - t*0.7);
    return pow(clamp(1.0 - abs(a)*0.42, 0.0, 1.0), 6.0) * 0.6 + pow(clamp(1.0 - abs(b)*0.42, 0.0, 1.0), 6.0) * 0.4; }
`;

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
