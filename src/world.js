// Deep Light · the world. Clear blue water, light from above, a living reef... on the back of something asleep.
import { THREE, scene, U, S, rand, hash, pointsMat, mergeGeo, NOISE_GLSL, V } from './core.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LV, FIELD_GLSL, EYE_B, MOUTH_L, MOUTH_W, rideCreature } from './field.js';

// ---------------------------------------------------------------------
// the water column: deep blue below, bright green-blue above, Snell's window overhead
// ---------------------------------------------------------------------
{
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime, uDim; varying vec3 vP;
      void main(){ float y = vP.y;
        vec3 c = mix(vec3(0.004,0.035,0.06), vec3(0.03,0.2,0.3), smoothstep(-0.25, 0.3, y));
        c = mix(c, vec3(0.1,0.45,0.58), smoothstep(0.3, 0.85, y));
        // Snell's window: the bright disc of the sky, rippling
        vec2 q = vP.xz / max(y, 0.15) * 2.4;
        float rip = sin(q.x*3.1 + uTime*0.6 + sin(q.y*2.3 + uTime*0.4)) * sin(q.y*2.7 - uTime*0.5 + sin(q.x*1.9 - uTime*0.3));
        float win = smoothstep(0.82, 0.97, y);
        c += vec3(0.35,0.7,0.75) * win * (0.55 + 0.45 * rip);
        // god-ray streaks fanning down from the window
        float ang = atan(vP.z, vP.x);
        float streak = pow(0.5 + 0.5 * sin(ang * 23.0 + sin(ang * 7.0 + uTime * 0.15) * 2.0), 6.0) * smoothstep(0.35, 0.85, y) * (1.0 - win);
        c += vec3(0.08,0.22,0.26) * streak;
        gl_FragColor = vec4(c * (0.035 + 0.965 * min(uDim, 1.5)), 1.); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(190, 48, 24), m); dome.renderOrder = -10; scene.add(dome);
}

