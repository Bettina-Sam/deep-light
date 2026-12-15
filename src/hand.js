// Deep Light · your hand. Something small and glowing lands on it. Something much bigger notices the glow.
import { THREE, scene, camera, S, T, U, rand, smooth, clamp, once, glowSprite, spawnBurst, buzz, fillLight, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';
import { bodyGeo, bump, DynTube, tentacleMat } from './anatomy.js';
import { worldToLev } from './field.js';

// world-space anchors on your (real or virtual) hand, written every frame by main.js
export const HAND = { wrist: new THREE.Object3D(), mid: new THREE.Object3D(), tip: new THREE.Object3D(), up: V(0, 1, 0), along: V(0, 0, -1) };
[HAND.wrist, HAND.mid, HAND.tip].forEach(o => scene.add(o));

// =====================================================================
// THE DESKTOP HAND: only on screens, only for the two hand beats, low in your view (never the centre)
// =====================================================================
export const vhand = (() => {
  // grp is posed relative to the camera; the hand is modelled wrist→fingers along +z, so it sits in a
  // half-turned inner group: forearm toward you, fingers reaching away, back of the hand up (a left hand)
  const outer = new THREE.Group(); outer.visible = false;
  const grp = new THREE.Group(); grp.rotation.y = Math.PI; grp.scale.setScalar(1.15); outer.add(grp);
  const glove = new THREE.MeshStandardMaterial({ color: 0x4a5c68, roughness: 0.6, metalness: 0.05, emissive: 0x0a1418 });
  const cuffM = new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.75 });
  // palm: a flattened, slightly cupped loft (x across the knuckles, z from wrist to knuckles)
  const palm = new THREE.Mesh(bodyGeo(-0.05, 0.05, 14, 18, s => ({ w: 0.042 + 0.004 * bump(s, 0.3, 1), h: 0.015, hb: 0.012, y: -0.002 * s, sq: 2.6 })), glove); grp.add(palm);
  const fingers = [];
  const finger = (x, len, spread) => {
    const base = new THREE.Group(); base.position.set(x, 0.002, 0.05); base.rotation.y = spread; grp.add(base);
    let parent = base; const segs = [];
    [0.45, 0.32, 0.23].forEach((f, i) => {
      const L = len * f, r = 0.0095 - i * 0.0012;
      const m = new THREE.Mesh(bodyGeo(0, L, 8, 10, s => ({ w: r * (1 - s * 0.1) * (i === 2 && s > 0.7 ? Math.sqrt(Math.max(0, 1 - (s - 0.7) / 0.3)) + 0.02 : 1), h: r * 0.9 * (i === 2 && s > 0.7 ? Math.sqrt(Math.max(0, 1 - (s - 0.7) / 0.3)) + 0.02 : 1) })), glove);
      const j = new THREE.Group(); j.add(m); parent.add(j); if (i > 0) j.position.z = len * [0.45, 0.32][i - 1]; segs.push(j); parent = j;
    });
    fingers.push(segs); return segs;
  };
  finger(-0.03, 0.075, -0.08); finger(-0.01, 0.085, -0.02); finger(0.012, 0.08, 0.03); finger(0.032, 0.065, 0.1);
  const th = new THREE.Group(); th.position.set(-0.036, -0.002, 0.012); th.rotation.set(0.1, -0.5, 0.35); grp.add(th);
  const thumbSegs = []; let par = th; [0.04, 0.03].forEach((L, i) => { const j = new THREE.Group(); j.add(new THREE.Mesh(bodyGeo(0, L, 6, 10, s => ({ w: 0.011 - i * 0.0015, h: 0.0095 })), glove)); if (i) j.position.z = 0.04; par.add(j); thumbSegs.push(j); par = j; });
  const cuff = new THREE.Mesh(bodyGeo(-0.2, -0.04, 10, 18, s => ({ w: 0.038 + 0.008 * (1 - s), h: 0.03 + 0.006 * (1 - s) })), cuffM); grp.add(cuff);
  const wrist = new THREE.Object3D(); wrist.position.set(0, 0.0, -0.06); grp.add(wrist);
  const mid = new THREE.Object3D(); mid.position.set(0, 0.016, 0.0); grp.add(mid);
  const tip = new THREE.Object3D(); tip.position.set(0, 0.012, 0.11); grp.add(tip);
  camera.add(outer);
  return { grp: outer, fingers, thumbSegs, wrist, mid, tip };
})();
// raised into view only while something is on it (and lowered after), with a small natural tremor
export function updateVHand(dt, t, now, screen) {
  const up = screen && S.running ? smooth(T.PARASITE - 1.2, T.PARASITE - 0.2, t) * (1 - smooth(T.RELEASE + 0.6, T.RELEASE + 1.6, t)) : 0;
  vhand.grp.visible = up > 0.001;
  const tug = smooth(T.TUG, T.TUG + 0.25, t) * (1 - smooth(T.RELEASE - 0.4, T.RELEASE + 0.2, t));
  const fear = smooth(T.P_WRIST, T.WRAP, t);
  vhand.grp.position.set(-0.07 + Math.sin(now * 1.3) * 0.002, -0.38 + up * 0.18 - tug * 0.05 + Math.sin(now * 17) * 0.0012 * fear, -0.36 - tug * 0.04);
  vhand.grp.rotation.set(0.28 - tug * 0.25, -0.55, 0.12 + Math.sin(now * 0.9) * 0.02);
  // fingers: relaxed and slightly curled; they splay and stiffen when it starts to crawl; clench when gripped
  const splay = fear * (1 - tug), clench = tug;
  vhand.fingers.forEach((segs, i) => segs.forEach((j, k) => { j.rotation.x = (0.18 + k * 0.12) * (1 - splay * 0.7) + clench * (0.5 + k * 0.3) + Math.sin(now * 2 + i) * 0.02; }));
  vhand.thumbSegs.forEach((j, k) => { j.rotation.x = 0.2 + clench * 0.4; });
}

