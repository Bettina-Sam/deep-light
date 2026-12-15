// Deep Light · the hunters: the other diver (and what takes them), the goblin shark, the anglerfish and its lie.
import { THREE, scene, S, T, U, rand, smooth, clamp, once, steer, glowSprite, spawnBurst, buzz, lureLight, fillLight, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';
import { bodyGeo, bump, teethRow, finGeo, countershade, skinMat, mergeAll, DynTube, tentacleMat } from './anatomy.js';

// =====================================================================
// THE OTHER DIVER: someone else came down here. They wave. Then the sand takes them.
// =====================================================================
export const diver = (() => {
  const grp = new THREE.Group(), root = new THREE.Group(); grp.add(root); grp.visible = false; scene.add(grp);
  const suit = new THREE.MeshStandardMaterial({ color: 0x1b2328, roughness: 0.7 }), trim = new THREE.MeshStandardMaterial({ color: 0xd8a020, roughness: 0.5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a9aa4, roughness: 0.25, metalness: 0.8 });
  const limb = (len, r0, r1) => { const g = bodyGeo(-len, 0, 10, 10, s => ({ w: r1 + (r0 - r1) * s + 0.006 * bump(s, 0.3, 0.9), h: r1 + (r0 - r1) * s })); g.rotateX(-Math.PI / 2); return g; }; // hangs along -y from its joint
  const torso = new THREE.Mesh(bodyGeo(-0.3, 0.3, 14, 16, s => ({ w: 0.17 + 0.03 * bump(s, 0.5, 1), h: 0.12 + 0.01 * bump(s, 0.4, 1), sq: 2.6 })).rotateX(-Math.PI / 2), suit); root.add(torso);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 6, 24), trim); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1.1, 0.75, 1); stripe.position.y = 0.12; root.add(stripe);
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 16), metal); tank.position.set(0, 0.04, -0.2); root.add(tank);
  const head = new THREE.Group(); head.position.y = 0.42; root.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), suit));
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 12, -0.9, 1.8, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: 0x9fdcff, roughness: 0.05, metalness: 0.3, emissive: 0x0d3040, transparent: true, opacity: 0.85 }));
  mask.position.z = 0.04; head.add(mask);
  const lamp = glowSprite(0xfff2d0, 0.35, 0.9); lamp.position.set(0, 0.07, 0.11); head.add(lamp);
  const joints = {};
  const arm = side => {
    const sh = new THREE.Group(); sh.position.set(side * 0.2, 0.22, 0); root.add(sh);
    sh.add(new THREE.Mesh(limb(0.28, 0.055, 0.045), suit));
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el); el.add(new THREE.Mesh(limb(0.26, 0.045, 0.035), suit));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), suit); hand.scale.set(0.8, 1.3, 0.5); hand.position.y = -0.3; el.add(hand);
    return { sh, el };
  };
  const leg = side => {
    const hip = new THREE.Group(); hip.position.set(side * 0.09, -0.3, 0); root.add(hip);
    hip.add(new THREE.Mesh(limb(0.42, 0.075, 0.055), suit));
    const kn = new THREE.Group(); kn.position.y = -0.42; hip.add(kn); kn.add(new THREE.Mesh(limb(0.4, 0.055, 0.04), suit));
    const fin = new THREE.Mesh(finGeo([[-0.07, 0], [0.07, 0], [0.1, -0.5], [0, -0.46], [-0.1, -0.5]], 0.012), trim); fin.position.set(0, -0.42, 0.03); fin.rotation.x = -0.25; kn.add(fin);
    return { hip, kn, ankle: fin };
  };
  joints.armL = arm(-1); joints.armR = arm(1); joints.legL = leg(-1); joints.legR = leg(1);
  // the green glow stick clipped to the vest: how you see them at all
  const stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.11, 4, 8), new THREE.MeshBasicMaterial({ color: 0x8dff9a }));
  const stickGlow = glowSprite(0x6dff8a, 0.9, 0.9); stick.add(stickGlow); stick.position.set(0.1, 0.15, 0.13); root.add(stick);
  // what takes them: a tentacle out of the sand
  const grab = new DynTube(60, 10, tentacleMat(0x4a3a32, 0xb8a090)); grab.m.visible = false; scene.add(grab.m);
  return { grp, root, head, joints, stick, stickGlow, grab, pos: V(), from: V(), sandAt: V(), stickPos: V(), stickVel: V(), dragDir: V() };
})();
export function resetDiver() { diver.root.add(diver.stick); diver.stick.position.set(0.1, 0.15, 0.13); diver.stick.rotation.set(0, 0, 0); diver.grp.visible = false; diver.grab.m.visible = false; diver.stickOff = false; }
export function updateDiver(dt, t, now) {
  const d0 = t - T.DIVER, vis = S.running && d0 > 0 && t < T.DIVER_GONE + 12;
  diver.grp.visible = vis && t < T.DIVER_GONE; if (!vis) { diver.grab.m.visible = false; return; }
  const J = diver.joints;
  once('diverIn', () => {   // off to one side ahead, drifting in from the blue
    tA.copy(S.fwdFlat).applyAxisAngle(UP, (Math.random() < 0.5 ? 1 : -1) * 0.55);
    diver.pos.copy(S.head).addScaledVector(tA, 9.5); diver.pos.y = 2.6;
    diver.from.copy(diver.pos).addScaledVector(tA, 6); diver.dragDir.copy(tA);
    SND.radioStatic(0.5, 0.35);
  });
  const yank = t - T.DIVER_YANK, arrive = smooth(0, 3, d0);
  if (yank < 0) {
    // treading water: scissor kicks, sculling hands; the right arm waves at you
    tA.lerpVectors(diver.from, diver.pos, arrive); tA.y += Math.sin(now * 1.1) * 0.08;
    diver.grp.position.copy(tA); diver.grp.lookAt(tB.set(S.head.x, diver.grp.position.y, S.head.z));
    diver.root.rotation.set(0.15, 0, Math.sin(now * 0.7) * 0.05);
    const k = Math.sin(now * 3.2) * 0.35; J.legL.hip.rotation.x = k; J.legR.hip.rotation.x = -k; J.legL.kn.rotation.x = 0.3 + k * 0.3; J.legR.kn.rotation.x = 0.3 - k * 0.3;
    J.armL.sh.rotation.set(0.2, 0, -0.5 + Math.sin(now * 2) * 0.15); J.armL.el.rotation.x = -0.4;
    const wave = smooth(1.5, 2.2, d0) * (1 - smooth(4.0, 4.6, d0));
    J.armR.sh.rotation.set(0.2 - wave * 0.3, 0, 0.5 + wave * 2.1 + Math.sin(now * 2) * 0.1); J.armR.el.rotation.set(-0.4, 0, wave * Math.sin(now * 7) * 0.5);
    if (d0 > 1.5) once('diverWave', () => SND.radioStatic(0.3, 0.3));
    diver.sandAt.copy(diver.grp.position).addScaledVector(diver.dragDir, 3.5); diver.sandAt.y = 0;
  } else {
    // something grabs the ankle from under the sand and pulls them down into it, feet first
    once('diverYank', () => { SND.diverScream(diver.grp); SND.noiseHit({ dur: 0.6, f: 300, f2: 80, q: 1, vol: 0.8, at: diver.grp }); spawnBurst(diver.sandAt, 0xa8b8a8, 90, 1.4, 0.07, 2.4, 0.8); buzz(0.4, 150); });
    const pull = smooth(0.35, 2.6, yank);
    tA.copy(diver.pos).lerp(tB.copy(diver.sandAt).setY(-1.4), pull * pull);
    tA.y += (1 - pull) * Math.sin(yank * 9) * 0.05;
    diver.grp.position.copy(tA);
    diver.root.rotation.set(0.15 + pull * 1.9, 0, Math.sin(yank * 5) * 0.3 * (1 - pull));          // tipped feet-first
    const fl = Math.sin(yank * 13), fl2 = Math.cos(yank * 11);                                    // flailing, reaching back toward you
    J.armL.sh.rotation.set(-1.6 + fl * 0.6, 0, -0.6 - fl2 * 0.4); J.armR.sh.rotation.set(-1.7 - fl2 * 0.5, 0, 0.6 + fl * 0.4);
    J.armL.el.rotation.x = -0.3 + fl * 0.4; J.armR.el.rotation.x = -0.2 - fl2 * 0.4;
    J.legL.hip.rotation.x = fl * 0.6; J.legR.hip.rotation.x = 0.4; J.legL.kn.rotation.x = 0.5;
    if (Math.random() < dt * 10) spawnBurst(diver.head.getWorldPosition(tC), 0xd8f4ff, 10, 0.3, 0.03, 1.5, 1.5);
    if (yank > 0.6) once('stickOff', () => { diver.stick.getWorldPosition(diver.stickPos); scene.attach(diver.stick); diver.stickOff = true; diver.stickVel.set(rand(-0.4, 0.4), 0.6, rand(-0.4, 0.4)); });
    if (yank > 2.4) once('diverGone', () => { spawnBurst(diver.sandAt, 0x9aaa9a, 70, 1.0, 0.08, 3, 0.6); SND.thump(40, 0.6, 0.5); });
  }
  // the tentacle: from the sand to the ankle
  const g = diver.grab, gv = yank > -0.5 && yank < 3.2;
  g.m.visible = gv && diver.grp.visible;
  if (g.m.visible) {
    J.legR.ankle.getWorldPosition(tC); const reach = smooth(-0.5, 0.3, yank);
    for (let i = 0; i <= g.nSeg; i++) {
      const s = i / g.nSeg; g.pts[i].lerpVectors(diver.sandAt, tC, s * reach); g.pts[i].y += Math.sin(s * Math.PI) * 0.6 * reach;
      g.pts[i].x += Math.sin(now * 3 + s * 7) * 0.08 * s; if (s * reach > 0.92) { const a = (s - 0.92) / 0.08 * 9; g.pts[i].add(tD.set(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07)); }
    }
    g.update(s => 0.13 * Math.pow(1 - s * 0.88, 1.2) + 0.008);
  }
  // the glow stick: drifts down and lies on the sand, still glowing (a little light where they were)
  if (diver.stickOff) {
    diver.stickVel.y -= dt * 0.35; diver.stickVel.multiplyScalar(1 - dt * 0.8);
    diver.stick.position.addScaledVector(diver.stickVel, dt); if (diver.stick.position.y < 0.06) { diver.stick.position.y = 0.06; diver.stickVel.set(0, 0, 0); diver.stick.rotation.set(Math.PI / 2, 0, 0.6); }
    diver.stick.rotation.z += dt * 2 * diver.stickVel.length();
    diver.stick.visible = t < T.HEAVE;
  }
  diver.stick.getWorldPosition(fillLight.position); fillLight.color.setHex(0x6dff8a); fillLight.intensity = t < T.PARASITE ? 1.2 * smooth(0, 1, d0) : 0;
}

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
  return { grp, body, mat, jaws, upper, lower, lowerArch, upperC, lowerC, memU, memL, pos: V(), dir: V(), u: mat.userData.u, phase: 0, circleC: V(), ang: 0 };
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
  const p0 = t - T.PRED, vis = S.running && p0 > 0 && t < T.PRED_END;
  pred.grp.visible = vis; if (!vis) return;
  const P = pred;
  once('predIn', () => {          // first seen crossing far off, at the edge of the blue, across your view
    P.pos.copy(S.head).addScaledVector(S.fwdFlat, 22).addScaledVector(S.rightFlat, -16); P.pos.y = 3.5;
    P.dir.copy(S.rightFlat); SND.groan(P.grp, 0.35, 1.4);
  });
  let speed = 3.2, target = null, turn = 1.2;
  if (t < T.P_CIRCLE) { target = tA.copy(P.pos).addScaledVector(P.dir, 5); target.y = 3.2; }
  else if (t < T.P_CHARGE) {
    once('predCircle', () => { P.circleC.copy(S.head).setY(0); P.ang = Math.atan2(P.pos.x - S.head.x, P.pos.z - S.head.z); SND.whoosh(P.grp, 0.5, 1.6); });
    // circles you at eight metres, passing through your line of sight
    // the orbit is phased to your gaze so that, wherever you face, it swings round in front of you as it turns to charge
    const want = Math.atan2(S.fwdFlat.x, S.fwdFlat.z) - (T.P_CHARGE - t) * 0.42;
    let dA = want - P.ang; dA = Math.atan2(Math.sin(dA), Math.cos(dA)); P.ang += dt * 0.42 + dA * Math.min(dt * 0.8, 1);
    const R = 8 - smooth(T.P_CIRCLE, T.P_CHARGE, t) * 2;
    target = tA.set(S.head.x + Math.sin(P.ang) * R, 2.2, S.head.z + Math.cos(P.ang) * R); speed = 4;
  } else if (t < T.P_FLEE) {
    once('predCharge', () => { SND.silence(0.6, 0.15); SND.roar(P.grp, 0.6, 1.3, 1.2); buzz(0.5, 300); });
    target = tA.copy(S.head); target.y -= 0.25; speed = 9; turn = 4;
  } else {
    once('predFlee', () => { SND.whoosh(P.grp, 0.9, 1.4); SND.subBoom(0.5); S.shake = 0.6; });
    // it senses what is under the sand, and bolts: down, banking, gone
    target = tA.copy(P.pos).addScaledVector(P.dir, 4).add(tB.copy(S.head).sub(P.pos).setY(0).normalize().multiplyScalar(-6)); target.y = 9; speed = 11; turn = 2.6;
  }
  tB.copy(target).sub(P.pos).normalize(); P.dir.lerp(tB, Math.min(dt * turn, 1)).normalize();
  P.pos.addScaledVector(P.dir, speed * dt);
  // never into your face: the bite happens at arm's length
  const dh = P.pos.distanceTo(S.head), snout = 3.3;
  if (t < T.P_FLEE && dh < snout + 1.0) P.pos.addScaledVector(tC.copy(P.pos).sub(S.head).normalize(), snout + 1.0 - dh);
  P.grp.position.copy(P.pos); P.grp.lookAt(tC.copy(P.pos).add(P.dir));
  P.body.rotation.z = THREE.MathUtils.lerp(P.body.rotation.z, clamp(-tB.cross(P.dir).y * 4, -0.6, 0.6), Math.min(dt * 2, 1));
  P.phase += dt * (2.2 + speed * 0.55); P.u.uSwim.value = P.phase; P.u.uAmp.value = 0.22 + speed * 0.018;
  // the jaw: slung forward and down, the lower jaw drops, snaps shut
  const bite = smooth(T.P_BITE - 0.7, T.P_BITE - 0.1, t) * (1 - smooth(T.P_BITE + 0.15, T.P_BITE + 0.9, t));
  const snap = t > T.P_BITE ? smooth(T.P_BITE, T.P_BITE + 0.12, t) : 0;
  P.jaws.position.set(0, -0.22 - bite * 0.3, 1.85 + bite * 0.95);
  P.jaws.rotation.x = bite * 0.25;
  P.lower.rotation.x = bite * 0.95 * (1 - snap * 0.9);
  stretchMembrane(P.memU, P.upperC, P.upper, 1.55, -0.16, 0.3, 0.02);
  stretchMembrane(P.memL, P.lowerC, P.lowerArch, 1.25, -0.42, 0.3, -0.05 - bite * 0.08);
  if (t > T.P_BITE) once('predSnap', () => { SND.thump(70, 1, 0.3); SND.noiseHit({ dur: 0.12, f: 2500, q: 2, vol: 0.9, at: P.grp }); buzz(1, 200); S.flash = 0.5; });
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
  countershade(g, 0x1c1512, 0x2c201c, -0.5, 0.5);
  const mat = skinMat({ axis: 'x', zHead: Z1, zTail: Z0, amp: 0.05, waves: 0.6, detail: 4, relief: 0.05, rough: 0.8,
    extraFrag: 'diffuseColor.rgb *= 0.75 + 0.5 * smoothstep(0.3, 0.7, vnoise(vOP.xy * 18.0 + vOP.z * 9.0));' });
  inner.add(new THREE.Mesh(g, mat));
  // mouth: a dark cavern; upper jaw fixed, lower jaw hinged far back and jutting past the upper
  // inside: a wet throat cavern (seen only from the front, through the gape), ridged with gill arches
  const mouthM = new THREE.MeshStandardMaterial({ color: 0x3a0a10, roughness: 0.35, emissive: 0x0c0204, side: THREE.BackSide });
  const cavG = new THREE.SphereGeometry(0.6, 32, 20); { const p = cavG.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), r = 1 + 0.06 * Math.sin(z * 30); p.setX(i, p.getX(i) * r); p.setY(i, p.getY(i) * r); } cavG.computeVertexNormals(); }
  const cav = new THREE.Mesh(cavG, mouthM); cav.scale.set(1.15, 0.62, 1.05); cav.position.set(0, -0.22, 0.15); inner.add(cav);
  const lower = new THREE.Group(); lower.position.set(0, -0.15, -0.05); inner.add(lower);
  const lg = bodyGeo(0, 1.12, 24, 24, s => { const k = 1 - Math.pow(s, 2.2) * 0.35; return { w: 0.72 * k, h: 0.06, hb: 0.38 * (1 - s * 0.5), y: 0, sq: 2.3 }; });
  countershade(lg, 0x1c1512, 0x2c201c); lower.add(new THREE.Mesh(lg, mat));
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
  return { grp, inner, lower, esca, halo, halo2, upC, loC, cheeks, u: mat.userData.u, pos: V(), dir: V(), start: V() };
})();
export function updateAngler(dt, t, now) {
  const a0 = t - T.LURE, vis = S.running && a0 > 0 && t < T.ANG_FLEE + 3.5;
  angler.grp.visible = vis; if (!vis) return;
  const A = angler;
  once('lureIn', () => {   // high and ahead: exactly where a rescue light would be
    A.start.copy(S.head).addScaledVector(S.fwdFlat, 24); A.start.y = 12; A.pos.copy(A.start); SND.radioStatic(0.4, 0.4);
  });
  // the "rescue light" approaches; only the lure's own glow lights the face, and only at the end
  const near = smooth(T.LURE, T.ANG_REVEAL, t), lunge = smooth(T.ANG_LUNGE - 0.3, T.ANG_LUNGE + 0.35, t), flee = smooth(T.ANG_FLEE, T.ANG_FLEE + 2.4, t);
  tA.copy(S.head).addScaledVector(tB.copy(A.start).sub(S.head).setY(0).normalize(), 5.2 - lunge * 2.6);
  tA.y = S.head.y + 0.6 - lunge * 0.4;
  A.pos.lerpVectors(A.start, tA, near * near * (3 - 2 * near));
  if (flee > 0) A.pos.add(tC.copy(A.pos).sub(S.head).setY(0).normalize().multiplyScalar(flee * flee * 14)).add(tD.set(0, flee * flee * 9, 0));
  A.pos.x += Math.sin(now * 0.7) * 0.25 * (1 - near); A.pos.y += Math.sin(now * 0.9) * 0.2;
  A.grp.position.copy(A.pos);
  // facing you; the light hangs in front of its mouth, so you only ever see the light
  A.grp.lookAt(tC.copy(S.head).setY(A.pos.y + (flee > 0 ? 3 : 0)));
  A.u.uSwim.value += dt * (2 + flee * 6);
  const gape = smooth(T.ANG_REVEAL, T.ANG_REVEAL + 1.4, t) * 0.45 + lunge * 0.5;
  A.lower.rotation.x = gape * (1 - flee * 0.8) + Math.sin(now * 2) * 0.02;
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
  A.halo.material.opacity = 0.9 * (1 - flee * 0.9); A.halo2.material.opacity = 0.35 * (1 - near * 0.6) * (1 - flee);
  A.halo2.scale.setScalar(9 * (1 - near * 0.5));
  A.esca.getWorldPosition(lureLight.position); lureLight.color.setHex(0xfff0d0);
  lureLight.intensity = (4 + 10 * smooth(T.LURE_NEAR, T.ANG_REVEAL, t)) * (1 - flee * 0.95) * (0.92 + 0.08 * Math.sin(now * 9)); lureLight.distance = 9;
  if (t > T.LURE_NEAR) once('lureHum', () => { SND.noiseHit({ dur: 2.5, f: 180, f2: 120, q: 8, vol: 0.25, at: A.esca }); });
  if (t > T.ANG_REVEAL) once('angOpen', () => { SND.jawCreak(A.grp, 0.5); SND.groan(A.grp, 0.5, 1.6); });
  if (t > T.ANG_LUNGE) once('angLunge', () => { SND.roar(A.grp, 0.8, 1.2, 1.0); buzz(0.8, 250); S.flash = 0.35; });
}