// ---------------------------------------------------------------------
// THE SEABED: one dense polar mesh. Sand, until it is skin; skin, until it is a mouth.
// It is centred on you when the creature wakes (invisible: the sand pattern lives in world space).
// ---------------------------------------------------------------------
export const groundU = { uThroat: LV.uThroat };
function polarGrid(R, N, M, pw) {
  const pos = [0, 0, 0], idx = [];
  for (let i = 1; i <= N; i++) { const r = R * Math.pow(i / N, pw); for (let j = 0; j < M; j++) { const a = j / M * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let j = 0; j < M; j++) idx.push(0, 1 + ((j + 1) % M), 1 + j);
  for (let i = 1; i < N; i++) for (let j = 0; j < M; j++) {
    const a = 1 + (i - 1) * M + j, b = 1 + (i - 1) * M + (j + 1) % M, c = 1 + i * M + j, d = 1 + i * M + (j + 1) % M;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g;
}
export function seabedMaterial(customVertex = null, extraUniforms = {}) {
 const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
 // every variant has the same onBeforeCompile source, so give each its own program cache key (or three reuses the ground's program)
  const key = 'seabed:' + (customVertex ? customVertex.head.length + ':' + customVertex.normal.length : 'ground');
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { uTime: U.uTime, uDim: U.uDim, ...LV, ...extraUniforms });
  if (customVertex) sh.vertexShader = 'uniform float uTime;\nvarying vec2 vLev; varying float vDispY; varying vec3 vWP;\n' + FIELD_GLSL + customVertex.head + '\n' + sh.vertexShader
    .replace('#include <beginnormal_vertex>', customVertex.normal).replace('#include <begin_vertex>', customVertex.begin)
    .replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  else sh.vertexShader = 'uniform float uTime;\nvarying vec2 vLev; varying float vDispY; varying vec3 vWP;\n' + FIELD_GLSL + sh.vertexShader
    .replace('#include <beginnormal_vertex>', `
      vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz;
      vec2 lp = toLev(wp0);
      vec3 dC = levField(lp), dA = levField(lp + vec2(0.12, 0.0)), dB = levField(lp + vec2(0.0, 0.12));
      vec3 pC = vec3(lp.x, 0.0, lp.y) + dC, pA = vec3(lp.x + 0.12, 0.0, lp.y) + dA, pB = vec3(lp.x, 0.0, lp.y + 0.12) + dB;
      vec3 objectNormal = levToWorldDir(normalize(cross(pB - pC, pA - pC)));
      vec3 levD = levToWorldDir(dC); vLev = lp; vDispY = dC.y;`)
    .replace('#include <begin_vertex>', 'vec3 transformed = position + levD;')
    .replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = `uniform float uTime, uDim, uSkin, uReveal, uMouth, uClose, uSeam, uThroat, uHead, uPores, uFalling;
    varying vec2 vLev; varying float vDispY; varying vec3 vWP;\n` + NOISE_GLSL + `
    vec3 bumpN(vec3 sp, vec3 sn, float h){ vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
      float det = dot(sx, r1); vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * sn - grad); }
    // overlapping plates of the creature's hide (offset rows of rounded scales)
    float plates(vec2 p, out float edge, out vec2 id){ float row = floor(p.y); p.x += mod(row, 2.0) * 0.5; id = vec2(floor(p.x), row);
      vec2 f = vec2(fract(p.x) - 0.5, p.y - row); float d = length(vec2(f.x * 1.15, f.y - 0.05)); edge = smoothstep(0.66, 0.5, d); return d; }
    float gSkin, gFlesh, gH;
  ` + sh.fragmentShader
    .replace('#include <map_fragment>', `
      vec2 wq = vWP.xz;
      float nb = fbm(wq * 0.22);
      float rip = sin(dot(wq, vec2(0.83, 0.36)) * 3.4 + nb * 6.0);
      float grain = vnoise(wq * 21.0);
      vec3 sand = mix(vec3(0.3,0.36,0.34), vec3(0.52,0.55,0.48), clamp(0.5 + rip * 0.18 + (grain - 0.5) * 0.35 + (nb - 0.5) * 0.6, 0.0, 1.0));
      sand *= 0.85 + 0.3 * fbm(wq * 0.05 + 3.0);
      // the creature underneath
      vec2 lp = vLev;
      float rr = length((lp - vec2(0.0, ${EYE_B.toFixed(2)})) * vec2(1.0, 0.8));
      float eg; vec2 id; float pd = plates(lp * vec2(1.9, 2.3) + vec2(0.0, 0.3), eg, id);
      float tone = h21(id);
      vec3 hide = mix(vec3(0.06,0.08,0.07), vec3(0.17,0.2,0.17), eg * (0.5 + 0.5 * tone)) * (0.7 + 0.6 * fbm(lp * 1.7));
      hide = mix(hide, vec3(0.28,0.22,0.16), smoothstep(0.55, 0.85, fbm(lp * 0.3)) * 0.5);           // mottling
      float lingering = smoothstep(0.45, 0.75, fbm(wq * 0.55 + 7.0)) * (1.0 - eg * 0.6);              // sand stays in the creases
      gSkin = uSkin * smoothstep(uReveal, uReveal - 5.0, rr + (fbm(lp * 0.3) - 0.5) * 7.0) * (1.0 - 0.75 * lingering);
      vec2 q = vec2(lp.x / ${MOUTH_L.toFixed(2)}, lp.y / ${MOUTH_W.toFixed(2)}); float rho = length(q);
      gFlesh = max(uMouth * smoothstep(0.97, 0.86, rho), gl_FrontFacing ? 0.0 : 1.0 - uFalling);   // while you fall, its underside is just rock
      float rug = sin(atan(q.y, q.x) * 26.0 + fbm(lp * 0.8) * 4.0) * 0.5 + 0.5;                       // throat folds
      vec3 flesh = mix(vec3(0.32,0.05,0.07), vec3(0.75,0.25,0.26), rug * 0.6 + 0.2 * vnoise(lp * 3.0));
      vec3 col = mix(sand, hide, gSkin);
      col = mix(col, vec3(0.1,0.08,0.06), uSeam * exp(-pow((rho - 1.0) / 0.035, 2.0)));             // the crack before it opens
      col = mix(col, flesh, gFlesh);
      diffuseColor.rgb *= col;
      gH = (rip * 0.012 + grain * 0.006) * (1.0 - gSkin) + (eg * 0.03 + (1.0 - pd) * 0.015 + fbm(lp * 3.0) * 0.03) * gSkin + rug * 0.05 * gFlesh;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(0.97, 0.42, gSkin), 0.38, gFlesh);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gH);')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float ca = caustic(wq * 0.62, uTime);
      totalEmissiveRadiance += vec3(0.42,0.85,0.9) * ca * 0.42 * min(uDim, 1.3) * (1.0 - gSkin * 0.55) * (1.0 - gFlesh) * (1.0 - smoothstep(25.0, 70.0, length(vWP.xz - cameraPosition.xz)));
      // bioluminescent pores between the plates, waking with it
      float pore = smoothstep(0.13, 0.05, pd) * step(0.9, h21(id + 3.7));                       // a glowing dot at the heart of one plate in ten
      // in the blackout they turn blood-red and brighten, plate by plate, tracing the whole body out of the dark
      float poreBeat = 0.35 + 0.65 * sin(uTime * 1.6 + id.x * 1.3 + id.y);
      totalEmissiveRadiance += mix(vec3(0.15,0.95,0.85) * 0.9, vec3(1.0,0.12,0.05) * 2.4, uPores) * pore * gSkin * poreBeat;
      totalEmissiveRadiance += vec3(0.5,0.03,0.02) * uPores * gSkin * eg * smoothstep(0.62, 0.5, pd) * 0.06 * (0.6 + 0.4 * poreBeat); // a faint glow under the plates
      // the throat glows from deep inside
      totalEmissiveRadiance += vec3(0.9,0.22,0.12) * gFlesh * uThroat * (0.25 + smoothstep(-1.0, -9.0, vDispY) * 1.2) * (0.7 + 0.3 * rug);`);
 };
 return mat;
}
export const groundMat = seabedMaterial();
export const ground = new THREE.Mesh(polarGrid(150, 200, 256, 1.75), groundMat);
ground.frustumCulled = false; scene.add(ground);
export function recenterCreature(head, fwdFlat) {
  LV.uLevO.value.set(head.x, head.z); LV.uLevF.value.set(fwdFlat.x, fwdFlat.z).normalize();
  ground.position.set(head.x, 0, head.z);
}

