// Deep Light · the creature field.
// The seabed is the back of one animal. Everything that lies on it (sand, rocks, coral, kelp, the eyelids, the lips,
// the teeth) is displaced by this one function, so eye, lid, skin, body and mouth are physically one surface.
// The GLSL and the JS twin below must stay identical: JS places rigid parts (eyeball, teeth, debris) on the same skin.
import { THREE, U, NOISE_GLSL } from './core.js';

// creature frame: origin O (under where you stand when it wakes), forward F (the way you were facing)
export const LV = {
  uBreath: { value: 0 }, uHeave: { value: 0 }, uHead: { value: 0 }, uRoll: { value: 0 },
  uMouth: { value: 0 }, uClose: { value: 0 }, uSkin: { value: 0 }, uReveal: { value: 0 }, uSeam: { value: 0 }, uThroat: { value: 0 }, uPores: { value: 0 }, uFalling: { value: 0 },
  uLevO: { value: new THREE.Vector2(0, 0) }, uLevF: { value: new THREE.Vector2(0, -1) },
};
export const EYE_B = 7.4;                 // eye: this far in front of you, on the slope of the head
export const MOUTH_L = 4.0, MOUTH_W = 2.3; // mouth: half-length (left-right) and half-width (front-back)

export const FIELD_GLSL = `
  uniform float uBreath, uHeave, uHead, uRoll, uMouth, uClose, uSkin, uReveal, uSeam;
  uniform vec2 uLevO, uLevF;
  vec2 levRight(){ return vec2(-uLevF.y, uLevF.x); }
  vec2 toLev(vec3 w){ vec2 d = w.xz - uLevO; return vec2(dot(d, levRight()), dot(d, uLevF)); }
  vec3 levToWorldDir(vec3 l){ vec2 r = levRight(); return vec3(r.x * l.x + uLevF.x * l.z, l.y, r.y * l.x + uLevF.y * l.z); }
  // displacement in creature space (x = right, y = up, z = forward)
  vec3 levField(vec2 p){
    float a = p.x, b = p.y;
    float env = exp(-(a*a/576.0 + (b-6.0)*(b-6.0)/1156.0));
    float r = length(p);
    float y = uBreath * 0.42 * sin(uTime*0.95) * env + uHeave * 0.22 * sin(uTime*2.4 - r*0.45) * env;
    float hd = exp(-a*a/26.0) * smoothstep(3.8, 8.6, b) * (1.0 - smoothstep(15.0, 34.0, b));
    y += uHead * 3.3 * hd;
    y += uHead * 0.9 * exp(-a*a/7.0) * smoothstep(9.0, 16.0, b) * (1.0 - smoothstep(32.0, 70.0, b));
    y += uHead * 0.8 * (exp(-((a-11.0)*(a-11.0)/34.0 + (b-9.0)*(b-9.0)/240.0)) + exp(-((a+11.0)*(a+11.0)/34.0 + (b-9.0)*(b-9.0)/240.0)));
    y -= uHead * 2.2 * exp(-(a*a/6.2 + (b-${EYE_B.toFixed(2)})*(b-${EYE_B.toFixed(2)})/3.4));
    y += uRoll * (0.16 * a * env + 0.5 * sin(uTime*1.3 - b*0.15) * env);
    vec3 d = vec3(0.0, y, 0.0);
    // the mouth: an oval directly beneath you
    vec2 q = vec2(a / ${MOUTH_L.toFixed(2)}, b / ${MOUTH_W.toFixed(2)}); float rho = length(q);
    d.y -= uMouth * 10.5 * smoothstep(0.98, 0.45, rho) * (0.55 + 0.45 * clamp(1.0 - rho, 0.0, 1.0));
    d.y += uMouth * 0.75 * exp(-pow((rho - 1.0) / 0.2, 2.0));
    d.y -= uSeam * 0.12 * exp(-pow((rho - 1.0) / 0.05, 2.0));
    // the lips close over you: the band between rho 0.8 and 1.6 swings up into two jaws that meet overhead
    if (uClose > 0.0) {
      float sg = clamp((rho - 0.8) / 0.8, 0.0, 1.0);
      float band = step(0.8, rho) * (1.0 - smoothstep(1.55, 1.65, rho));
      float ta = clamp(abs(a) / (${MOUTH_L.toFixed(2)} * 1.6), 0.0, 1.0);
      float halfW = ${MOUTH_W.toFixed(2)} * 1.6 * sqrt(max(1.0 - ta*ta, 0.0));
      float sgn = b / (abs(b) + 0.25);
      float phi = (1.0 - sg) * 1.5708;
      float H = 3.9 * sqrt(max(1.0 - ta*ta, 0.0));
      vec3 closed = vec3(a * (1.0 - 0.12 * (1.0 - sg)), H * sin(phi), sgn * halfW * cos(phi));
      vec3 flat0 = vec3(a, d.y, b);
      float k = uClose * band;
      vec3 pos = mix(flat0, closed + vec3(0.0, d.y * sg, 0.0), k);
      d = vec3(pos.x - a, pos.y, pos.z - b);
    }
    return d;
  }
  vec3 levDispWorld(vec3 w){ return levToWorldDir(levField(toLev(w))); }
`;
export const levUniforms = () => ({ uTime: U.uTime, ...LV });

