// Deep Light · the beautiful ones: jellyfish, fish schools, manta rays, a whale far off, and the dolphin that isn't.
import { THREE, scene, U, S, T, rand, smooth, clamp, glowTex, glowSprite, canvasTex, spawnBurst, tA, tB, tC, tD, UP, V } from './core.js';
import { bodyGeo, bump, fangGeo, teethRow, finGeo, countershade, skinMat, mergeAll, toothMaterial } from './anatomy.js';

// =====================================================================
// JELLYFISH: luminous bells (cyan, pink, violet), glow halos, frilly oral arms, long trailing tentacles
// =====================================================================
export const PALETTE = [0x58f3ff, 0xff5fd2, 0x9a7cff, 0x5dffc0, 0xffa0e0, 0x6fb6ff];
export const jellies = [], hitMeshes = [];
const bellGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
const BELL_V = `uniform float uTime, uPh; varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main(){ vec3 p = position; float k = clamp(1.0 - (p.y + 0.18) / 1.18, 0.0, 1.0);
    float pulse = 0.5 + 0.5 * sin(uTime * 2.1 + uPh);
    float ang = atan(p.z, p.x);
    float r = 1.0 - 0.16 * pulse * pow(k, 1.5) + 0.035 * pow(k, 6.0) * sin(ang * 16.0);
    p.xz *= r; p.y *= 1.0 + 0.1 * pulse * (1.0 - k); p.y -= 0.06 * pulse * k * k;
    vP = position; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const BELL_F = `uniform vec3 uColor; uniform float uGlow, uInner; varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0);
    float ang = atan(vP.z, vP.x), k = clamp(1.0 - (vP.y + 0.18) / 1.18, 0.0, 1.0);
    float rings = 0.5 + 0.5 * sin(vP.y * 28.0);
    float canal = pow(abs(cos(ang * 4.0)), 60.0) * smoothstep(0.05, 0.9, k) + pow(abs(cos(ang * 8.0)), 120.0) * smoothstep(0.4, 1.0, k) * 0.6;
    float gon = smoothstep(0.17, 0.08, abs(length(vec2(cos(ang*2.0), k * 3.0 - 0.9)) - 0.55)) * smoothstep(0.6, 0.2, k);
    float rim = smoothstep(0.86, 1.0, k);
    vec3 c = uColor * (0.3 + f * 1.7 + rings * 0.15 + canal * 0.9 + gon * 1.2 + rim * 0.9) * (0.55 + uGlow * 1.6);
    float a = (0.14 + f * 0.85 + canal * 0.25 + gon * 0.35 + rim * 0.35) * (0.55 + 0.45 * uGlow) * uInner;
    gl_FragColor = vec4(c, a); }`;
const ARM_V = `uniform float uTime, uPh, uLen; varying float vS; varying float vX;
  void main(){ vec3 p = position; float s = -p.y / uLen; vS = s; vX = uv.x;
    p.x += sin(uTime * 1.3 + uPh - s * 5.0) * 0.18 * s * uLen; p.z += cos(uTime * 1.1 + uPh - s * 4.0) * 0.12 * s * uLen;
    p.x += sin(s * 40.0 + uTime * 3.0 + uPh) * 0.012 * (0.4 + s);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const ARM_F = `uniform vec3 uColor; uniform float uGlow; varying float vS; varying float vX;
  void main(){ float edge = pow(abs(vX - 0.5) * 2.0, 3.0); float fr = 0.5 + 0.5 * sin(vS * 90.0);
    gl_FragColor = vec4(uColor * (0.5 + edge * 1.2 + fr * 0.3) * (0.5 + uGlow * 1.3), (0.12 + edge * 0.4) * (1.0 - vS * 0.8) * (0.6 + 0.4 * uGlow)); }`;
const JN = 16;
for (let i = 0; i < JN; i++) {
  const col = new THREE.Color(PALETTE[i % PALETTE.length]), size = rand(0.3, 0.55), ph = rand(0, 10);
  const a = -Math.PI / 2 + (i / JN) * Math.PI * 2 + rand(-.15, .15), r = rand(2.8, 7.5);
  const group = new THREE.Group(); group.position.set(Math.cos(a) * r, rand(1.3, 3.6), Math.sin(a) * r);
  const u = { uColor: { value: col }, uGlow: { value: 0 }, uTime: U.uTime, uPh: { value: ph } };
  const mk = inner => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...u, uInner: { value: inner } }, vertexShader: BELL_V, fragmentShader: BELL_F });
  const bell = new THREE.Mesh(bellGeo, mk(1)); bell.scale.setScalar(size); group.add(bell);
  const inner = new THREE.Mesh(bellGeo, mk(0.5)); inner.scale.setScalar(size * 0.72); inner.position.y = -size * 0.05; group.add(inner);
  const core = glowSprite(col, size * 2.4, 0.5); core.position.y = size * 0.25; group.add(core);
  const halo = glowSprite(col, size * 6, 0.12); halo.position.y = 0; group.add(halo);              // the soft light it throws into the water
  const armMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: u.uColor, uGlow: u.uGlow, uTime: U.uTime, uPh: u.uPh, uLen: { value: size * 2.4 } }, vertexShader: ARM_V, fragmentShader: ARM_F });
  for (let k = 0; k < 4; k++) {
    const g = new THREE.PlaneGeometry(size * 0.22, size * 2.4, 1, 28); g.translate(0, -size * 1.2, 0);
    const m = new THREE.Mesh(g, armMat); m.rotation.y = k * Math.PI / 4 + 0.3; m.position.y = -size * 0.1; m.frustumCulled = false; group.add(m);
  }
  const tentacles = [];
  for (let k = 0; k < 12; k++) {
    const n = 22, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.userData = { ang: (k / 12) * Math.PI * 2, len: size * rand(3, 6.5), n, ph: rand(0, 6) }; l.frustumCulled = false; group.add(l); tentacles.push(l);
  }
  const hit = new THREE.Mesh(new THREE.SphereGeometry(size * 1.7, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = -size * 0.4; hit.userData.jelly = i; group.add(hit); hitMeshes.push(hit);
  scene.add(group);
  jellies.push({ group, bell, core, halo, u, tentacles, size, col, glow: 0, target: 0, lit: false, base: group.position.clone(), ph, off: V(), cw: 0, nextTouch: 0, sink: 0 });
}
export let litCount = 0;
export function resetJellies() { litCount = 0; jellies.forEach(j => { j.lit = false; j.target = 0; j.glow = 0; j.off.set(0, 0, 0); j.cw = 0; j.sink = 0; }); }
export function ignite(i, onChime) {
  const j = jellies[i]; if (j.lit) return;
  j.lit = true; j.target = 1; litCount++;
  j.group.getWorldPosition(tA); spawnBurst(tA, j.col, 70, 1.6, 0.05, 1.6);
  if (onChime) onChime(litCount - 1);
}
export function updateJellies(dt, t, now, dim, touch, onTouch, onChime) {
  const curiousT = S.xr && S.running && t > 1.6 && t < 6.6 ? 1 : 0;
  // when the seabed wakes the jellies are swept upward and away, still glowing (they never pop out)
  const lift = smooth(T.HEAVE, T.ROLL, t);
  jellies.forEach((j, ji) => {
    j.cw += ((ji < 2 ? curiousT : 0) - j.cw) * Math.min(dt * 0.5, 1);
    tC.set(j.base.x, j.base.y + Math.sin(now * 0.45 + j.ph) * 0.25 + lift * (6 + ji % 4 * 2), j.base.z);
    if (j.cw > 0.001) { tB.copy(S.head).addScaledVector(S.fwdFlat, 0.62).addScaledVector(S.rightFlat, ji ? 0.32 : -0.3); tB.y = S.head.y - 0.22 + Math.sin(now * 0.7 + j.ph) * 0.06; tC.lerp(tB, j.cw); }
    j.group.position.copy(tC).add(j.off); j.group.scale.setScalar(1 - 0.45 * j.cw); j.group.rotation.y += dt * 0.15;
    j.off.multiplyScalar(1 - Math.min(dt * 0.35, 1));
    for (let k = 0; k < touch.n; k++) {
      const d = touch.p[k].distanceTo(j.group.position), R = j.size * j.group.scale.x * 1.25 + 0.05;
      if (d < R && t < T.HEAVE) {
        tA.copy(j.group.position).sub(touch.p[k]).normalize(); j.off.addScaledVector(tA, (R - d) + dt * 1.2);
        if (!j.lit) ignite(ji, onChime);
        if (now > j.nextTouch) { j.nextTouch = now + 0.6; onTouch(j, ji, k); }
      }
    }
    const pulse = Math.sin(now * 2.1 + j.ph);
    j.glow += (j.target - j.glow) * Math.min(dt * 3, 1);
    const g = (j.glow + (j.lit ? 0.25 * Math.max(pulse, 0) : 0)) * (0.45 + 0.55 * clamp(dim, 0.2, 1.2)) * (1 - 0.92 * (S.black || 0));  // in the blackout they gutter out: nothing competes with the eye
    j.u.uGlow.value = g; j.core.material.opacity = 0.32 + g * 0.6; j.core.scale.setScalar(j.size * (2.2 + g * 2.4));
    j.halo.material.opacity = 0.08 + g * 0.14;
    j.tentacles.forEach(l => { const { ang, len, n, ph } = l.userData, p = l.geometry.attributes.position, r0 = j.size * (0.86 - 0.12 * (0.5 + 0.5 * pulse));
      for (let k = 0; k < n; k++) { const s = k / (n - 1), sw = Math.sin(now * 1.6 + ph - s * 4) * 0.14 * s;
        p.setXYZ(k, Math.cos(ang) * r0 * (1 - s * 0.4) + sw, -0.1 * j.size - s * len, Math.sin(ang) * r0 * (1 - s * 0.4) + Math.cos(now * 1.3 + ph - s * 3) * 0.12 * s); }
      p.needsUpdate = true; l.material.opacity = 0.3 + g * 0.45; });
  });
}

// =====================================================================
// FISH SCHOOLS: three species, each a loose ball that wanders, turns as one, and bolts when something big comes
// =====================================================================
const fishGeo = (() => {
  // smooth lofted body (normals kept), plus thin fins as their own triangles
  const body = bodyGeo(-0.1, 0.1, 16, 10, s => ({ w: 0.017 * Math.pow(Math.sin(Math.PI * Math.min(s * 1.05, 1)), 0.75) + 0.001, h: 0.036 * Math.pow(Math.sin(Math.PI * Math.min(s * 1.05, 1)), 0.7) + 0.002, y: 0 })).toNonIndexed();
  body.deleteAttribute('uv');
  const P = [];
  P.push(0, 0, -0.088, 0, 0.045, -0.15, 0, 0.004, -0.118, 0, 0, -0.088, 0, -0.004, -0.118, 0, -0.045, -0.15);    // forked tail
  P.push(0, 0.03, 0.03, 0, 0.055, -0.02, 0, 0.026, -0.05);                                                     // dorsal
  P.push(0, -0.024, -0.02, 0, -0.04, -0.05, 0, -0.02, -0.06);                                                  // anal
  P.push(0.012, -0.006, 0.04, 0.04, -0.02, 0.01, 0.012, -0.012, 0.015, -0.012, -0.006, 0.04, -0.04, -0.02, 0.01, -0.012, -0.012, 0.015);
  const fins = new THREE.BufferGeometry(); fins.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fins.computeVertexNormals();
  return countershade(mergeAll([body, fins]), 0x3a6a80, 0xf2fafa, -0.012, 0.022);
})();
const fishMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.25, roughness: 0.32, emissive: 0x0a1e26, side: THREE.DoubleSide });
export const fishU = { uPanic: { value: 0 } };
fishMat.onBeforeCompile = sh => {
  sh.uniforms.uT = U.uTime; sh.uniforms.uPanic = fishU.uPanic;
  sh.vertexShader = 'uniform float uT, uPanic;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.3;
    transformed.x += sin(uT * (13.0 + uPanic * 20.0) + ph - position.z * 22.0) * (0.022 + uPanic * 0.012) * smoothstep(0.06, -0.15, position.z);`);
};
const SCHOOLS = [
  { n: 110, col: [0.55, 0.62, 0.1, 0.35], size: [0.9, 1.2], R: 2.2, orbit: 6.5, y: 2.4, sp: 0.18 },          // silver sardines
  { n: 70, col: [0.12, 0.16, 0.5, 0.75], size: [1.0, 1.4], R: 1.5, orbit: 9, y: 1.4, sp: -0.12 },             // yellow-blue reef fish
  { n: 60, col: [0.97, 1.0, 0.55, 0.85], size: [0.7, 1.0], R: 1.2, orbit: 12, y: 3.4, sp: 0.1 },             // little red-orange ones
];
export const school = { flee: V(), fleeK: 0, panic: 0 };
const schools = SCHOOLS.map((S0, si) => {
  const im = new THREE.InstancedMesh(fishGeo, fishMat, S0.n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; scene.add(im);
  const F = [];
  for (let i = 0; i < S0.n; i++) {
    const d = V().randomDirection().multiplyScalar(Math.pow(Math.random(), 0.5) * S0.R); d.y *= 0.45;
    F.push({ off: d, ph: rand(0, 10), s: rand(S0.size[0], S0.size[1]), lag: rand(0, 0.6), p: V(), prev: V() });
    im.setColorAt(i, new THREE.Color().setHSL(rand(S0.col[0], S0.col[1]), rand(0.3, 0.7), rand(S0.col[2], S0.col[3])));
  }
  return { ...S0, im, F, th: si * 2.1, c: V(), vel: V(), run: 0 };
});
const dummy = new THREE.Object3D();
export function updateFish(dt, t, now) {
  const fleeing = t > T.FISH_FLEE && t < T.PRED_END;
  school.fleeK += ((fleeing ? 1 : 0) - school.fleeK) * Math.min(dt * (fleeing ? 1.4 : 0.35), 1);
  // they come back after the predator, then scatter for good when the ground moves
  const quake = smooth(T.HEAVE, T.HEAVE + 2, t);
  fishU.uPanic.value = clamp(Math.max(school.fleeK, quake) * 1.4, 0, 1);
  schools.forEach((sc, si) => {
    sc.th += sc.sp * dt * (1 + school.fleeK * 2);
    const orbit = sc.orbit + Math.sin(now * 0.13 + si) * 1.5;
    tA.set(S.head.x + Math.cos(sc.th) * orbit, sc.y + Math.sin(now * 0.3 + si) * 0.8, S.head.z + Math.sin(sc.th) * orbit);
    const away = Math.max(school.fleeK, quake);
    if (away > 0) tA.addScaledVector(school.flee, away * 26).add(tB.set(0, quake * 8, 0));
    sc.c.lerp(tA, Math.min(dt * (0.6 + away * 1.2), 1));
    const vis = !(t > T.ROLL + 2);
    sc.im.visible = vis; if (!vis) return;
    for (let i = 0; i < sc.n; i++) {
      const f = sc.F[i];
      const tight = 1 - 0.45 * away;                                                    // a frightened school packs tight
      tB.copy(f.off).multiplyScalar(tight).applyAxisAngle(UP, Math.sin(now * 0.4 + f.ph) * 0.4 + sc.th * 0.5);
      tB.y += Math.sin(now * 1.3 + f.ph) * 0.12;
      tC.copy(sc.c).add(tB);
      f.prev.copy(f.p); f.p.lerp(tC, Math.min(dt * (2.2 - f.lag), 1));
      tD.subVectors(f.p, S.head); const dd = tD.length(); if (dd < 1.4) f.p.addScaledVector(tD, (1.4 - dd) / Math.max(dd, 1e-3));   // they part around you
      dummy.position.copy(f.p);
      tD.subVectors(f.p, f.prev); if (tD.lengthSq() > 1e-7) dummy.lookAt(tC.copy(f.p).add(tD));
      dummy.scale.setScalar(f.s); dummy.updateMatrix(); sc.im.setMatrixAt(i, dummy.matrix);
    }
    sc.im.instanceMatrix.needsUpdate = true;
  });
}
export function resetFish() { schools.forEach(sc => { sc.c.set(S.head.x + Math.cos(sc.th) * sc.orbit, sc.y, S.head.z + Math.sin(sc.th) * sc.orbit); sc.F.forEach(f => { f.p.copy(sc.c).add(f.off); f.prev.copy(f.p); }); }); school.fleeK = 0; }

// =====================================================================
// MANTA RAYS: thick wings, cephalic fins, white bellies, slow travelling wing-beats
// =====================================================================
const mantaTop = canvasTex(256, 256, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#101b25'); g.addColorStop(1, '#20303c'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,0,0,${rand(.04, .18)})`; x.fillRect(rand(0, 256), rand(0, 256), 2, 2); }
  for (const s of [-1, 1]) { x.fillStyle = 'rgba(200,215,220,.55)'; x.beginPath(); x.ellipse(128 + s * 52, 70, 34, 14, s * 0.5, 0, 7); x.fill(); }
});
const mantaBelly = canvasTex(256, 256, (x) => {
  x.fillStyle = '#d9e2e4'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(20,30,40,${rand(.2, .6)})`; x.beginPath(); x.ellipse(rand(80, 176), rand(90, 190), rand(3, 10), rand(2, 7), 0, 0, 7); x.fill(); }
});
function makeManta() {
  const wing = (yOff) => {
    const g = new THREE.PlaneGeometry(4.6, 2.6, 36, 14); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), ax = Math.abs(x) / 2.3, w = Math.pow(Math.max(0, 1 - ax), 0.75) * 1.2 + 0.05;
      p.setZ(i, (-z / 1.3) * w - ax * 0.85 + 0.35);
      const thick = (1 - Math.min(ax * 2.2, 1)) * 0.22 * (1 - Math.abs(z / 1.3));
      p.setY(i, yOff > 0 ? thick : -thick * 0.6);
    }
    g.computeVertexNormals(); return g;
  };
  const u = { uT: { value: rand(0, 9) } };
  const mk = (map) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.uniforms.uT = u.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float ax = abs(position.x); transformed.y += sin(uT*1.6 - ax*0.8) * pow(ax, 1.4) * 0.34; transformed.z += sin(uT*1.6 - ax*0.8 - 1.2) * pow(ax, 1.6) * 0.06;`); };
    return m; };
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(wing(1), mk(mantaTop)), new THREE.Mesh(wing(-1), mk(mantaBelly)));
  const lobeM = new THREE.MeshStandardMaterial({ color: 0x18242e, roughness: 0.6, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const lg = new THREE.CylinderGeometry(0.03, 0.11, 0.62, 8, 4, true, 0, Math.PI * 1.3); lg.rotateX(Math.PI / 2); const l = new THREE.Mesh(lg, lobeM); l.position.set(s * 0.32, 0.02, 0.62); l.rotation.y = s * 0.25; grp.add(l); }
  const tg = bodyGeo(-3.2, -0.8, 12, 5, s => ({ w: 0.006 + 0.03 * s * s, h: 0.006 + 0.03 * s * s })); grp.add(new THREE.Mesh(tg, lobeM));
  scene.add(grp);
  return { grp, u, a: rand(0, 6.28), r: rand(10, 16), y: rand(5.5, 8.5), sp: rand(0.08, 0.13) * (Math.random() < .5 ? 1 : -1), ph: rand(0, 6), c: V() };
}
export const mantas = [makeManta(), makeManta(), makeManta()];
export function updateMantas(dt, t, now) {
  const panic = t > T.HEAVE ? 1 : 0;
  mantas.forEach(m => {
    m.u.uT.value += dt * (1 + panic * 1.6); m.a += m.sp * dt * (1 + panic * 2);
    m.c.lerp(tA.set(S.head.x, 0, S.head.z), Math.min(dt * 0.2, 1));
    const x = m.c.x + Math.cos(m.a) * m.r, z = m.c.z + Math.sin(m.a) * m.r, y = m.y + Math.sin(now * 0.3 + m.ph) * 0.6 + panic * smooth(T.HEAVE, T.HEAVE + 4, t) * 10;
    m.grp.position.lerp(tA.set(x, y, z), Math.min(dt * 2, 1)); const s = Math.sign(m.sp);
    m.grp.lookAt(m.grp.position.x - Math.sin(m.a) * s, m.grp.position.y, m.grp.position.z + Math.cos(m.a) * s); m.grp.rotateZ(-0.25 * s);
    m.grp.visible = t < T.ROLL + 1;
  });
}