// ---------------------------------------------------------------------
// rocks: sculpted, mossy, encrusted. They ride the creature's back.
// ---------------------------------------------------------------------
const AREA = 2.6;           // you stay within this radius of the start (walk or thumbstick): the mouth must fit under you
const clearOf = (x, z, r) => Math.hypot(x, z) > r;
function rockGeo(seed) {
  let g0 = new THREE.IcosahedronGeometry(1, 5); g0.deleteAttribute('normal'); g0.deleteAttribute('uv');
  const g = mergeVertices(g0), p = g.attributes.position, c = new Float32Array(p.count * 3);
  const ph = [hash(seed, 1) * 9, hash(seed, 2) * 9, hash(seed, 3) * 9];
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    let n = 1 + 0.22 * Math.sin(x * 2.1 + ph[0]) * Math.sin(y * 2.7 + ph[1]) + 0.14 * Math.sin(z * 3.4 + ph[2]) + 0.06 * Math.sin((x + y + z) * 8.3);
    n += 0.03 * Math.sin(x * 17 + y * 13) * Math.sin(z * 15);
    const yy = y * n * (y < -0.1 ? 0.45 : 0.85);
    p.setXYZ(k, x * n * 1.2, yy, z * n);
    const moss = Math.max(0, y) ** 1.5, enc = Math.max(0, Math.sin(x * 6 + z * 5 + ph[0] * 3)) ** 8;
    const v = 0.16 + 0.07 * hash(k, seed) + 0.04 * Math.sin(y * 9 + x * 4); c.set([v - moss * 0.06 + enc * 0.4, v + moss * 0.1 + enc * 0.08, v * 0.95 + moss * 0.0 + enc * 0.2], k * 3);
  }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
