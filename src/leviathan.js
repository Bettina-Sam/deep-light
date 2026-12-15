// Deep Light · the Leviathan. The seabed you have been standing on all along.
//   breathes → sand pours off a mound → an eyelid opens → one eye finds you → its spines rise out of the "rocks" →
//   the whole back rolls → the ground under you splits into a mouth → the lips close over you → a second mouth, inside.
// Eye, lids, hide, spines, lips and throat are all one surface: the creature field (field.js).
import { THREE, scene, S, T, U, rand, smooth, clamp, once, buzz, spawnBurst, glowSprite, levLight, throatLight, pointsMat, NOISE_GLSL, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';
import { LV, FIELD_GLSL, EYE_B, MOUTH_L, MOUTH_W, levField, levSurface, levNormal, levToWorld, levDirToWorld, levRight, worldToLev } from './field.js';
import { ground, rocks, seabedMaterial, recenterCreature, snow } from './world.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fangGeo, teethRow, bodyGeo, DynTube, skinMat, countershade, mergeAll } from './anatomy.js';

const RE = 2.6, BULGE = 1.75;                 // eyeball radius and how far it stands proud of the head
const EYE = { E: V(), U: V(), Vv: V(), N: V(), C: V() };
const eyeU = { uE: { value: EYE.E }, uEU: { value: EYE.U }, uEV: { value: EYE.Vv }, uEN: { value: EYE.N }, uOpen: { value: 0 }, uBlink: { value: 0 } };

// =====================================================================
// THE EYELIDS: a ring of the same hide, from the fissure (s = 0) out to where it melts into the ground (s = 1)
// =====================================================================
const lidGeo = (() => {
  const NT = 160, NS = 44, pos = [], th = [], ss = [], idx = [];
  for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) { pos.push(0, 0, 0); th.push(j / NT * Math.PI * 2); ss.push(Math.pow(i / NS, 1.4)); }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTh', new THREE.Float32BufferAttribute(th, 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1)); g.setIndex(idx); return g;
})();
const LID_GLSL = `
  attribute float aTh, aS;
  uniform vec3 uE, uEU, uEV, uEN; uniform float uOpen, uBlink;
  vec3 levSurfW(vec2 lp){ vec3 d = levField(lp); vec2 r = levRight(); vec2 q = lp + vec2(d.x, d.z); return vec3(uLevO.x + r.x * q.x + uLevF.x * q.y, d.y, uLevO.y + r.y * q.x + uLevF.y * q.y); }
  vec3 lidPos(float th, float s, out vec2 lpOut){
    float open = uOpen * (1.0 - uBlink);
    float sn = sin(th);
    vec2 F = vec2(2.4 * cos(th), (0.02 + 1.75 * open * (sn > 0.0 ? 1.0 : 0.6)) * sn * (1.0 - 0.18 * cos(th)));
    vec2 O = vec2(5.6 * cos(th), 4.5 * sn);
    vec2 P2 = mix(F, O, s);
    vec3 Pp = uE + uEU * P2.x + uEV * P2.y;
    float rho = length(P2);
    float hug = sqrt(max(${((RE + 0.09) ** 2).toFixed(4)} - rho * rho, 0.0)) - ${(RE - BULGE).toFixed(3)};
    float marg = 0.16 * exp(-s * 22.0);
    float fold = open * 0.06 * sin(s * 30.0) * exp(-s * 5.0);
    vec3 nearP = Pp + uEN * (max(hug, 0.0) + 0.06 + fold - marg);
    lpOut = toLev(Pp);
    vec3 farP = levSurfW(lpOut);
    float w = smoothstep(0.3, 1.0, s);
    return mix(nearP, farP + uEN * 0.02 * (1.0 - w), w);
  }`;
const lidMat = seabedMaterial({
  head: LID_GLSL,
  normal: `vec2 lp0, lp1, lp2;
    vec3 L0 = lidPos(aTh, aS, lp0), L1 = lidPos(aTh + 0.01, aS, lp1), L2 = lidPos(aTh, aS + 0.01, lp2);
    vec3 objectNormal = normalize(cross(L1 - L0, L2 - L0));
    if (dot(objectNormal, uEN) < 0.0) objectNormal = -objectNormal;
    vLev = lp0; vDispY = 0.0;`,
  begin: 'vec3 transformed = L0;',
}, eyeU);
export const lids = new THREE.Mesh(lidGeo, lidMat); lids.frustumCulled = false; lids.visible = false; scene.add(lids);