// =====================================================================
// A WHALE, far off: a huge silhouette at the edge of visibility. It sings once, then sounds a warning and leaves.
// =====================================================================
export const whale = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const L = 22;
  const g = bodyGeo(-L / 2, L / 2, 60, 28, s => {
    const body = Math.pow(Math.sin(Math.PI * Math.min(s * 0.95 + 0.02, 1)), 0.55);
    const head = s > 0.75 ? 1 - Math.pow((s - 0.75) / 0.25, 3) * 0.55 : 1;
    return { w: 2.2 * body * head + 0.05, h: 1.9 * body * head + 0.05, hb: 2.3 * body * head + 0.05, y: 0, sq: 2.2 };
  });
  countershade(g, 0x22323e, 0x6c7f88, -0.6, 0.6, (c, x, y, z) => { if (y < -0.4 && z > -2) c.multiplyScalar(0.85 + 0.15 * Math.sin(x * 12)); });
  const mat = skinMat({ axis: 'y', zHead: L / 2, zTail: -L / 2, amp: 0.9, waves: 0.7, detail: 0.6, relief: 0.06, rough: 0.55 });
  grp.add(new THREE.Mesh(g, mat));
  const finM = new THREE.MeshStandardMaterial({ color: 0x2a3a46, roughness: 0.6 });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(finGeo([[0, 0], [4.8, -0.6], [5.6, -1.2], [4.2, -1.3], [0, -0.9]], 0.25), finM); f.rotation.set(Math.PI / 2, 0, 0); f.scale.x = s; f.position.set(s * 1.6, -1.2, 4.5); f.rotation.z = s * -0.4; grp.add(f); }
  const fl = new THREE.Mesh(finGeo([[0, 0], [3.2, -1.6], [4.2, -0.8], [3.4, -0.1], [0, 0.4], [-3.4, -0.1], [-4.2, -0.8], [-3.2, -1.6]], 0.2), finM); fl.rotation.x = Math.PI / 2; fl.position.z = -L / 2 + 0.6; grp.add(fl);
  return { grp, mat, fl, pos: V(), dir: V() };
})();