rockMat.onBeforeCompile = sh => rideCreature(sh, { instanced: true });
export const rocks = [];
{
  const dummy = new THREE.Object3D();
  for (let v = 0; v < 6; v++) {
    const n = 11, im = new THREE.InstancedMesh(rockGeo(v + 1), rockMat, n); im.frustumCulled = false; scene.add(im); rocks.push(im);
    for (let i = 0; i < n; i++) {
      let x, z; do { const a = rand(0, 6.28), d = 8 + Math.pow(Math.random(), 0.8) * 38; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!clearOf(x, z, 8));
      const s = rand(0.35, 2.4) * (Math.random() < 0.15 ? 1.8 : 1);
      dummy.position.set(x, s * 0.2, z); dummy.rotation.set(rand(-0.15, 0.15), rand(0, 6.28), rand(-0.15, 0.15)); dummy.scale.set(s * rand(0.9, 1.5), s * rand(0.7, 1.1), s * rand(0.9, 1.4));
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    }
  }
}

// ---------------------------------------------------------------------
// tapered tubes along curves (coral branches, anemone tentacles, kelp stipes)
// ---------------------------------------------------------------------
export function taperTube(pts, r0, r1, radial = 6, tipRound = true) {
  const curve = new THREE.CatmullRomCurve3(pts), segs = Math.max(4, pts.length * 3), frames = curve.computeFrenetFrames(segs, false);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, P = curve.getPointAt(s), r = (r0 + (r1 - r0) * s) * (tipRound && s > 0.92 ? Math.sqrt(Math.max(0.02, 1 - (s - 0.92) / 0.08)) : 1);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) { const a = j / radial * Math.PI * 2; pos.push(P.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, P.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, P.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r); uv.push(j / radial, s); }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// grow a curved branch: a random walk that bends toward the light
function branch(start, dir, len, n, curl = 0.35) {
  const pts = [start.clone()], d = dir.clone().normalize(), p = start.clone();
  for (let i = 0; i < n; i++) { d.add(V(rand(-curl, curl), rand(-curl, curl) * 0.5 + 0.18, rand(-curl, curl))).normalize(); p.addScaledVector(d, len / n); pts.push(p.clone()); }
  return pts;
}
// along-the-branch attribute (0 base … 1 tip), used for colour, glow and sway
function withTip(g, base, tipLen) {
  const p = g.attributes.position, uv = g.attributes.uv, a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = Math.min(1, base + uv.getY(i) * tipLen);
  g.setAttribute('aTip', new THREE.BufferAttribute(a, 1)); g.deleteAttribute('uv'); return g;
}