// =====================================================================
// THE EYE: one, enormous, wet. Gold iris with fibres and crypts, a vertical slit that hunts you, veined sclera.
// =====================================================================
export const eye = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const u = { uTime: U.uTime, uPupil: { value: 0.5 }, uGlow: { value: 0.6 }, uDim: U.uDim, uLook: { value: new THREE.Vector3(0, 1, 0) } };
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true,
    vertexShader: `varying vec3 vP; varying vec3 vVO; varying vec3 vWN; varying vec3 vWP;
      #include <fog_pars_vertex>
      void main(){ vP = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        vVO = normalize((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position);
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime, uPupil, uGlow, uDim; uniform vec3 uLook; varying vec3 vP; varying vec3 vVO; varying vec3 vWN; varying vec3 vWP;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}
      void main(){
        vec3 p = normalize(vP), vo = normalize(vVO);
        float IR = 0.68;                                                  // sine of the iris' angular radius
        // the iris sits behind the cornea: look it up with parallax, so it has depth as you move your head
        vec2 q = p.xy - vo.xy * 0.16 * smoothstep(0.45, 1.0, p.z);
        float r = length(q) / IR, ang = atan(q.y, q.x);
        float front = smoothstep(0.0, 0.15, p.z);
        // --- iris
        float fib = fbm(vec2(ang * 7.0, r * 2.5)) * 0.6 + fbm(vec2(ang * 22.0, r * 6.0 + 3.0)) * 0.4;
        float crypt = smoothstep(0.62, 0.78, fbm(vec2(ang * 3.5 + 1.7, r * 5.0)));
        vec3 iris = mix(vec3(1.0, 0.32, 0.06), vec3(0.85, 0.04, 0.02), smoothstep(0.08, 0.7, r));
        iris = mix(iris, vec3(0.22, 0.03, 0.02), smoothstep(0.6, 0.95, r) * 0.85);
        iris *= 0.55 + 0.75 * fib; iris *= 1.0 - crypt * 0.55;
        iris += vec3(1.0, 0.45, 0.15) * smoothstep(0.06, 0.0, abs(r - 0.42)) * 0.6;     // collarette: a hot ring round the slit
        iris *= 1.0 - smoothstep(0.86, 1.0, r) * 0.85;                                     // dark limbal ring
        // --- pupil: a vertical slit that widens in the dark and narrows when it locks on
        float pw = IR * uPupil * sqrt(max(1.0 - pow(q.y / (IR * 0.97), 2.0), 0.0));
        float pupil = smoothstep(pw + 0.012, pw - 0.004, abs(q.x)) * step(r, 1.0);
        vec3 col = mix(iris, vec3(0.02, 0.0, 0.0) + vec3(0.25, 0.05, 0.02) * (1.0 - abs(q.x) / max(pw, 0.001)) * 0.4, pupil);
        // --- sclera: yellowed, wet, threaded with red veins that thicken toward the lids
        float vein = smoothstep(0.035, 0.0, abs(fbm(p.xy * 3.0 + p.z * 2.0) - 0.5)) * (0.4 + 0.6 * smoothstep(1.0, 1.6, r));
        vein += smoothstep(0.02, 0.0, abs(fbm(p.yz * 6.0 + 5.0) - 0.5)) * 0.5 * smoothstep(1.1, 1.6, r);
        vec3 scl = mix(vec3(0.74, 0.66, 0.42), vec3(0.42, 0.26, 0.16), smoothstep(1.0, 1.7, r)) * (0.85 + 0.15 * vnoise(p.xy * 20.0));
        scl = mix(scl, vec3(0.62, 0.03, 0.03), clamp(vein * 1.6, 0.0, 1.0) * 0.9);
        scl = mix(scl, vec3(0.45, 0.08, 0.05), smoothstep(1.2, 1.8, r) * 0.6);                    // raw and bloodshot toward the lids
        float isIris = smoothstep(1.03, 0.98, r) * front;
        col = mix(scl, col, isIris);
        // --- light: soft diffuse from above, a hard wet highlight, the bright window of the surface reflected
        vec3 N = normalize(vWN), Vw = normalize(cameraPosition - vWP), L = normalize(vec3(0.3, 1.0, 0.25));
        float dif = 0.3 + 0.7 * max(dot(N, L), 0.0);
        vec3 R = reflect(-Vw, N);
        float spec = pow(max(dot(R, L), 0.0), 220.0) * 2.2 + pow(max(dot(R, normalize(vec3(-0.4, 0.8, 0.6))), 0.0), 600.0) * 1.5;
        float win = smoothstep(0.75, 0.95, R.y) * 0.25;
        float fres = pow(1.0 - max(dot(N, Vw), 0.0), 3.0);
        vec3 lit = col * dif * (0.25 + 0.75 * clamp(uDim * 2.0, 0.0, 1.0));
        lit += col * isIris * (1.0 - pupil) * uGlow * 0.85;                          // it glows: you can see it in the dark
        lit += vec3(0.6, 0.02, 0.01) * vein * (1.0 - isIris) * uGlow * 0.25;         // and the veins burn faintly
        lit += vec3(0.9, 0.97, 1.0) * (spec + win + fres * 0.25) * (0.5 + 0.5 * clamp(uDim * 2.0, 0.0, 1.0));
        gl_FragColor = vec4(lit, 1.0);
        #include <fog_fragment>
      }`,
  });
  Object.assign(m.uniforms, u);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(RE, 96, 64), m); grp.add(ball);
  // a red bloom hanging in the water in front of it (it is the only light left when everything goes black)
  const halo = glowSprite(0xff1a08, 11, 0); halo.material.depthWrite = false; scene.add(halo);
  return { grp, ball, halo, u, look: V(0, 0, 1), target: V(), sacc: V(), nextSacc: 0 };
})();