// =====================================================================
// THE PARASITE: a glowing speck drifts down like snow, lands on your hand, crawls to your wrist, and grows
// =====================================================================
export const parasite = (() => {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); grp.visible = false; scene.add(grp);
  // translucent segmented shell with organs glowing through it
  const shellM = new THREE.MeshPhysicalMaterial({ color: 0x9fd8d0, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.55, emissive: 0x0d3a34, side: THREE.DoubleSide });
  const organM = new THREE.MeshBasicMaterial({ color: 0x7affe0 });
  const shell = new THREE.Mesh(bodyGeo(-0.03, 0.03, 24, 14, s => { const seg = 0.85 + 0.15 * Math.abs(Math.sin(s * Math.PI * 7)); return { w: 0.013 * Math.pow(Math.sin(Math.PI * (0.05 + s * 0.9)), 0.6) * seg, h: 0.007 * Math.pow(Math.sin(Math.PI * (0.05 + s * 0.9)), 0.6) * seg, hb: 0.002, sq: 2.4 }; }), shellM);
  body.add(shell);
  const organs = new THREE.Mesh(bodyGeo(-0.022, 0.022, 12, 8, s => ({ w: 0.004 * Math.sin(Math.PI * s) + 0.0005, h: 0.0025 * Math.sin(Math.PI * s) + 0.0005, y: 0.002 })), organM); body.add(organs);
  const legM = new THREE.MeshStandardMaterial({ color: 0x6a9a94, roughness: 0.4, transparent: true, opacity: 0.85 });
  const legs = [];
  for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * 0.011, -0.001, 0.022 - i * 0.0075); body.add(hip);
    const femur = new THREE.Mesh(bodyGeo(0, 0.012, 4, 5, s => ({ w: 0.0012 * (1 - s * 0.4), h: 0.0012 * (1 - s * 0.4) })), legM); femur.rotation.set(0, sd * Math.PI / 2, -sd * 0.6); hip.add(femur);
    legs.push({ hip, sd, i });
  }
  for (const sd of [-1, 1]) { const an = new THREE.Mesh(bodyGeo(0, 0.03, 8, 4, s => ({ w: 0.0007 * (1 - s), h: 0.0007 * (1 - s) })), legM); an.position.set(sd * 0.004, 0.001, 0.028); an.rotation.set(-0.3, sd * 0.4, 0); body.add(an); }
  const glow = glowSprite(0x6affd8, 0.06, 0.8); glow.position.y = 0.004; body.add(glow);
  return { grp, body, legs, glow, organs, shellM, from: V(), drift: V() };
})();
export function updateParasite(dt, t, now) {
  const pt = t - T.PARASITE, vis = S.running && pt > -2.5 && t < T.RELEASE + 2.5;
  parasite.grp.visible = vis; if (!vis) return;
  HAND.tip.getWorldPosition(tA); HAND.mid.getWorldPosition(tB); HAND.wrist.getWorldPosition(tC);
  once('paraIn', () => { parasite.from.copy(tB).add(tD.set(0.25, 0.9, 0.15)); });
  const land = smooth(-2.5, 0, pt), crawl = smooth(0.4, T.P_WRIST - T.PARASITE, pt), grow = smooth(T.P_GROW - T.PARASITE, T.WRAP - T.PARASITE + 1, pt);
  const plucked = smooth(T.RELEASE - 0.2, T.RELEASE + 1.6, t);
  // path: lands on the back of the hand, crawls to the wrist
  tD.lerpVectors(tB, tC, crawl);
  tD.addScaledVector(HAND.up, 0.012 + 0.01 * grow);
  const P = parasite.grp.position;
  if (pt < 0) { // drifting down out of the snow, a speck of light, spiralling slowly toward the hand
    P.lerpVectors(parasite.from, tD, land * land * (3 - 2 * land)); P.x += Math.sin(now * 2) * 0.04 * (1 - land); P.z += Math.cos(now * 2) * 0.04 * (1 - land);
  } else if (plucked > 0) { // the tentacle takes it with it
    P.lerp(coilTipPos, Math.min(dt * 6, 1));
  } else P.copy(tD);
  if (pt >= 0 && plucked === 0) { tA.copy(crawl < 1 ? tC : tB).sub(P); if (tA.lengthSq() < 1e-8) tA.copy(HAND.along); parasite.grp.up.copy(HAND.up); parasite.grp.lookAt(tB.copy(P).add(tA)); }
  if (pt === 0) once('paraLand', () => { SND.skitter(HAND.wrist, 4, 0.4); buzz(0.2, 40); });
  const s = (pt < 0 ? 0.9 : 1.4) + grow * 1.6 + Math.sin(now * 7) * 0.05 * grow;
  parasite.body.scale.set(s, s * (1 + Math.sin(now * 4) * 0.1 * grow), s);
  const moving = crawl > 0 && crawl < 1 ? 1 : 0.15;
  parasite.legs.forEach(l => { l.hip.rotation.x = Math.sin(now * 24 - l.i * 0.9 + (l.sd > 0 ? Math.PI : 0)) * 0.6 * moving; l.hip.rotation.y = Math.sin(now * 24 - l.i * 0.9) * 0.3 * moving; });
  const pulse = 0.5 + 0.5 * Math.sin(now * 5);
  parasite.glow.material.opacity = 0.5 + grow * 0.5 * pulse; parasite.glow.scale.setScalar(0.06 + grow * 0.12);
  parasite.organs.material.color.setRGB(0.4 + 0.6 * pulse * grow, 1, 0.85);
  if (pt > 0) { parasite.glow.getWorldPosition(fillLight.position); fillLight.color.setHex(0x6affd8); fillLight.intensity = (0.3 + grow * 1.4 * pulse) * (1 - plucked); fillLight.distance = 3; }
  if (crawl > 0.05 && crawl < 0.95 && Math.random() < dt * 4) { SND.skitter(HAND.wrist, 3, 0.25); buzz(0.15, 30); }
  if (pt > T.P_GROW - T.PARASITE) once('paraGrow', () => { SND.noiseHit({ dur: 0.8, f: 500, f2: 900, q: 6, vol: 0.3, at: HAND.wrist }); });
}

