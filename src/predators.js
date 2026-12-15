// Deep Light · the hunters: the goblin shark, the anglerfish and its lie.
import { THREE, scene, S, T, U, rand, smooth, clamp, once, steer, glowSprite, spawnBurst, buzz, lureLight, fillLight, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';
import { bodyGeo, bump, teethRow, finGeo, countershade, skinMat, mergeAll, DynTube, tentacleMat } from './anatomy.js';

// =====================================================================
// THE GOBLIN SHARK: seven metres, slack pale skin, a blade of a snout, and jaws that slingshot out of its head
// =====================================================================
export const pred = (() => {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); grp.visible = false; scene.add(grp);
  const Z0 = -3.6, Z1 = 3.4;
  const g = bodyGeo(Z0, Z1, 90, 36, s => {
    const z = Z0 + (Z1 - Z0) * s;
    const torso = Math.pow(Math.sin(Math.PI * clamp(s * 0.9 + 0.04, 0, 1)), 0.7);
    let w = 0.47 * torso, h = 0.52 * torso, hb = 0.6 * torso, y = 0;
    if (z > 2.0) { const k = smooth(2.0, 2.6, z), e = clamp((z - 2.4) / 1.0, 0, 1); w = THREE.MathUtils.lerp(w, 0.24 * (1 - e * e * 0.7) + 0.02, k); h = THREE.MathUtils.lerp(h, 0.09 * (1 - e * 0.6), k); hb = THREE.MathUtils.lerp(hb, 0.07 * (1 - e * 0.5), k); y = 0.18 * k; } // the flat snout
    if (z < -2.4) { const k = smooth(-2.4, -3.4, z); w *= 1 - 0.5 * k; }
    return { w: Math.max(w, 0.01), h: Math.max(h, 0.01), hb: Math.max(hb, 0.01), y, sq: 2.1 };
  });
  countershade(g, 0x8a6f78, 0xd8c4c4, -0.2, 0.35, (c, x, y, z) => { if (z > 0.9 && z < 1.7 && Math.abs(x) > 0.3 && Math.sin((z - 0.9) * 39) > 0.82 && y < 0.2 && y > -0.35) c.multiplyScalar(0.35); }); // five gill slits
  const mat = skinMat({ axis: 'x', zHead: Z1, zTail: Z0, amp: 0.32, waves: 0.75, detail: 1.6, relief: 0.025, rough: 0.5, scars: 0.7,
    extraFrag: 'diffuseColor.rgb *= 0.9 + 0.2 * smoothstep(0.4, 0.8, fbm(vOP.xz * 3.0));' });
  body.add(new THREE.Mesh(g, mat));
  const fin = (o, t, tx) => { const f = finGeo(o, t); countershade(f, 0x7a626a, 0x9a8088, -1, 1); tx(f); body.add(new THREE.Mesh(f, mat)); };
  fin([[0, 0], [-0.25, 0.42], [-0.5, 0.44], [-0.6, 0]], 0.05, f => { f.rotateY(-Math.PI / 2); f.translate(0, 0.5, -0.4); });             // first dorsal
  fin([[0, 0], [-0.2, 0.35], [-0.45, 0.36], [-0.55, 0]], 0.04, f => { f.rotateY(-Math.PI / 2); f.translate(0, 0.33, -1.6); });             // second dorsal
  for (const s of [-1, 1]) fin([[0, 0], [0.35, -0.15], [0.75, -0.7], [0.5, -0.65], [0.1, -0.25]], 0.05, f => { f.rotateX(-Math.PI / 2 + 0.5); f.rotateY(s > 0 ? -0.3 : Math.PI + 0.3); f.translate(s * 0.42, -0.4, 1.0); });
  fin([[0, 0.05], [-1.6, 0.6], [-1.85, 0.5], [-1.0, 0.0], [-1.2, -0.25], [-0.9, -0.3], [0.1, -0.15]], 0.05, f => { f.rotateY(-Math.PI / 2); f.translate(0, 0.0, Z0 + 0.35); });  // long caudal
  for (const s of [-1, 1]) fin([[0, 0], [0.2, -0.3], [-0.3, -0.35], [-0.35, 0]], 0.035, f => { f.rotateY(-Math.PI / 2); f.rotateZ(s * 0.5); f.translate(s * 0.15, -0.45, -1.2); });
  // tiny dead eyes
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 0.4, emissive: 0x060a0a });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), eyeM); e.position.set(s * 0.33, 0.22, 2.2); body.add(e); }
  // the jaws: a separate rig under the head. It shoots forward and down; the lower jaw drops open.
  const jaws = new THREE.Group(); jaws.position.set(0, -0.22, 1.85); body.add(jaws);
  const gumM = new THREE.MeshStandardMaterial({ color: 0x8a3c46, roughness: 0.3, emissive: 0x1a0406 });
  const arch = (w, d, h) => { const pts = []; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI; pts.push(V(Math.sin(a) * w, 0, Math.cos(a) * d)); } return new THREE.CatmullRomCurve3(pts); };
  const upperC = arch(0.36, 0.34), lowerC = arch(0.34, 0.32);
  const archGeo = (c, h) => { const g = new THREE.TubeGeometry(c, 32, h, 8, false); g.scale(1, 0.6, 1); return g; };
  const upper = new THREE.Group(); jaws.add(upper); upper.add(new THREE.Mesh(archGeo(upperC, 0.035), gumM));
  const lower = new THREE.Group(); lower.position.y = -0.04; jaws.add(lower); const lowerArch = new THREE.Mesh(archGeo(lowerC, 0.04), gumM); lowerArch.position.y = -0.03; lower.add(lowerArch);
  const toothM = new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.2, emissive: 0x15120c });
  const at = (c, dir) => s => { const p = c.getPointAt(s), tn = c.getTangentAt(s); return { p: p.clone().add(V(0, dir * 0.02, 0)), n: V(0, dir, 0).addScaledVector(p.clone().setY(0).normalize(), 0.25), t: p.clone().setY(0).negate().normalize() }; };
  upper.add(new THREE.Mesh(mergeAll([teethRow(26, at(upperC, -1), { r: 0.011, len: 0.15, vary: 0.8, bend: 0.45, skip: 0.1 }), teethRow(20, s => { const o = at(upperC, -1)(s); o.p.multiplyScalar(0.86); return o; }, { r: 0.01, len: 0.08, vary: 0.8, bend: 0.5 })]), toothM));
  lower.add(new THREE.Mesh(mergeAll([teethRow(26, at(lowerC, 1), { r: 0.011, len: 0.16, vary: 0.8, bend: 0.45, skip: 0.1 }), teethRow(20, s => { const o = at(lowerC, 1)(s); o.p.multiplyScalar(0.86); o.p.y -= 0.01; return o; }, { r: 0.01, len: 0.09, vary: 0.9, bend: 0.5 })]), toothM));
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: 0x1a0204, roughness: 0.6, side: THREE.BackSide }));
  throat.rotation.x = Math.PI / 2; throat.position.set(0, -0.04, -0.12); jaws.add(throat);
  // the jaws are not loose parts: wet membranes of pink skin stretch from each jaw back to the head and throat,
  // so when the jaws sling out you see the whole mouth unfold out of the face (rebuilt each frame, 2 x 17 x 3 rows)
  const memM = new THREE.MeshStandardMaterial({ color: 0x9a5a60, roughness: 0.4, emissive: 0x120204, side: THREE.DoubleSide });
  const mem = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3 * 3), 3)); const idx = [];
    for (let i = 0; i < n - 1; i++) for (let r = 0; r < 2; r++) { const a = r * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); } g.setIndex(idx); const m = new THREE.Mesh(g, memM); m.frustumCulled = false; body.add(m); return m; };
  const memU = mem(17), memL = mem(17);
  return { grp, body, mat, jaws, upper, lower, lowerArch, upperC, lowerC, memU, memL, pos: V(), dir: V(), u: mat.userData.u, phase: 0, circleC: V(), ang: 0, prev: V(), p0: V(), p1: V(), p2: V(), bite: V(), jaw: 0 };
})();
// skin from a jaw arch (in its group's frame) back to an anchor arch on the body: three rows, middle one sags
const _mp = V(), _mq = V();
function stretchMembrane(m, curve, grpObj, anchorZ, anchorY, anchorW, sag) {
  const pos = m.geometry.attributes.position, n = 17; grpObj.updateMatrix(); const M = grpObj.matrix.clone();
  for (let p = grpObj.parent; p && p !== pred.body; p = p.parent) { p.updateMatrix(); M.premultiply(p.matrix); }
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1); _mp.copy(curve.getPointAt(s)).applyMatrix4(M);
    const a = -Math.PI / 2 + s * Math.PI; _mq.set(Math.sin(a) * anchorW, anchorY, anchorZ + Math.cos(a) * 0.12);
    pos.setXYZ(i, _mp.x, _mp.y, _mp.z); pos.setXYZ(2 * n + i, _mq.x, _mq.y, _mq.z);
    pos.setXYZ(n + i, (_mp.x + _mq.x) * 0.5 * 0.92, (_mp.y + _mq.y) * 0.5 + sag, (_mp.z + _mq.z) * 0.5);
  }
  pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
}
export function updatePred(dt, t, now) {
  const vis = S.running && t > T.PRED && t < T.PRED_END;
  pred.grp.visible = vis; if (!vis) return;
  const P = pred, X = P.pos;
  // 1 · it appears twenty metres out at your height, and circles, closing in (the motion of the original dive)
  once('predIn', () => { P.ang = Math.atan2(-S.fwdFlat.z, -S.fwdFlat.x); X.set(S.head.x + Math.cos(P.ang) * 20, S.head.y - 0.3, S.head.z + Math.sin(P.ang) * 20); P.prev.copy(X); SND.groan(P.grp, 0.35, 1.4); });
  P.prev.copy(X);
  const turn = () => { P.dir.copy(S.fwdFlat); P.p0.copy(X); P.p2.copy(S.head).addScaledVector(S.fwdFlat, 11); P.p2.y = S.head.y - 0.1;
    P.p1.copy(P.p0).lerp(P.p2, 0.5).addScaledVector(tB.subVectors(P.p0, S.head).setY(0).normalize(), 6); };
  if (t >= T.P_CHARGE) once('predTurn', turn);                 // also when jumping straight to the charge
  let swim = 7, face = false, thrash = 0, jaw = 0;
  if (t < T.P_SWING) {
    P.ang += dt * 0.5; const r = 20 - 13 * smooth(T.PRED, T.P_SWING, t);
    X.set(S.head.x + Math.cos(P.ang) * r, S.head.y - 0.3 + Math.sin(now * 0.7) * 0.25, S.head.z + Math.sin(P.ang) * r);
    if (t > T.PRED + 1) once('predCircle', () => SND.whoosh(P.grp, 0.5, 1.6));
  } else if (t < T.P_CHARGE) {
    // 2 · it swings wide and lines up in front of you, wherever you are looking
    once('predTurn', turn);
    const u = smooth(T.P_SWING, T.P_CHARGE, t), k = 1 - u;
    steer(P.dir, 1.4, dt); P.p2.copy(S.head).addScaledVector(P.dir, 11); P.p2.y = S.head.y - 0.1;
    X.set(0, 0, 0).addScaledVector(P.p0, k * k).addScaledVector(P.p1, 2 * k * u).addScaledVector(P.p2, u * u);
  } else if (t < T.P_BITE) {
    // 3 · CHARGE: straight at your face, accelerating the whole way; you cannot turn away from it
    once('predCharge', () => { SND.silence(0.5, 0.1); SND.noiseHit({ dur: 1.2, f: 250, f2: 1800, q: 0.8, vol: 0.8, at: P.grp }); SND.braam(0.8); SND.roar(P.grp, 0.7, 1.3, 1.2); buzz(0.5, 300); });
    const u = (t - T.P_CHARGE) / (T.P_BITE - T.P_CHARGE), e = u * u * u;
    steer(P.dir, 3.5, dt); P.p2.copy(S.head).addScaledVector(P.dir, 11); P.p2.y = S.head.y - 0.1;
    tB.copy(S.head).addScaledVector(P.dir, 3.5); tB.y = S.head.y - 0.55;
    X.copy(P.p2).lerp(tB, e); swim = 20; face = true;
    jaw = smooth(T.P_BITE - 0.5, T.P_BITE - 0.05, t);
  } else if (t < T.P_FLEE) {
    // 4 · at your face: it thrashes, head whipping side to side, jaws slinging out and snapping, again, again
    steer(P.dir, 3.5, dt); const k = (t - T.P_BITE) / (T.P_FLEE - T.P_BITE);
    tB.copy(S.head).addScaledVector(P.dir, 3.5 - 0.3 * Math.abs(Math.sin(k * Math.PI * 3))); tB.y = S.head.y - 0.55 + Math.sin(now * 23) * 0.05;
    tB.addScaledVector(S.rightFlat, Math.sin(now * 17) * 0.18);
    X.lerp(tB, Math.min(dt * 14, 1)); swim = 26; face = true; thrash = 1 - smooth(T.P_FLEE - 0.2, T.P_FLEE, t);
    jaw = Math.pow(0.5 + 0.5 * Math.cos(k * Math.PI * 6), 0.6);
    for (let n = 0; n < 3; n++) if (k > (n * 2 + 1) / 6) once('predSnap' + n, () => {
      SND.thump(70 - n * 8, 1, 0.3); SND.noiseHit({ dur: 0.12, f: 2600, q: 2, vol: 0.95, at: P.grp }); buzz(1, 220); S.flash = 0.6 + n * 0.2;
      tA.copy(S.head).addScaledVector(P.dir, 0.9); spawnBurst(tA, 0xdff6ff, 90, 1.5, 0.05, 1.8, 0.8);
    });
  } else {
    // 5 · it rips away over your head and is gone into the blue behind you
    once('predGone', () => { P.bite.copy(X); SND.whoosh(P.grp, 1, 1.4); SND.subBoom(0.5); });
    const u = smooth(T.P_FLEE, T.PRED_END - 0.2, t);
    tB.copy(S.head).addScaledVector(P.dir, -12).add(tC.set(0, 4.5, 0));
    X.copy(P.bite).lerp(tB, u); X.y += Math.sin(u * Math.PI) * 1.6; swim = 12;
  }
  P.grp.position.copy(X);
  tB.subVectors(X, P.prev);
  if (face) P.grp.lookAt(tC.copy(S.head).setY(S.head.y + 0.25)); else if (tB.lengthSq() > 1e-6) P.grp.lookAt(tC.copy(X).add(tB));
  P.body.rotation.set(-jaw * 0.18 + thrash * 0.06 * Math.sin(now * 11), thrash * 0.16 * Math.sin(now * 19), thrash * 0.14 * Math.sin(now * 13));
  P.phase += dt * swim; P.u.uSwim.value = P.phase; P.u.uAmp.value = face ? 0.12 + thrash * 0.18 : 0.26;
  // the jaws sling out of the head and down; the lower jaw drops
  P.jaws.position.set(0, -0.22 - jaw * 0.3, 1.85 + jaw * 0.95);
  P.jaws.rotation.x = jaw * 0.25;
  P.lower.rotation.x = jaw * 1.0;
  stretchMembrane(P.memU, P.upperC, P.upper, 1.55, -0.16, 0.3, 0.02);
  stretchMembrane(P.memL, P.lowerC, P.lowerArch, 1.25, -0.42, 0.3, -0.05 - jaw * 0.08);
}