// =====================================================================
// THE DOLPHIN: plays with you... then, slowly, it is not a dolphin any more
// Body lofted from cross-sections (melon, rostrum, tail stock), articulated lower jaw on a hinge, teeth that grow.
// =====================================================================
export const dolphin = (() => {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); grp.visible = false; scene.add(grp);
  const Z0 = -1.25, Z1 = 1.2, MOUTH_Z = 0.78, JAW_Y = -0.035;
  const prof = s => {
    const z = Z0 + (Z1 - Z0) * s;
    const torso = Math.pow(Math.sin(Math.PI * clamp(s * 0.95 + 0.03, 0, 1)), 0.62);
    let w = 0.25 * torso, h = 0.27 * torso, hb = 0.26 * torso, y = 0;
    w += 0.012 * bump(s, 0.72, 0.86); h += 0.06 * bump(s, 0.7, 0.88);                         // the melon
    if (z > 0.95) { const k = smooth(0.95, 1.02, z); w = THREE.MathUtils.lerp(w, 0.05 * (1 - (z - 0.95) / 0.3), k); h = THREE.MathUtils.lerp(h, 0.035, k); hb = THREE.MathUtils.lerp(hb, 0.035, k); y = -0.03 * k; } // rostrum
    if (z > MOUTH_Z) hb = Math.min(hb, 0.012 + 0.03 * (1 - smooth(MOUTH_Z, MOUTH_Z + 0.2, z)));  // the lower jaw is a separate piece
    if (s < 0.16) { w *= 0.75 + s; }                                                           // tail stock flattened side-to-side
    return { w: Math.max(w, 0.006), h: Math.max(h, 0.006), hb: Math.max(hb, 0.004), y, sq: 2.2 };
  };
  const bodyG = bodyGeo(Z0, Z1, 70, 32, prof);
  countershade(bodyG, 0x4d5d6a, 0xdfe5e8, -0.08, 0.1, (c, x, y, z) => { if (y > -0.06 && y < 0.03 && z > -0.6 && z < 0.5) c.lerp(new THREE.Color(0x8a99a4), 0.35 * Math.max(0, Math.sin((z + 0.6) * 2.8))); });
  // the change: skin pales and thins, a network of dark veins surfaces, the ribs show faintly through
  const vein = `float vn = fbm(vOP.zy * 7.0 + vOP.x * 3.0), vn2 = fbm(vOP.zx * 13.0 + 4.0);
    float vein = smoothstep(0.022, 0.0, abs(vn - 0.5)) + 0.6 * smoothstep(0.015, 0.0, abs(vn2 - 0.5));
    float rib = smoothstep(0.7, 1.0, sin(vOP.z * 34.0)) * smoothstep(0.0, 0.12, vOP.y + 0.05) * (1.0 - smoothstep(0.3, 0.45, abs(vOP.z - 0.05))) * step(0.1, abs(vOP.x));
    vec3 pale = diffuseColor.rgb * vec3(0.92, 0.86, 0.86) + vec3(0.06, 0.03, 0.03);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(pale, vec3(0.28, 0.04, 0.08), clamp(vein, 0.0, 1.0) * 0.75), uMorph);
    gH += uMorph * (rib * 0.006 + vein * 0.002);`;
  const mat = skinMat({ axis: 'y', zHead: Z1, zTail: Z0, amp: 0.09, waves: 0.6, detail: 5, relief: 0.012, rough: 0.28, scars: 0.5, extraFrag: vein });
  body.add(new THREE.Mesh(bodyG, mat));
  // fins with real thickness
  const finM = mat;
  const dorsal = finGeo([[0, 0], [-0.18, 0.28], [-0.32, 0.33], [-0.2, 0.2], [-0.3, 0]], 0.03); countershade(dorsal, 0x45535f, 0x45535f); dorsal.rotateY(-Math.PI / 2); dorsal.translate(0, 0.24, 0.12); body.add(new THREE.Mesh(dorsal, finM));
  for (const s of [-1, 1]) { const f = finGeo([[0, 0], [0.12, -0.05], [0.3, -0.2], [0.1, -0.1], [0, -0.08]], 0.022); countershade(f, 0x4d5d6a, 0x9aa6ae, -0.3, 0.1); f.rotateX(-Math.PI / 2); f.rotateY(s > 0 ? 0.5 : Math.PI - 0.5); f.translate(s * 0.17, -0.13, 0.48); body.add(new THREE.Mesh(f, finM)); }
  const fl = finGeo([[0, 0.05], [0.42, -0.12], [0.36, -0.2], [0.05, -0.1], [0, -0.06], [-0.05, -0.1], [-0.36, -0.2], [-0.42, -0.12]], 0.025); countershade(fl, 0x4d5d6a, 0x4d5d6a); fl.rotateX(-Math.PI / 2); fl.translate(0, 0, Z0 + 0.04); body.add(new THREE.Mesh(fl, finM));
  // the lower jaw: hinged at the gape, so it can open... and keep opening
  const jaw = new THREE.Group(); jaw.position.set(0, JAW_Y, MOUTH_Z); body.add(jaw);
  const jg = bodyGeo(0, 0.48, 20, 16, s => { const k = 1 - s * 0.82; return { w: 0.075 * k + 0.008, h: 0.01, hb: 0.055 * k * (1 - s * 0.3) + 0.006, y: 0, sq: 2.3 }; });
  countershade(jg, 0xcfd6da, 0xe4e8ea); jaw.add(new THREE.Mesh(jg, mat));
  const gumM = new THREE.MeshStandardMaterial({ color: 0x3a0c14, roughness: 0.3, emissive: 0x120206 });
  const tongue = new THREE.Mesh(bodyGeo(0.02, 0.36, 10, 10, s => ({ w: 0.05 * (1 - s * 0.7), h: 0.012, hb: 0.004 })), gumM); tongue.position.y = 0.008; jaw.add(tongue);
  const palate = new THREE.Mesh(bodyGeo(MOUTH_Z, Z1 - 0.02, 12, 10, s => ({ w: 0.07 * (1 - s * 0.8) + 0.008, h: 0.004, hb: 0.012, y: JAW_Y + 0.006 })), gumM); body.add(palate);
  // teeth: uneven, crooked, curved, in two rows; they grow from small conical pegs into needles
  const toothM = toothMaterial();
  const upperAt = side => s => ({ p: V(side * (0.062 * (1 - s * 0.8) + 0.004), JAW_Y + 0.002, MOUTH_Z + 0.04 + s * 0.4), n: V(side * 0.15, -1, 0), t: V(-side * 0.4, 0, -0.5) });
  const lowerAt = side => s => ({ p: V(side * (0.066 * (1 - s * 0.8) + 0.004), 0.008, 0.04 + s * 0.4), n: V(side * 0.15, 1, 0), t: V(-side * 0.4, 0, -0.5) });
  const teeth = new THREE.Mesh(mergeAll([teethRow(16, upperAt(1), { r: 0.0045, len: 0.024, vary: 0.9, bend: 0.35 }), teethRow(16, upperAt(-1), { r: 0.0045, len: 0.024, vary: 0.9, bend: 0.35 })]), toothM);
  const jawTeeth = new THREE.Mesh(mergeAll([teethRow(18, lowerAt(1), { r: 0.0045, len: 0.03, vary: 1.0, bend: 0.3 }), teethRow(18, lowerAt(-1), { r: 0.0045, len: 0.03, vary: 1.0, bend: 0.3 })]), toothM);
  body.add(teeth); jaw.add(jawTeeth);
  // eyes: dark, wet, kind... then black, wider, and they never blink
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x1a1008, roughness: 0.04, metalness: 0.2, emissive: 0x000000 });
  const eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), eyeM); e.position.set(s * 0.16, 0.012, 0.7); e.scale.set(0.6, 1, 1.2); body.add(e); eyes.push(e); }
  return { grp, body, mat, jaw, teeth, jawTeeth, eyes, eyeM, pos: V(), dir: V(), u: mat.userData.u, toothU: toothM.userData.u };
})();