// =====================================================================
// THE COIL: a tentacle rises out of the dark seabed toward the glow, finds your wrist, wraps it twice, pulls... and lets go
// =====================================================================
export const coil = new DynTube(110, 12, tentacleMat(0x6a2632, 0xeac0b4)); coil.m.visible = false; scene.add(coil.m);
const coilFrom = V(), coilTipPos = V(), axis = V(), side = V(), up2 = V();
export function updateCoil(dt, t, now) {
  const ct = t - T.COIL, vis = S.running && ct > 0 && t < T.RELEASE + 2.4;
  coil.m.visible = vis; if (!vis) return;
  once('coilIn', () => {   // out of the sand, a body-length away, off to the side of the hand
    HAND.wrist.getWorldPosition(tA); coilFrom.copy(tA).addScaledVector(S.fwdFlat, 1.2).addScaledVector(S.rightFlat, -0.9); coilFrom.y = 0;
    spawnBurst(coilFrom, 0xa8b8a8, 50, 0.8, 0.05, 2, 0.6); SND.slither(coil.m, 0.7);
  });
  HAND.wrist.getWorldPosition(tA);
  const reach = smooth(0, T.WRAP - T.COIL, ct), wrap = smooth(T.WRAP - T.COIL - 0.2, T.WRAP - T.COIL + 1.0, ct), tug = smooth(T.TUG - T.COIL, T.TUG - T.COIL + 0.3, ct);
  const release = smooth(T.RELEASE - T.COIL, T.RELEASE - T.COIL + 1.8, ct);
  axis.copy(HAND.along).normalize(); up2.copy(HAND.up).normalize(); side.crossVectors(axis, up2).normalize();
  const nReach = 70, nHelix = coil.nSeg - nReach;
  const R = 0.046 - 0.01 * tug + (1 - wrap) * 0.05;
  // the reaching arm: a muscular S-curve that hunts left and right before it commits
  for (let i = 0; i <= coil.nSeg; i++) {
    const p = coil.pts[i];
    if (i <= nReach) {
      const s = i / nReach, k = s * reach;
      p.lerpVectors(coilFrom, tA, k);
      p.y += Math.sin(k * Math.PI) * 0.55 * (1 - release * 0.5);
      const hunt = (1 - wrap) * 0.18 * Math.sin(now * 1.7 + s * 5) * Math.sin(s * Math.PI);
      p.addScaledVector(S.rightFlat, hunt).addScaledVector(up2, (1 - wrap) * 0.06 * Math.cos(now * 2.3 + s * 6) * s);
      if (k > 0.97) p.addScaledVector(up2, R);
    } else {
      const s = (i - nReach) / nHelix, a = s * Math.PI * 4 * wrap * (1 - release), along = (s - 0.25) * 0.2;
      const r = R * (1 + 0.12 * Math.sin(s * 9 + now * 1.5)) * (1 - 0.25 * s); // muscle squeezes, tip tucks in tighter
      tB.copy(tA).addScaledVector(axis, along).addScaledVector(up2, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r);
      // before it wraps, the tip curls and tastes the air near the glow
      tC.copy(coil.pts[nReach]).addScaledVector(up2, s * 0.12 * (1 - wrap)).addScaledVector(axis, Math.sin(now * 4 + s * 6) * 0.04 * s * (1 - wrap));
      p.lerpVectors(tC, tB, wrap);
    }
    if (release > 0) { p.addScaledVector(tD.copy(coilFrom).sub(p), release * release * (0.3 + 0.7 * i / coil.nSeg)); }
  }
  coil.ref.copy(up2);
  coil.update(s => (0.055 * Math.pow(1 - s, 1.1) + 0.0035) * (1 + 0.08 * Math.sin(now * 6 - s * 20) * tug));
  coilTipPos.copy(coil.pts[coil.nSeg]);
  if (ct > T.WRAP - T.COIL) once('coilGrip', () => { SND.squeeze(HAND.wrist); buzz(0.8, 900); });
  if (ct > T.TUG - T.COIL) once('coilTug', () => { SND.squeeze(HAND.wrist); SND.thump(50, 0.5, 0.3); buzz(1.0, 500); });
  if (ct > T.RELEASE - T.COIL) once('coilLet', () => SND.slither(coil.m, 0.6));
}
export { coilTipPos };