// =====================================================================
// THE ANGLERFISH: the warm light up ahead is not the surface. It is bait on a rod grown out of a face.
// =====================================================================
export const angler = (() => {
  const S0 = 1.5, grp = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(S0); grp.add(inner); grp.visible = false; scene.add(grp);
  const Z0 = -1.6, Z1 = 0.95;
  const g = bodyGeo(Z0, Z1, 60, 34, s => {
    const z = Z0 + (Z1 - Z0) * s;
    const headK = smooth(-0.6, 0.3, z), tailK = smooth(-0.4, -1.5, z);
    let w = 0.9 * headK * (1 - 0.2 * smooth(0.5, 0.95, z)) + 0.15 * (1 - tailK) * (1 - headK) + 0.04;
    let h = 0.66 * headK + 0.28 * (1 - headK) * (1 - tailK * 0.8) + 0.03;
    const front = smooth(0.62, 0.95, z); w *= 1 - front * 0.45; h *= 1 - front * 0.75;
    // the front of the head is only the skull and upper jaw: below it is the open cavern and the hinged lower jaw
    const skull = smooth(-0.15, 0.45, z);
    return { w, h: h * 0.9, hb: h * 0.85 * (1 - skull * 0.88) + 0.02, y: 0.05 * headK + 0.06 * skull, sq: 2.0 };
  });
  countershade(g, 0x0c0908, 0x1a1311, -0.5, 0.5);
  const mat = skinMat({ axis: 'x', zHead: Z1, zTail: Z0, amp: 0.05, waves: 0.6, detail: 4, relief: 0.07, rough: 0.42,
    extraFrag: 'diffuseColor.rgb *= 0.75 + 0.5 * smoothstep(0.3, 0.7, vnoise(vOP.xy * 18.0 + vOP.z * 9.0));' });
  mat.side = THREE.DoubleSide;   // the skull is an open shell over the mouth: its underside is the roof of the mouth
  inner.add(new THREE.Mesh(g, mat));
  // mouth: a dark cavern; upper jaw fixed, lower jaw hinged far back and jutting past the upper
  // inside: a wet throat cavern (seen only from the front, through the gape), ridged with gill arches
  const mouthM = new THREE.MeshStandardMaterial({ color: 0x3a0a10, roughness: 0.35, emissive: 0x0c0204, side: THREE.BackSide });
  const cavG = new THREE.SphereGeometry(0.6, 32, 20); { const p = cavG.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), r = 1 + 0.06 * Math.sin(z * 30); p.setX(i, p.getX(i) * r); p.setY(i, p.getY(i) * r); } cavG.computeVertexNormals(); }
  const cav = new THREE.Mesh(cavG, mouthM); cav.scale.set(1.15, 0.62, 1.05); cav.position.set(0, -0.22, 0.15); inner.add(cav);
  const lower = new THREE.Group(); lower.position.set(0, -0.15, -0.05); inner.add(lower);
  const lg = bodyGeo(0, 1.12, 24, 24, s => { const k = 1 - Math.pow(s, 2.2) * 0.35; return { w: 0.72 * k, h: 0.06, hb: 0.38 * (1 - s * 0.5), y: 0, sq: 2.3 }; });
  countershade(lg, 0x0c0908, 0x241614); lower.add(new THREE.Mesh(lg, mat));
  const lipC = (w, z0, z1, y) => { const pts = []; for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + i / 20 * Math.PI; pts.push(V(Math.sin(a) * w, y, z0 + Math.cos(a) * (z1 - z0))); } return new THREE.CatmullRomCurve3(pts); };
  const upC = lipC(0.66, 0.2, 0.98, -0.1), loC = lipC(0.7, 0.25, 1.12, 0.02);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe8f4ff, roughness: 0.1, transmission: 0.0, transparent: true, opacity: 0.88, emissive: 0x1a2830, clearcoat: 1 });
  const at = (c, dir) => s => { const p = c.getPointAt(s); return { p, n: V(0, dir, 0).addScaledVector(p.clone().setY(0).normalize(), 0.35), t: p.clone().setY(0).negate().normalize() }; };
  inner.add(new THREE.Mesh(teethRow(30, at(upC, -1), { r: 0.018, len: 0.3, vary: 1.2, bend: 0.55, skip: 0.15 }), glass));
  lower.add(new THREE.Mesh(teethRow(34, at(loC, 1), { r: 0.02, len: 0.38, vary: 1.2, bend: 0.6, skip: 0.12 }), glass));
  lower.add(new THREE.Mesh(teethRow(20, s => { const o = at(loC, 1)(s); o.p.multiplyScalar(0.8); return o; }, { r: 0.012, len: 0.2, vary: 1.0, bend: 0.8 }), glass));
  // small, milky, dead eyes, set high
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x9aa4a0, roughness: 0.15, emissive: 0x101410 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), eyeM); e.position.set(s * 0.42, 0.55, 0.42); inner.add(e); }
  // fins: ragged, translucent
  const finM = new THREE.MeshStandardMaterial({ color: 0x3a2a26, roughness: 0.7, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(finGeo([[0, 0], [0.3, 0.1], [0.42, -0.05], [0.38, -0.25], [0.2, -0.3], [0, -0.15]], 0.02), finM); f.position.set(s * 0.6, -0.15, -0.35); f.rotation.y = s > 0 ? -0.6 : Math.PI + 0.6; inner.add(f); }
  const tail = new THREE.Mesh(finGeo([[0, 0.05], [-0.45, 0.32], [-0.55, 0], [-0.45, -0.3], [0, -0.05]], 0.02), finM); tail.rotation.y = -Math.PI / 2; tail.position.z = Z0 + 0.05; inner.add(tail);
  // the illicium: a rod grown from its skull, tapered and curving over the face; the esca at the tip is the light
  const rodPts = [V(0, 0.72, 0.1), V(0, 1.15, 0.35), V(0, 1.25, 0.85), V(0, 1.0, 1.35), V(0, 0.75, 1.5)];
  const rodC = new THREE.CatmullRomCurve3(rodPts), rodG = (() => { const parts = []; const tube = new THREE.TubeGeometry(rodC, 40, 0.025, 8, false), p = tube.attributes.position;
    const tmp = V(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 9) / 40, c = rodC.getPointAt(Math.min(k, 1)); tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).multiplyScalar(1 - k * 0.65).add(c); p.setXYZ(i, tmp.x, tmp.y, tmp.z); }
    tube.computeVertexNormals(); return tube; })();
  inner.add(new THREE.Mesh(rodG, new THREE.MeshStandardMaterial({ color: 0x2a1d1a, roughness: 0.6 })));
  const esca = new THREE.Group(); esca.position.copy(rodPts[4]); inner.add(esca);
  esca.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff6dc })));
  const fil = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0xbfffe6 })); fil.position.y = -0.1; fil.rotation.x = Math.PI; esca.add(fil);
  const halo = glowSprite(0xfff2d6, 2.2, 1.0); esca.add(halo);
  const halo2 = glowSprite(0xfff8e8, 9, 0.35); esca.add(halo2);
  // cheeks: skin stretched between upper and lower lip at the corners of the mouth (rebuilt as the jaw drops)
  const cheekM = new THREE.MeshStandardMaterial({ color: 0x2a1614, roughness: 0.55, side: THREE.DoubleSide });
  const NC = 10, cheekG = new THREE.BufferGeometry(); cheekG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * NC * 3 * 3), 3));
  { const idx = []; for (let side = 0; side < 2; side++) for (let i = 0; i < NC - 1; i++) for (let r = 0; r < 2; r++) { const a = side * NC * 3 + r * NC + i, b = a + 1, c = a + NC, d = c + 1; idx.push(a, c, b, b, c, d); } cheekG.setIndex(idx); }
  const cheeks = new THREE.Mesh(cheekG, cheekM); cheeks.frustumCulled = false; inner.add(cheeks);
  return { grp, inner, lower, esca, halo, halo2, upC, loC, cheeks, u: mat.userData.u, pos: V(), dir: V(), start: V(), anchor: V(), anchorY: 0 };
})();
export function updateAngler(dt, t, now) {
  const vis = S.running && t > T.LURE && t < T.LAND;
  angler.grp.visible = vis; if (!vis) return;
  const A = angler;
  // the motion of the original dive: it hangs in front of you in the dark and follows your gaze; you only see the light
  once('lureIn', () => { A.dir.copy(S.fwdFlat); A.anchor.copy(S.head); A.anchorY = S.head.y; SND.radioStatic(0.4, 0.4); SND.thump(40, 0.6, 1.5); });
  const lunge = smooth(T.ANG_LUNGE, T.ANG_SNAP, t), after = smooth(T.ANG_SNAP + 0.1, T.ANG_SNAP + 1.4, t);
  steer(A.dir, t < T.ANG_LUNGE ? 0.9 : 3.5, dt);
  if (t < T.FALL) { A.anchor.lerp(tA.set(S.head.x, S.head.y, S.head.z), Math.min(dt * 2, 1)); A.anchorY = A.anchor.y; }   // once you fall, it stays where it was
  // creeps from 12 m to 4.4 m (the lure hangs a little over 2 m in front of its mouth), then the lunge: right into your face
  const dist = 12 - 7.6 * smooth(T.LURE + 0.6, T.ANG_REVEAL, t) - 2.3 * lunge + 1.2 * after;
  const shake = lunge * (1 - smooth(T.ANG_SNAP, T.ANG_SNAP + 0.5, t));
  A.pos.copy(A.anchor).addScaledVector(A.dir, dist);
  A.pos.y = A.anchorY - 0.45 + 0.15 * lunge;
  A.pos.add(tC.set(Math.sin(now * 0.9) * 0.2 * (1 - lunge), Math.sin(now * 1.3) * 0.12, 0));
  A.pos.addScaledVector(S.rightFlat, Math.sin(now * 21) * 0.1 * shake).add(tD.set(0, Math.sin(now * 17) * 0.06 * shake, 0));
  A.grp.position.copy(A.pos);
  A.grp.lookAt(tC.set(A.anchor.x, A.pos.y, A.anchor.z));
  A.inner.rotation.set(-0.25 * lunge * (1 - after) + 0.05 * Math.sin(now * 13) * shake, 0.22 * Math.sin(now * 19) * shake, 0.15 * Math.sin(now * 11) * shake);
  A.u.uSwim.value += dt * (2 + lunge * 12);
  // the jaw: shut in the dark; it eases open once you can see it; at the lunge it gapes as wide as it goes, then SNAPS
  const snapped = t > T.ANG_SNAP ? smooth(T.ANG_SNAP, T.ANG_SNAP + 0.07, t) : 0;
  const gape = (smooth(T.ANG_REVEAL, T.ANG_REVEAL + 1.2, t) * 0.4 + lunge * 0.75) * (1 - snapped * 0.92) + snapped * after * 0.35;
  A.lower.rotation.x = gape + Math.sin(now * 2) * 0.02;
  { A.lower.updateMatrix(); const pos = A.cheeks.geometry.attributes.position, NC = 10;
    for (let side = 0; side < 2; side++) for (let i = 0; i < NC; i++) {
      const s = side ? 1 - i / (NC - 1) * 0.34 : i / (NC - 1) * 0.34, o = side * NC * 3;
      tA.copy(A.upC.getPointAt(s)); tB.copy(A.loC.getPointAt(s)).applyMatrix4(A.lower.matrix);
      tC.lerpVectors(tA, tB, 0.5); tC.x *= 0.86; tC.z -= 0.04;            // the skin sags inward between the jaws
      pos.setXYZ(o + i, tA.x, tA.y, tA.z); pos.setXYZ(o + NC + i, tC.x, tC.y, tC.z); pos.setXYZ(o + 2 * NC + i, tB.x, tB.y, tB.z);
    }
    pos.needsUpdate = true; A.cheeks.geometry.computeVertexNormals(); }
  // the lure: warm and steady (like a rescue lamp), then a slow lure-like sway; it pulses as it lunges
  const sway = smooth(T.LURE_NEAR, T.ANG_REVEAL, t);
  A.esca.position.x = Math.sin(now * 2.2) * 0.08 * sway; A.esca.position.y = 0.75 + Math.sin(now * 1.7) * 0.05 * sway;
  const near = smooth(T.LURE, T.ANG_REVEAL, t), dark = smooth(T.FALL + 0.6, T.LAND - 1, t);
  A.halo.material.opacity = 0.9 * (1 - dark * 0.7); A.halo2.material.opacity = 0.35 * (1 - near * 0.6);
  A.halo2.scale.setScalar(9 * (1 - near * 0.5));
  A.esca.getWorldPosition(lureLight.position); lureLight.color.setHex(0xfff0d0);
  // the light pulses faster and faster as it comes for you
  lureLight.intensity = (3 + 5 * smooth(T.LURE_NEAR, T.ANG_REVEAL, t)) * (1 - dark * 0.9) * (0.9 + 0.1 * Math.sin(now * (9 + 30 * lunge))); lureLight.distance = 9;
  if (t > T.LURE_NEAR) once('lureHum', () => { SND.noiseHit({ dur: 2.5, f: 180, f2: 120, q: 8, vol: 0.25, at: A.esca }); });
  if (t > T.ANG_REVEAL) once('angOpen', () => { SND.jawCreak(A.grp, 0.5); SND.groan(A.grp, 0.5, 1.6); });
  if (t > T.ANG_LUNGE) once('angLunge', () => { SND.silence(0.3, 0.05); SND.roar(A.grp, 1, 1.2, 1.0); SND.braam(0.7); buzz(0.9, 300); });
  if (t > T.ANG_SNAP) once('angSnap', () => { SND.thump(85, 1, 0.25); SND.noiseHit({ dur: 0.16, f: 2600, q: 2, vol: 1, at: A.grp }); buzz(1, 200); S.flash = 0.9;
    tA.copy(S.head).addScaledVector(A.dir, 0.8); spawnBurst(tA, 0xfff0d0, 110, 1.6, 0.05, 1.6, 0.6); });
}