// =====================================================================
// SAND: grains pour off the head and stream out of the opening lids (they ride the same field)
// =====================================================================
const sandFall = (() => {
  const N = 2600, ab = new Float32Array(N * 2), seed = new Float32Array(N), pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const lidGrain = i < 900;
    if (lidGrain) { const th = rand(0, 6.28); ab.set([Math.cos(th) * rand(2.0, 3.1), EYE_B + Math.sin(th) * rand(0.3, 1.9)], i * 2); }
    else { const a = rand(0, 6.28), r = Math.pow(Math.random(), 0.6) * 9; ab.set([Math.cos(a) * r * 1.2, EYE_B + 2 + Math.sin(a) * r], i * 2); }
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aAB', new THREE.BufferAttribute(ab, 2)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = pointsMat(`uniform float uTime, uPx, uDim, uFall, uLidFall; attribute vec2 aAB; attribute float aSeed; varying vec3 vC; varying float vA;
    ${FIELD_GLSL}
    void main(){
      vec2 lp = aAB; vec3 d0 = levField(lp), d1 = levField(lp + vec2(0.2, 0.0)), d2 = levField(lp + vec2(0.0, 0.2));
      vec2 down = -vec2(d1.y - d0.y, d2.y - d0.y); float slope = length(down); down = slope > 1e-4 ? down / slope : vec2(0.0);
      float age = fract(uTime * (0.32 + aSeed * 0.25) + aSeed * 7.0);
      bool lidG = aSeed < 0.0 ? false : (gl_VertexID < 900);
      float on = lidG ? uLidFall : uFall * smoothstep(0.08, 0.3, slope);
      vec2 q = lp + vec2(d0.x, d0.z) + down * age * (0.6 + slope * 2.0);
      vec2 r = levRight();
      vec3 w = vec3(uLevO.x + r.x * q.x + uLevF.x * q.y, d0.y + 0.03 - age * age * (1.4 + slope * 2.5), uLevO.y + r.y * q.x + uLevF.y * q.y);
      vec4 mv = viewMatrix * vec4(w, 1.0); gl_PointSize = (0.035 + aSeed * 0.05) * uPx / -mv.z; gl_Position = projectionMatrix * mv;
      vA = on * (1.0 - age) * smoothstep(0.0, 0.1, age) * (0.35 + 0.5 * min(uDim + 0.3, 1.0)); vC = mix(vec3(0.62,0.66,0.56), vec3(0.85,0.85,0.72), aSeed); }`,
    { uFall: { value: 0 }, uLidFall: { value: 0 }, ...LV });
  m.blending = THREE.NormalBlending;
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; scene.add(p); return { p, m };
})();

// =====================================================================
// DEBRIS: stones and shells that lie on its head and slide off when it moves
// =====================================================================
const debris = (() => {
  // smooth, water-worn cobbles (welded vertices, low-frequency lumps), sand-dusted on top
  const g = mergeVertices(new THREE.IcosahedronGeometry(0.13, 3)), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.18 * Math.sin(x * 23 + z * 7) * Math.cos(y * 17 - x * 9) + 0.08 * Math.sin(z * 41);
    p.setXYZ(i, x * 1.15 * k, y * 0.62 * k, z * k); const top = THREE.MathUtils.clamp(y / 0.13, 0, 1), v = 0.36 + 0.06 * Math.sin(x * 60 + z * 40);
    c.set([v + top * 0.16, v * 1.04 + top * 0.17, v * 0.96 + top * 0.12], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 46); im.frustumCulled = false; im.visible = false; scene.add(im);
  const items = []; for (let i = 0; i < 46; i++) { const a = rand(0, 6.28), r = rand(0.5, 5); items.push({ a: Math.cos(a) * r * 1.2, b: EYE_B + 0.5 + Math.sin(a) * r, s: rand(0.6, 2.2), va: 0, vb: 0, rot: rand(0, 6), spin: 0 }); }
  return { im, items, d: new THREE.Object3D() };
})();
function resetDebris() { debris.items.forEach(it => { it.va = it.vb = 0; it.spin = 0; }); }

// =====================================================================
// THE SPINES: the "rock ridges" behind the eye were dorsal plates all along. They lift out of the sand in a wave.
// =====================================================================
const spines = (() => {
  const g = new THREE.ConeGeometry(1, 1, 10, 8); g.translate(0, 0.5, 0); const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) * 0.32 - y * y * 0.55); p.setX(i, p.getX(i) * (1 + 0.12 * Math.sin(y * 11))); const k = 0.25 + y * 0.18 + 0.05 * Math.sin(p.getX(i) * 30); c.set([k, k * 1.08, k * 0.95], i * 3); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const N = 40, im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), N); im.frustumCulled = false; im.visible = false; scene.add(im);
  const items = [];
  for (let i = 0; i < 20; i++) items.push({ a: Math.sin(i * 0.5) * 0.6, b: 12 + i * 1.9, h: 2.6 * (1 - i / 26), w: 1.1 * (1 - i / 30), d: i * 0.12 });        // down the spine
  for (const sd of [-1, 1]) for (let i = 0; i < 10; i++) items.push({ a: sd * (8.5 + i * 0.4), b: 2 + i * 3.2, h: 1.3 - i * 0.05, w: 0.8, d: 0.6 + i * 0.15, sd }); // knuckles along the flanks
  return { im, items, d: new THREE.Object3D(), q: new THREE.Quaternion(), m: new THREE.Matrix4() };
})();

// =====================================================================
// THE LIPS' TEETH: a ring of curved, uneven fangs that grows out of the lips when the mouth opens
// =====================================================================
const lipTeeth = (() => {
  const geos = [fangGeo(0.09, 0.55, 0.35, 7, 6), fangGeo(0.14, 1.0, 0.45, 8, 7), fangGeo(0.06, 0.35, 0.25, 6, 5)];
  const m = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.3, emissive: 0x1a120a });
  const items = []; const sets = geos.map(() => []);
  const N = 70; for (let i = 0; i < N; i++) { const th = (i + rand(-0.3, 0.3)) / N * Math.PI * 2, k = i % 5 === 0 ? 1 : i % 2 ? 2 : 0; sets[k].push(items.length); items.push({ th, k, s: rand(0.7, 1.3), tw: rand(-0.3, 0.3), rho: rand(0.9, 0.96) }); }
  const ims = geos.map((g, k) => { const im = new THREE.InstancedMesh(g, m, sets[k].length); im.frustumCulled = false; im.visible = false; scene.add(im); return im; });
  return { items, sets, ims, d: new THREE.Object3D() };
})();

// =====================================================================
// THE SECOND MOUTH: inside, something rises out of the throat on a muscular stalk, and opens
// =====================================================================
// Once the outer lips meet, replace the folded seabed with the inside of the throat.
const chamber = (() => {
  const geo = new THREE.SphereGeometry(4.2, 112, 88);
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const angle = Math.atan2(y, x), radius = Math.hypot(x, y);
    const ridge = Math.cos(12 * z + 1.3 * Math.sin(angle * 5 + z) * radius / 4.2);
    const fold = Math.sin(17 * angle + z) * radius / 4.2;
    const scale = 1 + 0.056 * ridge + 0.07 * fold;
    pos.setXYZ(i, x * scale, y * scale, z * 1.45);
    const tint = 0.56 - 0.22 * ridge - 0.21 * fold;
    colors.push(0.48 * tint, 0.026 * tint, 0.049 * tint);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.34, side: THREE.BackSide, emissive: 0x190207
  }));
  m.visible = false;
  scene.add(m);
  return m;
})();
const jaw2 = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const flesh = skinMat({ axis: 'y', zHead: 1, zTail: -1, amp: 0, detail: 3, relief: 0.06, rough: 0.25, emissive: 0x2a0508,
    extraFrag: 'float vv = smoothstep(0.03, 0.0, abs(fbm(vOP.xz * 4.0 + vOP.y * 3.0) - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.02, 0.05), vv * 0.7);' });
  const head = new THREE.Group(); grp.add(head);
  const upper = new THREE.Group(), lower = new THREE.Group(); head.add(upper, lower);
  // Both jaws hinge at the back edge so opening them exposes a continuous throat.
  for (const dir of [-1, 1]) {
    const hinge = dir < 0 ? upper : lower;
    const shell = bodyGeo(-0.045, 0.69, 36, 28, s => {
      const k = Math.sqrt(1 - s * s);
      return { w: 0.55 * k, h: (dir < 0 ? 0.22 : 0.038) * k, hb: (dir > 0 ? 0.22 : 0.038) * k };
    });
    countershade(shell, 0x9b3245, 0x641627, -0.2, 0.2);
    hinge.add(new THREE.Mesh(shell, flesh));
  }
  const toothM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, emissive: 0x432418 });
  const ring = (dir, scale) => (s, i) => {
    const a = Math.PI * (s - 0.5), x = Math.sin(a), z = Math.cos(a);
    const canine = Math.exp(-Math.pow((Math.abs(x) - 0.61) / 0.095, 2));
    return { p: V(x * 0.51 * scale, dir * 0.02, z * 0.65 * scale),
      n: V(-x * 0.49, dir, 0.18 * z), t: V(-x, 0, -z),
      size: 0.45 + 0.53 * z + 0.47 * canine + (i % 2) * 0.055 };
  };
  for (const dir of [-1, 1]) {
    const teeth = mergeAll([
      teethRow(dir < 0 ? 17 : 16, ring(dir, 1), { width: 0.048, depth: 0.034, length: 0.31, bend: 0.34 }),
      teethRow(19, ring(dir, 0.76), { width: 0.029, depth: 0.021, length: 0.16, bend: 0.27 })
    ]);
    (dir < 0 ? upper : lower).add(new THREE.Mesh(teeth, toothM));
  }
  // A ring of smaller hooked teeth contracts in the dark behind the jaws.
  const hooks = new THREE.Mesh(teethRow(20, s => {
    const a = 2 * Math.PI * s, x = Math.cos(a), y = Math.sin(a);
    return { p: V(0.22 * x, 0.18 * y, 0), n: V(-x, -y, 0.6), t: V(0, 0, -1) };
  }, { width: 0.025, depth: 0.014, length: 0.107, bend: 0.32 }), toothM);
  head.add(hooks);
  const gullet = new THREE.Mesh(new THREE.SphereGeometry(0.52, 36, 24), new THREE.MeshBasicMaterial({ color: 0x120106 }));
  gullet.position.z = -0.09;
  gullet.scale.set(1, 0.94, 0.49);
  head.add(gullet);
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x65112a, emissive: 0x240009, roughness: 0.3 });
  for (let i = 0; i < 3; i++) {
    const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.19 + i * 0.088, 0.022, 8, 36), ridgeMat);
    ridge.position.z = 0.151 - i * 0.026;
    ridge.scale.y = 0.84;
    head.add(ridge);
  }
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x9a3a44, roughness: 0.25, emissive: 0x1c0306 });
  const stalk = new DynTube(50, 16, stalkMat); stalk.m.visible = false; scene.add(stalk.m);
  return { grp, chamber, head, hooks, upper, lower, stalk, base: V(), tip: V(), dir: V() };
})();

// =====================================================================
// STATE
// =====================================================================
export function resetLeviathan() {
  Object.values(LV).forEach(u => { if (typeof u.value === 'number') u.value = 0; });
  LV.uLevO.value.set(0, 0); LV.uLevF.value.set(0, -1);
  recenterCreature(V(0, 0, 0), V(0, 0, -1));
  [lids, eye.grp, sandFall.p, debris.im, spines.im, jaw2.grp, jaw2.stalk.m, ...lipTeeth.ims].forEach(o => { o.visible = false; });
  eyeU.uOpen.value = 0; eyeU.uBlink.value = 0; sandFall.m.uniforms.uFall.value = 0; sandFall.m.uniforms.uLidFall.value = 0;
  levLight.intensity = 0; throatLight.intensity = 0; resetDebris(); snow.material.uniforms.uRise.value = 0;
}
const _n = V(), _p = V(), _q = V(), _r = V(), _f = V(), eyeViewer = V(0, 1.6, 0);
function placeEye() {
  // the eye sits on the slope of the head facing you; its frame follows the moving hide
  levSurface(0, EYE_B, EYE.E);
  // the surface normal there, ignoring the socket dip (sample around it)
  levSurface(-3.6, EYE_B, _p); levSurface(3.6, EYE_B, _q); EYE.U.subVectors(_q, _p).normalize();
  levSurface(0, EYE_B - 2.6, _p); levSurface(0, EYE_B + 2.6, _q); EYE.Vv.subVectors(_q, _p).normalize();
  EYE.N.crossVectors(EYE.U, EYE.Vv).normalize(); if (EYE.N.y < 0) EYE.N.negate();
  // the socket turns toward where you stood when it woke: the eye looks AT you, not at the surface far above
  _r.copy(eyeViewer).sub(EYE.E).normalize(); EYE.N.lerp(_r, 0.42).normalize();
  EYE.U.crossVectors(UP, EYE.N).normalize();
  EYE.Vv.crossVectors(EYE.N, EYE.U).normalize();
  // rebuild E as the tangent-plane centre: average of the samples (the socket itself is depressed)
  levSurface(-3.6, EYE_B, _p); levSurface(3.6, EYE_B, _q); EYE.E.addVectors(_p, _q).multiplyScalar(0.5);
  levSurface(0, EYE_B - 2.6, _p); levSurface(0, EYE_B + 2.6, _q); EYE.E.lerp(_r.addVectors(_p, _q).multiplyScalar(0.5), 0.5);
  EYE.C.copy(EYE.E).addScaledVector(EYE.N, BULGE - RE);
  eye.grp.position.copy(EYE.C);
}

// =====================================================================
// THE FRAME UPDATE
// =====================================================================
export function updateLeviathan(dt, t, now) {
  const L = LV, run = S.running;
  // 0 · a single stir early on (most people miss it): the sand where you stand breathes once
  const stir = run ? Math.sin(clamp((t - T.STIR) / 2.4, 0, 1) * Math.PI) : 0;
  if (t > T.STIR && t < T.STIR + 0.1) once('stir', () => { SND.subBoom(0.35); SND.levBreath(0.25, false); });
  // place the creature under you (invisible: nothing is displaced at this moment)
  if (run && t > T.BREATHE - 0.6) once('levPlace', () => { recenterCreature(S.head, S.fwdFlat); eyeViewer.copy(S.head); });
  const act = run && t > T.BREATHE - 0.6;
  ground.visible = !act || t < T.INSIDE - 0.24;
  rocks.forEach(r => { r.visible = ground.visible; });
  chamber.visible = !ground.visible && t < T.BLACK;
  if (chamber.visible) {
    chamber.position.copy(S.head);
    chamber.lookAt(tA.copy(S.head).sub(S.fwdFlat));
    chamber.scale.set(1 + 0.07 * Math.sin(now * 7), 1 + 0.065 * Math.cos(now * 7), 1);
  }
  // 1 · breathing; the mound in front of you swells
  L.uBreath.value = Math.max(stir * 0.5, act ? smooth(T.BREATHE, T.HEAVE, t) : 0);
  L.uHead.value = act ? 0.62 * smooth(T.BREATHE, T.SAND + 0.6, t) + 0.38 * smooth(T.ROCKS - 0.5, T.ROCKS + 2.5, t) : 0;
  L.uHeave.value = act ? Math.max(S.shake, 0.8 * Math.exp(-Math.abs(t - T.HEAVE - 0.6) * 1.5), 0.7 * Math.exp(-Math.abs(t - T.ROCKS - 0.8) * 1.2), 0.9 * Math.exp(-Math.abs(t - T.ROLL - 1) * 0.9)) : S.shake * 0.5;
  L.uSkin.value = act ? smooth(T.SAND - 0.5, T.EYE_OPEN + 0.5, t) : 0;
  L.uReveal.value = act ? 2.5 + 5 * smooth(T.SAND, T.EYE_WIDE, t) + 12 * smooth(T.ROCKS, T.ROLL, t) + 60 * smooth(T.ROLL, T.MOUTH + 1, t) : 0;
  L.uRoll.value = act ? smooth(T.ROLL, T.ROLL + 2.2, t) * (1 - 0.4 * smooth(T.MOUTH, T.MOUTH + 2, t)) : 0;
  L.uSeam.value = act ? smooth(T.MOUTH - 1.6, T.MOUTH - 0.2, t) : 0;
  const mo = act ? smooth(T.MOUTH, T.MOUTH + 1.9, t) : 0; L.uMouth.value = mo * (0.3 + 0.7 * mo);
  L.uClose.value = act ? smooth(T.SWALLOW, T.INSIDE, t) : 0;
  L.uThroat.value = act ? smooth(T.MOUTH - 0.3, T.MOUTH + 1.5, t) : 0;
  snow.material.uniforms.uRise.value += dt * (act ? 0.4 * smooth(T.ROLL, T.MOUTH, t) : 0);
  if (!act) { eye.halo.visible = false; [lids, eye.grp, sandFall.p, debris.im, spines.im, jaw2.grp, jaw2.stalk.m, ...lipTeeth.ims].forEach(o => { o.visible = false; }); levLight.intensity = 0; throatLight.intensity = 0; return; }

  // ---- sound leads you to it, wherever you are facing
  if (t > T.BREATHE) once('lv1', () => { SND.subBoom(0.7); SND.levBreath(0.5, true); });
  if (t > T.HEAVE) once('lv2', () => { SND.subBoom(1); SND.rockGrind(eye.grp, 0.7, 3); buzz(0.6, 600); });
  if (t > T.SAND) once('lv3', () => { SND.levBreath(0.7, false); SND.rockGrind(eye.grp, 0.6, 2.5); });

  // ---- the eye and its lids
  placeEye();
  lids.visible = ground.visible; eye.grp.visible = ground.visible && t > T.SAND - 1;
  const open = smooth(T.EYE_OPEN, T.EYE_OPEN + 0.9, t) * 0.32 + smooth(T.EYE_OPEN + 1.4, T.EYE_WIDE, t) * 0.68;   // a hesitant crack, then wide
  eyeU.uOpen.value = open * (1 - smooth(T.SWALLOW + 0.6, T.INSIDE, t));
  eyeU.uBlink.value = Math.sin(clamp((t - (T.TRACK + 2.4)) / 0.42, 0, 1) * Math.PI);                                     // one slow blink
  if (t > T.EYE_OPEN) once('lvOpen', () => { SND.jawCreak(eye.grp, 0.6); SND.levBreath(0.6, true); buzz(0.5, 400); });
  if (t > T.EYE_WIDE - 0.4) once('lvWide', () => { SND.braam(0.75); });
  sandFall.p.visible = true;
  sandFall.m.uniforms.uFall.value = smooth(T.HEAVE, T.SAND, t) * (1 - smooth(T.ROLL + 2, T.MOUTH + 1, t)) + smooth(T.ROLL, T.ROLL + 1, t) * 0.6;
  sandFall.m.uniforms.uLidFall.value = smooth(T.EYE_OPEN - 0.2, T.EYE_OPEN + 0.4, t) * (1 - smooth(T.EYE_WIDE + 1, T.TRACK + 3, t));
  // the gaze: it finds you, then follows your head; small saccades so it is alive, not a turret
  tA.copy(S.head).sub(EYE.C).normalize();
  const lock = smooth(T.EYE_WIDE - 0.6, T.TRACK, t);
  if (now > eye.nextSacc) { eye.nextSacc = now + rand(0.4, 1.4); eye.sacc.set(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(0.05 * (1 - lock * 0.6)); }
  tB.copy(EYE.N).lerp(tA, 0.2 + 0.8 * lock).add(tC.copy(EYE.U).multiplyScalar(eye.sacc.x)).add(tD.copy(EYE.Vv).multiplyScalar(eye.sacc.y));
  if (lock < 0.5 && t < T.EYE_WIDE) tB.addScaledVector(EYE.Vv, -0.4 * (1 - lock));                     // it wakes looking down, then rolls up to you
  // keep the iris inside the opening
  const ang = tB.angleTo(EYE.N), maxA = 0.6; if (ang > maxA) tB.lerpVectors(EYE.N, tB.normalize(), maxA / ang);
  eye.look.lerp(tB.normalize(), Math.min(dt * (2 + lock * 4), 1)).normalize();
  eye.grp.up.copy(EYE.Vv); eye.grp.lookAt(tC.copy(EYE.C).add(eye.look));
  eye.u.uPupil.value = 0.55 - 0.42 * lock + 0.1 * smooth(T.MOUTH, T.SWALLOW, t) + 0.02 * Math.sin(now * 3);
  const black = smooth(T.SAND, T.EYE_OPEN, t), emerge = smooth(T.ROCKS - 0.5, T.ROLL + 1.2, t), gone = smooth(T.SWALLOW, T.INSIDE, t);
  eye.u.uGlow.value = (0.45 + 0.35 * open) * (1 + 1.4 * black) * (1 - gone * 0.7);
  L.uPores.value = Math.max(black * 0.35, emerge) * (1 - gone);
  eye.halo.visible = true; eye.halo.position.copy(EYE.C).addScaledVector(EYE.N, RE + 0.6);
  eye.halo.material.opacity = open * (0.12 + 0.3 * black * (1 - emerge * 0.5)) * (1 - gone) * (0.9 + 0.1 * Math.sin(now * 2.3));
  // its own light: amber, pooled in front of the eye (lights the lids and the water)
  levLight.position.copy(EYE.C).addScaledVector(EYE.N, RE + 1.2); levLight.color.setHex(0xff2a10);
  levLight.intensity = open * (0.9 + 8 * emerge) * (1 - gone); levLight.distance = 12;   // the eye lights itself; this only warms the lids 
  if (t > T.TRACK) once('lvTrack', () => { SND.groan(eye.grp, 0.8, 0.5); });

  // ---- debris: stones on its head slide and tumble off as it moves
  debris.im.visible = ground.visible;
  debris.items.forEach((it, i) => {
    levNormal(it.a, it.b, _n);
    const loose = smooth(T.HEAVE, T.SAND + 1, t);
    if (loose > 0 && _n.y < 0.985) { const [da, db] = worldToLevDir(_n); it.va += da * dt * 9 * loose; it.vb += db * dt * 9 * loose; }
    it.va *= 1 - dt * 1.2; it.vb *= 1 - dt * 1.2; it.a += it.va * dt; it.b += it.vb * dt; it.spin += Math.hypot(it.va, it.vb) * dt * 3;
    const bare = smooth(T.BREATHE, T.SAND, t + (i % 7) * 0.15);  // buried at first; the breathing sand slides off them
    levSurface(it.a, it.b, _p).addScaledVector(_n, (0.06 - 0.16 * (1 - bare)) * it.s);
    debris.d.position.copy(_p); debris.d.rotation.set(it.spin, it.rot, it.spin * 0.7); debris.d.scale.setScalar(it.s); debris.d.updateMatrix(); debris.im.setMatrixAt(i, debris.d.matrix);
  });
  debris.im.instanceMatrix.needsUpdate = true;

  // ---- the spines: they rise out of the sand, front to back, then flex in a slow wave
  const sp = spines; sp.im.visible = ground.visible && t > T.ROCKS - 1;
  if (sp.im.visible) {
    if (t > T.ROCKS) once('lvRocks', () => { SND.rockGrind(eye.grp, 0.9, 4); SND.subBoom(0.8); S.shake = 0.7; });
    sp.items.forEach((it, i) => {
      const rise = smooth(T.ROCKS + it.d, T.ROCKS + it.d + 1.6, t), wave = Math.sin(now * 1.4 - it.b * 0.25) * 0.15 * rise;
      if (rise > 0.02 && !it.burst) { it.burst = 1; levSurface(it.a, it.b, _p); spawnBurst(_p, 0xa8b0a0, 30, 1.2, 0.07, 2.2, 0.8); }
      levSurface(it.a, it.b, _p); levNormal(it.a, it.b, _n);
      _f.set(0, 0, 1); levDirToWorld(_f, _q); _q.sub(_r.copy(_n).multiplyScalar(_q.dot(_n))).normalize();
      _r.crossVectors(_n, _q);
      sp.m.makeBasis(_r, _n, _q); sp.q.setFromRotationMatrix(sp.m); sp.q.multiply(tQ1.setFromAxisAngle(XAX, -0.35 + wave + (it.sd ? 0.3 : 0)));
      sp.d.position.copy(_p).addScaledVector(_n, -it.h * (1 - rise) - 0.2); sp.d.quaternion.copy(sp.q); sp.d.scale.set(it.w, it.h, it.w * 1.4);
      sp.d.updateMatrix(); sp.im.setMatrixAt(i, sp.d.matrix);
    });
    sp.im.instanceMatrix.needsUpdate = true;
  }
  if (t > T.ROLL) once('lvRoll', () => { SND.subBoom(1); SND.levBreath(0.9, false); SND.rockGrind(eye.grp, 1, 4); buzz(1, 1200); });

  // ---- the mouth: a crack under your feet, sand pouring in, then it opens. Teeth grow from the lips.
  if (t > T.MOUTH - 1.6) once('lvSeam', () => { levSurface(0, 0, _p); _p.y = -1.5; const o = spot(_p); SND.jawCreak(o, 0.6); SND.noiseHit({ dur: 1.6, f: 300, f2: 90, q: 1, vol: 0.7, at: o }); });
  if (t > T.MOUTH) once('lvMouth', () => { levSurface(0, 0, _p); _p.y = -6; SND.jawCreak(spot(_p), 1); SND.levBreath(1, true); SND.braam(0.9, 30); buzz(1, 1500); });
  const teethK = smooth(T.MOUTH + 0.2, T.MOUTH + 1.6, t) * (1 - smooth(T.INSIDE - 0.46, T.INSIDE - 0.24, t));
  lipTeeth.ims.forEach(im => { im.visible = teethK > 0.001; });
  if (teethK > 0.001) {
    const cnt = [0, 0, 0];
    lipTeeth.items.forEach(it => {
      const a = MOUTH_L * it.rho * Math.cos(it.th), b = MOUTH_W * it.rho * Math.sin(it.th);
      levSurface(a, b, _p); levNormal(a, b, _n, 0.08);
      // lean in toward the middle of the mouth
      levToWorld(0, _p.y, 0, _q); _q.sub(_p).setY(0).normalize(); _f.copy(_n).addScaledVector(_q, 0.35).normalize();
      lipTeeth.d.position.copy(_p); lipTeeth.d.quaternion.setFromUnitVectors(UP, _f); lipTeeth.d.rotateY(it.tw); lipTeeth.d.scale.setScalar(it.s * teethK);
      lipTeeth.d.updateMatrix(); lipTeeth.ims[it.k].setMatrixAt(cnt[it.k]++, lipTeeth.d.matrix);
    });
    lipTeeth.ims.forEach(im => { im.instanceMatrix.needsUpdate = true; });
  }
  levSurface(0, 0, _p); throatLight.position.set(_p.x, -7, _p.z); throatLight.intensity = L.uThroat.value * 22 * (0.85 + 0.15 * Math.sin(now * 2.1)) * (1 - 0.8 * smooth(T.INSIDE - 0.4, T.JAW2 + 0.6, t));
  if (t > T.SWALLOW) once('lvSwallow', () => { SND.swallow(1); buzz(1, 1400); });

  // ---- the second mouth: rises from the throat in front of you, opens wide, lunges
  const j2 = t - T.JAW2, j2vis = j2 > -0.8 && t < T.BLACK + 0.3;
  jaw2.grp.visible = jaw2.stalk.m.visible = j2vis;
  if (j2vis) {
    once('jaw2In', () => { jaw2.dir.copy(S.fwdFlat); jaw2.base.copy(S.head).addScaledVector(S.fwdFlat, 0.9); jaw2.base.y = -9; SND.roar(jaw2.grp, 1, 0.5, 2.2); SND.jawCreak(jaw2.grp, 1); });
    // Coil below eye level, recoil once, then spring right through the viewing plane.
    const rise = smooth(-0.8, 0.33, j2);
    const feint = smooth(T.FEINT - 0.24, T.FEINT, t) * (1 - smooth(T.FEINT + 0.02, T.FEINT + 0.42, t));
    const recoil = smooth(T.FEINT, T.STRIKE - 0.14, t);
    const launch = smooth(T.STRIKE, T.CLAMP, t);
    const grip = smooth(T.CLAMP, T.CLAMP + 0.12, t);
    const thrash = grip * (1 - smooth(T.BLACK - 0.08, T.BLACK, t));
    const snap = smooth(T.FEINT - 0.075, T.FEINT + 0.015, t) * (1 - smooth(T.FEINT + 0.05, T.FEINT + 0.29, t));
    const gape = (0.37 + 0.63 * smooth(0, 0.53, j2)) * (1 - 0.44 * snap) * (1 - 0.41 * grip - 0.18 * smooth(T.BLACK - 0.12, T.BLACK, t));
    jaw2.dir.lerp(S.fwd, 1 - Math.exp(-dt * (launch > 0 ? 16 : 6))).normalize();
    jaw2.tip.copy(S.head).addScaledVector(jaw2.dir, 1.55 - 0.62 * feint + 0.47 * recoil - 1.43 * launch + 0.29 * grip);
    jaw2.tip.y = THREE.MathUtils.lerp(-6, jaw2.tip.y - (0.18 + 0.12 * recoil) * (1 - launch), rise);
    jaw2.tip.addScaledVector(S.rightFlat, Math.sin(j2 * 14) * 0.075 * (1 - launch) + 0.082 * Math.sin(j2 * 39) * thrash);
    throatLight.position.copy(S.head).addScaledVector(UP, 0.32);
    throatLight.intensity = (1.7 + 1.1 * recoil) * (1 - launch * 0.86) * (1 - grip * 0.55);
    jaw2.hooks.position.z = 0.168 + 0.065 * launch;
    jaw2.hooks.scale.setScalar(0.91 + 0.13 * Math.sin(j2 * 14) - 0.22 * grip);
    jaw2.hooks.rotation.z = 0.22 * Math.sin(j2 * 8) - 0.38 * launch;
    if (t > T.FEINT) once('jawFeint', () => {
      SND.noiseHit({ f: 2200, f2: 250, q: 1.6, vol: 0.6, dur: 0.13, attack: 0.004 });
      SND.thump(74, 0.83, 0.25);
      buzz(0.84, 160);
      spawnBurst(tA.copy(S.head).addScaledVector(jaw2.dir, 0.56), 0xfbb498, 38, 1.4, 0.016, 0.39, 0.14);
    });
    if (t > T.FEINT + 0.23) once('jawWind', () => { SND.silence(0.44); SND.squeeze(jaw2.grp); });
    if (t > T.STRIKE) once('jawLaunch', () => {
      SND.whoosh(jaw2.grp, 0.8, 0.34);
      SND.noiseHit({ f: 130, f2: 2100, dur: 0.34, q: 1.6, vol: 0.55, attack: 0.11 });
      buzz(0.4, 310);
    });
    if (t > T.CLAMP) once('jawBite', () => {
      SND.thump(92, 0.95, 0.32);
      SND.thump(52, 0.7, 0.52, 0.12);
      SND.noiseHit({ f: 2900, f2: 170, dur: 0.24, q: 0.8, vol: 0.85, attack: 0.003 });
      SND.noiseHit({ f: 620, f2: 65, dur: 0.78, vol: 0.5, delay: 0.08 });
      for (const delay of [0.11, 0.245]) {
        SND.noiseHit({ f: 1100, f2: 120, dur: 0.15, q: 1.65, vol: 0.49, attack: 0.004, delay });
        SND.thump(68, 0.57, 0.19, delay);
      }
      buzz(1, 420);
    });
    jaw2.grp.position.copy(jaw2.tip);
    jaw2.grp.lookAt(tA.copy(S.head));
    jaw2.head.rotation.set(0.1 * Math.sin(j2 * 34) * thrash, 0.17 * Math.sin(j2 * 43) * thrash,
      -0.23 * feint + 0.36 * Math.sin(launch * Math.PI) + 0.33 * Math.sin(j2 * 30) * thrash);
    jaw2.upper.rotation.x = -gape * 0.88 - Math.sin(now * 9) * 0.03 * gape; jaw2.lower.rotation.x = gape * 0.94 + Math.sin(now * 8) * 0.04 * gape;
    const st = jaw2.stalk;
    for (let i = 0; i <= st.nSeg; i++) { const s = i / st.nSeg; st.pts[i].lerpVectors(jaw2.base, jaw2.tip, s); st.pts[i].addScaledVector(jaw2.dir, Math.sin(s * Math.PI) * (1.1 + recoil * 0.62) * (1 - launch)); st.pts[i].x += Math.sin(now * 2 + s * 5) * 0.15 * (1 - s); st.pts[i].addScaledVector(jaw2.dir, 0.5 * s * s); }
    st.pts[st.nSeg].copy(jaw2.tip).addScaledVector(tB.copy(S.head).sub(jaw2.tip).normalize(), -0.5);
    st.update(s => (0.55 - 0.15 * s) * (1 + 0.1 * Math.sin(now * 5 - s * 14)));
    if (j2 > 0.3) once('jaw2Open', () => { SND.groan(jaw2.grp, 0.86, 0.6); buzz(0.48, 325); });
  }
}
// helpers
const XAX = new THREE.Vector3(1, 0, 0), tQ1 = new THREE.Quaternion();
function worldToLevDir(n) { const F = LV.uLevF.value; return [-F.y * n.x + F.x * n.z, F.x * n.x + F.y * n.z]; }
function spot(p) { const o = new THREE.Object3D(); o.position.copy(p); scene.add(o); setTimeout(() => scene.remove(o), 8000); return o; }
export { EYE, sandFall, debris, spines, lipTeeth, jaw2 };