// ---------------------------------------------------------------------
// THE REEF: branching coral, sea fans, brain coral, anemones, tube sponges (glowing at the tips, like the jellies)
// ---------------------------------------------------------------------
const coralMat = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.75, color: 0xffffff });
coralMat.onBeforeCompile = sh => {
  sh.vertexShader = 'attribute float aTip; varying float vTip;\n' + sh.vertexShader;
  rideCreature(sh, { instanced: true, sway: `vTip = aTip; float swp = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
      transformed.x += sin(uTime * 1.1 + swp + position.y * 2.0) * 0.06 * aTip * aTip; transformed.z += cos(uTime * 0.9 + swp) * 0.04 * aTip * aTip;` });
  sh.fragmentShader = 'varying float vTip;\n' + sh.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.32, 1.15, smoothstep(0.0, 0.9, vTip));')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * pow(vTip, 5.0) * 0.9 * (0.6 + 0.4 * min(uDim, 1.0));');
};
const corals = [];
const coralGeos = (() => {
  const G = {};
  { // branching (staghorn-like, curved)
    const parts = [];
    const grow = (st, dir, len, r, depth) => {
      const pts = branch(st, dir, len, 6, 0.3); parts.push(withTip(taperTube(pts, r, r * 0.45, 6), depth * 0.3, 0.35));
      if (depth < 2) for (let k = 0; k < 3 - depth; k++) { const at = pts[3 + k % 3]; grow(at, V(rand(-1, 1), rand(0.5, 1.2), rand(-1, 1)), len * 0.65, r * 0.6, depth + 1); }
    };
    for (let k = 0; k < 4; k++) grow(V(rand(-0.1, 0.1), 0, rand(-0.1, 0.1)), V(rand(-0.6, 0.6), 1, rand(-0.6, 0.6)), 0.7, 0.05, 0);
    G.branch = mergeGeo(parts);
  }
  { // sea fan: a flat lacework of thin curved branches
    const parts = [];
    for (let k = 0; k < 12; k++) { const a = -1.1 + k / 11 * 2.2; const pts = branch(V(0, 0, 0), V(Math.sin(a), Math.cos(a), 0), 1.0, 7, 0.12).map(p => (p.z *= 0.15, p)); parts.push(withTip(taperTube(pts, 0.018, 0.006, 4), 0.2, 0.8)); }
    for (let k = 0; k < 16; k++) { const a = rand(-1, 1), h = rand(0.3, 0.9); const pts = branch(V(Math.sin(a) * h * 0.5, h, 0), V(rand(-1, 1), rand(-0.2, 0.6), 0), 0.35, 4, 0.2).map(p => (p.z *= 0.1, p)); parts.push(withTip(taperTube(pts, 0.008, 0.004, 3), 0.6, 0.4)); }
    G.fan = mergeGeo(parts);
  }
  { // brain coral: a mound with meandering ridges
    const g = new THREE.SphereGeometry(0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const m = Math.sin(x * 22 + Math.sin(z * 17) * 2.2 + Math.sin(y * 13)) * 0.5 + 0.5, k = 1 + m * 0.045 + 0.08 * Math.sin(x * 3 + z * 2);
      p.setXYZ(i, x * k, y * k * 0.75 - 0.03, z * k); }
    g.computeVertexNormals(); const a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = 0.45 + Math.max(0, p.getY(i)) * 0.6; g.setAttribute('aTip', new THREE.BufferAttribute(a, 1)); g.deleteAttribute('uv');
    G.brain = g;
  }
  { // anemone: a soft column crowned with curling, tapering tentacles
    const parts = [withTip(taperTube([V(0, 0, 0), V(0.02, 0.12, 0), V(0, 0.22, 0.01)], 0.1, 0.085, 14, false), 0.0, 0.25)];
    for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, ring = k % 2 ? 0.075 : 0.05;
      const pts = branch(V(Math.cos(a) * ring, 0.22, Math.sin(a) * ring), V(Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9), rand(0.25, 0.4), 6, 0.25);
      parts.push(withTip(taperTube(pts, 0.014, 0.003, 5), 0.3, 0.7)); }
    G.anem = mergeGeo(parts);
  }
  { // tube sponges: hollow, flared, in a cluster
    const parts = [];
    for (let k = 0; k < 4; k++) { const h = rand(0.5, 1.1), pr = []; for (let i = 0; i <= 10; i++) { const s = i / 10; pr.push(new THREE.Vector2(0.07 + 0.03 * s * s + 0.01 * Math.sin(s * 9), s * h)); }
      pr.push(new THREE.Vector2(0.06 + 0.03, h)); pr.push(new THREE.Vector2(0.06, h * 0.7));
      const g = new THREE.LatheGeometry(pr, 16); g.rotateX(rand(-0.25, 0.25)); g.rotateZ(rand(-0.25, 0.25)); g.translate(rand(-0.12, 0.12), 0, rand(-0.12, 0.12));
      const a = new Float32Array(g.attributes.position.count); for (let i = 0; i < a.length; i++) a[i] = 0.25 + 0.75 * g.attributes.position.getY(i) / h; g.setAttribute('aTip', new THREE.BufferAttribute(a, 1)); g.deleteAttribute('uv'); g.computeVertexNormals();
      parts.push(g.toNonIndexed()); }
    G.sponge = mergeGeo(parts);
  }
  return G;
})();
{
  const PAL = { branch: [0xff7aa8, 0xffa25a, 0xc58bff, 0x7af0ff], fan: [0xff5f8f, 0xb46cff, 0xffb347], brain: [0x9be07a, 0xe0c07a, 0x7ad0c0], anem: [0x7affd8, 0xff8fd8, 0x9a7cff, 0x58f3ff], sponge: [0xff9a5a, 0xc7a0ff, 0x5ad8ff] };
  const NUM = { branch: 46, fan: 22, brain: 24, anem: 40, sponge: 22 };
  // clusters of reef: rich patches with open sand between (layered depth: near, mid, far)
  const clusters = []; for (let i = 0; i < 16; i++) { let x, z; do { const a = rand(0, 6.28), d = 9.5 + Math.pow(Math.random(), 0.9) * 30; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!clearOf(x, z, 9.5)); clusters.push([x, z, rand(1.6, 3.8)]); }
  const dummy = new THREE.Object3D(), c = new THREE.Color();
  for (const k of Object.keys(NUM)) {
    const im = new THREE.InstancedMesh(coralGeos[k], coralMat, NUM[k]); im.frustumCulled = false; scene.add(im); corals.push(im);
    for (let i = 0; i < NUM[k]; i++) {
      const [cx, cz, cr] = clusters[(Math.random() * clusters.length) | 0], a = rand(0, 6.28), d = Math.pow(Math.random(), 0.6) * cr;
      const s = (k === 'brain' ? rand(0.8, 2.2) : k === 'fan' ? rand(0.9, 1.9) : rand(0.8, 1.8)) * (1 + Math.max(0, Math.hypot(cx, cz) - 18) * 0.02);
      dummy.position.set(cx + Math.cos(a) * d, -0.03, cz + Math.sin(a) * d); dummy.rotation.set(rand(-0.12, 0.12), rand(0, 6.28), rand(-0.12, 0.12)); dummy.scale.setScalar(s);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, c.setHex(PAL[k][(Math.random() * PAL[k].length) | 0]).multiplyScalar(rand(0.75, 1.15)));
    }
  }
}
export { corals };