// ---- the JS twin (keep in step with the GLSL above)
const sm = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };
export function levField(a, b, out) {
  const L = LV, tm = U.uTime.value;
  const env = Math.exp(-(a * a / 576 + (b - 6) * (b - 6) / 1156)), r = Math.hypot(a, b);
  let y = L.uBreath.value * 0.42 * Math.sin(tm * 0.95) * env + L.uHeave.value * 0.22 * Math.sin(tm * 2.4 - r * 0.45) * env;
  const hd = Math.exp(-a * a / 26) * sm(3.8, 8.6, b) * (1 - sm(15, 34, b));
  const uH = L.uHead.value;
  y += uH * 3.3 * hd;
  y += uH * 0.9 * Math.exp(-a * a / 7) * sm(9, 16, b) * (1 - sm(32, 70, b));
  y += uH * 0.8 * (Math.exp(-((a - 11) * (a - 11) / 34 + (b - 9) * (b - 9) / 240)) + Math.exp(-((a + 11) * (a + 11) / 34 + (b - 9) * (b - 9) / 240)));
  y -= uH * 2.2 * Math.exp(-(a * a / 6.2 + (b - EYE_B) * (b - EYE_B) / 3.4));
  y += L.uRoll.value * (0.16 * a * env + 0.5 * Math.sin(tm * 1.3 - b * 0.15) * env);
  let dx = 0, dy = y, dz = 0;
  const qa = a / MOUTH_L, qb = b / MOUTH_W, rho = Math.hypot(qa, qb), uM = L.uMouth.value;
  dy -= uM * 10.5 * sm(0.98, 0.45, rho) * (0.55 + 0.45 * Math.min(Math.max(1 - rho, 0), 1));
  dy += uM * 0.75 * Math.exp(-Math.pow((rho - 1) / 0.2, 2));
  dy -= L.uSeam.value * 0.12 * Math.exp(-Math.pow((rho - 1) / 0.05, 2));
  const uC = L.uClose.value;
  if (uC > 0) {
    const sg = Math.min(Math.max((rho - 0.8) / 0.8, 0), 1);
    const band = (rho >= 0.8 ? 1 : 0) * (1 - sm(1.55, 1.65, rho));
    const ta = Math.min(Math.abs(a) / (MOUTH_L * 1.6), 1);
    const halfW = MOUTH_W * 1.6 * Math.sqrt(Math.max(1 - ta * ta, 0));
    const sgn = b / (Math.abs(b) + 0.25), phi = (1 - sg) * 1.5708, H = 3.9 * Math.sqrt(Math.max(1 - ta * ta, 0));
    const cx = a * (1 - 0.12 * (1 - sg)), cy = H * Math.sin(phi) + dy * sg, cz = sgn * halfW * Math.cos(phi);
    const k = uC * band;
    const px = a + (cx - a) * k, py = dy + (cy - dy) * k, pz = b + (cz - b) * k;
    dx = px - a; dy = py; dz = pz - b;
  }
  return out.set(dx, dy, dz);
}
// creature space ⇄ world
const _d = new THREE.Vector3();
export function levRight(out) { return out.set(-LV.uLevF.value.y, 0, LV.uLevF.value.x); }
export function levToWorld(a, y, b, out) {
  const O = LV.uLevO.value, F = LV.uLevF.value;
  return out.set(O.x - F.y * a + F.x * b, y, O.y + F.x * a + F.y * b);
}
export function levDirToWorld(v, out) { const F = LV.uLevF.value; return out.set(-F.y * v.x + F.x * v.z, v.y, F.x * v.x + F.y * v.z); }
export function worldToLev(w) { const O = LV.uLevO.value, F = LV.uLevF.value, dx = w.x - O.x, dz = w.z - O.y; return [-F.y * dx + F.x * dz, F.x * dx + F.y * dz]; }
// the displaced surface point (world) for creature coords (a, b)
export function levSurface(a, b, out) { levField(a, b, _d); return levToWorld(a + _d.x, _d.y, b + _d.z, out); }
// surface normal (world) by finite differences
const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
export function levNormal(a, b, out, e = 0.15) {
  levSurface(a, b, _p0); levSurface(a + e, b, _p1); levSurface(a, b + e, _p2);
  _p1.sub(_p0); _p2.sub(_p0); return out.crossVectors(_p1, _p2).normalize();
}

// patch a standard material so every vertex rides the creature (rocks, coral, kelp; instanced or not),
// and (optionally) catches the moving caustics on its upward faces
export function rideCreature(sh, { instanced = false, caustics = true, sway = '' } = {}) {
  Object.assign(sh.uniforms, levUniforms(), { uDim: U.uDim });
  const IM = instanced ? 'instanceMatrix * ' : '';
  sh.vertexShader = 'uniform float uTime;\nvarying vec3 vWPc; varying vec3 vWNc;\n' + FIELD_GLSL + '\n' + sh.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + sway)
    .replace('#include <project_vertex>', `
    vec4 wpos = modelMatrix * ${IM}vec4(transformed, 1.0);
    wpos.xyz += levDispWorld(wpos.xyz);
    vWPc = wpos.xyz; vWNc = normalize(mat3(modelMatrix) * ${instanced ? 'mat3(instanceMatrix) * ' : ''}objectNormal);
    vec4 mvPosition = viewMatrix * wpos; gl_Position = projectionMatrix * mvPosition;`);
  if (caustics) sh.fragmentShader = 'uniform float uTime, uDim;\nvarying vec3 vWPc; varying vec3 vWNc;\n' + NOISE_GLSL + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    totalEmissiveRadiance += diffuseColor.rgb * vec3(0.6, 1.0, 1.05) * caustic(vWPc.xz * 0.7, uTime) * 0.55 * smoothstep(0.1, 0.9, vWNc.y) * min(uDim, 1.2);`);
}
