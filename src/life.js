// Deep Light · the beautiful ones: jellyfish, fish schools, manta rays, and a whale far off.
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
export function resetJellies() { litCount = 0; jellies.forEach(j => { j.lit = false; j.target = 0; j.glow = 0; j.off.set(0, 0, 0); j.nextTouch = 0; j.cw = 0; j.sink = 0; }); }
export function ignite(i, onChime) {
  const j = jellies[i]; if (j.lit) return;
  j.lit = true; j.target = 1; j.glow = 1.6; litCount++;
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
    j.group.visible = t < T.LAND;
    j.group.position.copy(tC).add(j.off);
    // Clear the centre for the hunters without hiding the reef behind them.
    const part = smooth(T.COIL, T.KBODY + 1, t);
    if (part && t < T.LAND) {
      tB.subVectors(j.group.position, S.head);
      const across = tB.dot(S.rightFlat), ahead = tB.dot(S.fwdFlat);
      if (ahead > 0) j.group.position.addScaledVector(UP, part * 3.4 * (1 - smooth(0.6, 2.8, Math.abs(across))) * smooth(0, 1, ahead));
    }
    j.group.scale.setScalar(1 - 0.45 * j.cw); j.group.rotation.y += dt * 0.15;
    j.off.multiplyScalar(1 - Math.min(dt * 0.35, 1));
    for (let k = 0; t < T.FALL && k < touch.n; k++) {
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
    const vis = t < T.LAND;                       // left behind on the reef when you fall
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
  // eyes, set at the sides of the head behind the cephalic fins: they glow red (they are not supposed to)
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff2410 }), eyes = [];
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), lobeM); socket.scale.set(0.8, 0.7, 1); socket.position.set(s * 0.44, 0.05, 0.7); grp.add(socket);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), eyeM); e.position.set(s * 0.5, 0.06, 0.72); grp.add(e);
    const slit = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 8, 0, Math.PI * 2, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x080000 })); slit.scale.set(0.18, 1, 1); slit.position.copy(e.position); slit.rotation.y = s * Math.PI / 2; grp.add(slit);
    const glow = glowSprite(0xff1a08, 0.55, 0.7); glow.material.depthWrite = false; glow.position.set(s * 0.56, 0.06, 0.72); grp.add(glow); eyes.push(glow);
  }
  scene.add(grp);
  return { grp, u, eyes, eyeM, a: rand(0, 6.28), r: rand(10, 16), y: rand(5.5, 8.5), sp: rand(0.08, 0.13) * (Math.random() < .5 ? 1 : -1), ph: rand(0, 6), c: V() };
}
export const mantas = [makeManta(), makeManta(), makeManta()];
const passA = V(), passR = V();
let passSet = false;
export function resetMantas() { passSet = false; }
export function updateMantas(dt, t, now) {
  const panic = t > T.HEAVE ? 1 : 0;
  // the close pass: one manta leaves the others, glides in front of you at arm's length, slows,
  // tilts its head so you see its eye... it is red, and it is looking at you. Then it is gone.
  const pass = S.running ? smooth(T.MANTA, T.MANTA + 1.4, t) * (1 - smooth(T.MANTA_GONE - 1.2, T.MANTA_GONE + 0.6, t)) : 0;
  if (S.running && t > T.MANTA && !passSet) { passSet = true; passA.copy(S.fwdFlat); passR.copy(S.rightFlat); }
  if (t < T.MANTA) passSet = false;
  mantas.forEach((m, mi) => {
    m.u.uT.value += dt * (1 + panic * 1.6); m.a += m.sp * dt * (1 + panic * 2);
    m.c.lerp(tA.set(S.head.x, 0, S.head.z), Math.min(dt * 0.2, 1));
    const x = m.c.x + Math.cos(m.a) * m.r, z = m.c.z + Math.sin(m.a) * m.r, y = m.y + Math.sin(now * 0.3 + m.ph) * 0.6 + panic * smooth(T.HEAVE, T.HEAVE + 4, t) * 10;
    tA.set(x, y, z);
    const s = Math.sign(m.sp);
    let close = 0;
    if (mi === 0 && pass > 0) {
      // across your view from right to left, 2.2 m out, slowest right in front of you (a cubic glide)
      const u = clamp((t - T.MANTA) / (T.MANTA_GONE - T.MANTA), 0, 1) * 2 - 1, lat = 8.5 * u * u * u + 0.8 * u;
      tB.copy(S.head).addScaledVector(passA, 3.1).addScaledVector(passR, -lat); tB.y = S.head.y - 0.7 + 0.8 * u * u;
      tA.lerp(tB, pass);
      close = pass * (1 - Math.min(Math.abs(u) * 1.6, 1));
    }
    m.grp.position.lerp(tA, Math.min(dt * (2 + pass * 4), 1));
    if (mi === 0 && pass > 0.02) {
      // head toward travel (right to left), banking so its top and eye turn to face you as it passes
      m.grp.lookAt(tC.copy(m.grp.position).addScaledVector(passR, -1).addScaledVector(passA, -0.25 * close));
      m.grp.rotateZ(-0.22 * close); m.grp.rotateX(0.1 * close);
    } else { m.grp.lookAt(m.grp.position.x - Math.sin(m.a) * s, m.grp.position.y, m.grp.position.z + Math.cos(m.a) * s); m.grp.rotateZ(-0.25 * s); }
    // the eyes: a dim red ember far off; up close they flare
    const flare = mi === 0 ? 0.35 + 1.2 * close + 0.15 * Math.sin(now * 3) : 0.3;
    m.eyes.forEach(g => { g.material.opacity = 0.45 * flare; g.scale.setScalar(0.4 + 0.5 * flare); });
    m.grp.visible = t < T.LAND;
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