// ---------------------------------------------------------------------
// kelp: tall tapering blades that twist and sway
// ---------------------------------------------------------------------
export const kelpMat = new THREE.MeshStandardMaterial({ color: 0x5a7a2a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x0c1a06, transparent: true, opacity: 0.92 });
kelpMat.onBeforeCompile = sh => rideCreature(sh, { instanced: true, caustics: false, sway: `
    float s = position.y / 8.0; float ph = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.7;
    transformed.x += sin(uTime*0.55 + ph + s*2.4) * s*s*1.3; transformed.z += cos(uTime*0.45 + ph + s*1.9) * s*s*0.9;` });
{
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(0.16, 8, 1, 40); g.translate(0, 4, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 8, x = p.getX(i); const w = 0.35 + Math.sin(y * Math.PI) * 1.4 * (1 - y * 0.4);
      const tw = y * 3 + k * 2; p.setXYZ(i, x * w * Math.cos(tw) + Math.sin(y * 7 + k) * 0.12 * y + k * 0.08 - 0.08, p.getY(i), x * w * Math.sin(tw) + Math.cos(y * 5 + k) * 0.1 * y); }
    g.scale(1, 0.75 + k * 0.15, 1); g.computeVertexNormals(); parts.push(g.toNonIndexed());
  }
  const g = mergeGeo(parts), n = 54, im = new THREE.InstancedMesh(g, kelpMat, n), dummy = new THREE.Object3D(); im.frustumCulled = false; scene.add(im);
  for (let i = 0; i < n; i++) { let x, z; do { const a = rand(0, 6.28), d = 10 + Math.random() * 30; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!clearOf(x, z, 10));
    dummy.position.set(x, 0, z); dummy.rotation.y = rand(0, 6.28); dummy.scale.set(1, rand(0.55, 1.2), 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }
  var kelp = im;
}
export { kelp, AREA };

// ---------------------------------------------------------------------
// volumetric-style light shafts: soft cones with drifting dust and broken edges
// ---------------------------------------------------------------------
export const rayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uO: { value: 0.16 }, uTime: U.uTime },
  vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
    void main(){ vY = uv.y; vUv = uv; vec4 wp = modelMatrix * vec4(position,1.); vec4 mv = viewMatrix * wp; vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uO, uTime; varying float vY; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
    float h(float x){ return fract(sin(x*91.7)*437.5); }
    float n1(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i+1.), f*f*(3.-2.*f)); }
    void main(){
      float edge = pow(abs(dot(vN, vV)), 1.6);
      float streaks = 0.55 + 0.45 * n1(vUv.x * 40.0 + uTime * 0.2) * n1(vUv.x * 13.0 - uTime * 0.13 + vUv.y * 2.0);
      float a = uO * edge * streaks * smoothstep(0.0, 0.55, vY) * (0.6 + 0.4 * smoothstep(1.0, 0.75, vY));
      a *= smoothstep(1.5, 6.0, vD) * (1.0 - smoothstep(60.0, 110.0, vD));     // never a wall in your face; fades into the blue
      gl_FragColor = vec4(vec3(0.6,0.92,1.0), a); }`,
});
export const rays = [];
for (let i = 0; i < 11; i++) {
  const g = new THREE.CylinderGeometry(rand(0.6, 1.4), rand(2.6, 5.2), 52, 28, 1, true);
  const ray = new THREE.Mesh(g, rayMat), a = rand(0, 6.28), r = rand(4, 30); ray.position.set(Math.cos(a) * r, 24, Math.sin(a) * r);
  ray.userData = { rx: 0.18 + rand(-0.05, 0.05), rz: -0.1 + rand(-0.05, 0.05), ph: rand(0, 9) }; ray.rotation.set(ray.userData.rx, 0, ray.userData.rz); scene.add(ray); rays.push(ray);
}

// ---------------------------------------------------------------------
// marine snow (follows you), plankton glints on the sand, silt that lifts off the creature
// ---------------------------------------------------------------------
export const snow = (() => {
  const N = 3000, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([rand(-22, 22), rand(0, 18), rand(-22, 22)], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(g, pointsMat(`uniform float uTime, uPx, uDim, uRise; attribute float aSeed; varying vec3 vC; varying float vA;
    void main(){ vec3 p = position; p.y = mod(p.y - uTime*(0.06+aSeed*0.12) + uRise*(0.6+aSeed), 18.);
      p.x += sin(uTime*0.3 + aSeed*20.)*0.4; p.z += cos(uTime*0.25 + aSeed*17.)*0.4;
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (0.02 + aSeed*0.028) * uPx / -mv.z;
      gl_Position = projectionMatrix*mv; vA = (0.18 + 0.4*min(uDim,1.)) * smoothstep(0.25, 1.2, -mv.z); vC = vec3(0.78,0.95,1.); }`, { uRise: { value: 0 } }));
  p.frustumCulled = false; scene.add(p); return p;
})();
{
  const N = 900, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = 2 + Math.pow(Math.random(), 0.7) * 34, a = rand(0, 6.28); pos.set([Math.cos(a) * r, rand(0.05, 2.5), Math.sin(a) * r], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(g, pointsMat(`uniform float uTime, uPx, uDim; attribute float aSeed; varying vec3 vC; varying float vA;
    void main(){ vec3 p = position; p.y += sin(uTime*0.4 + aSeed*30.)*0.15; vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (0.04 + aSeed*0.05) * uPx / -mv.z;
      gl_Position = projectionMatrix*mv; vA = (0.2 + 0.8*min(uDim,1.)) * (0.3 + 0.7*pow(0.5+0.5*sin(uTime*(0.6+aSeed)+aSeed*40.), 3.));
      vC = mix(vec3(0.3,0.95,1.), vec3(0.6,1.,0.75), aSeed); }`));
  p.frustumCulled = false; scene.add(p);
}
