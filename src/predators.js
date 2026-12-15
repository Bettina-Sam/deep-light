// Deep Light · the hunters: the anglerfish, the lost diver, the great white.
import { THREE, scene, U, S, T, rand, smooth, clamp, steer, once, glowSprite, canvasTex, normalFromHeight, hash, spawnBurst, buzz,
  lureLight, fillLight, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';

// a fang: a cone bent into a hook
function fangGeo(r, len, bend, seg = 6) {
  const g = new THREE.ConeGeometry(r, len, seg, 5); g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / len; p.setZ(i, p.getZ(i) + bend * len * y * y); }
  g.computeVertexNormals(); return g;
}

// =====================================================================
// ANGLERFISH: a huge head that is mostly mouth, glass fangs, dead pale eyes, a lure that lies
// =====================================================================
export const angler = (() => {
  const S0 = 1.5, grp = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(S0); grp.add(inner);
  const skinMap = canvasTex(512, 512, (x) => {
    x.fillStyle = '#2a1d1a'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .6 ? '8,5,5' : '90,62,52'},${rand(.05, .3)})`; x.beginPath(); x.arc(rand(0, 512), rand(0, 512), rand(1, 7), 0, 7); x.fill(); }
  });
  const skinNorm = normalFromHeight(256, 256, (u, v) => { const k = hash(Math.floor(u * 48), Math.floor(v * 48)); const fx = (u * 48) % 1 - 0.5, fy = (v * 48) % 1 - 0.5; return Math.max(0, 0.45 - Math.hypot(fx, fy)) * (0.5 + k) + hash(Math.floor(u * 200), Math.floor(v * 200)) * 0.08; }, 5);
  const skin = new THREE.MeshStandardMaterial({ map: skinMap, normalMap: skinNorm, roughness: 0.55, metalness: 0.05 });
  // body: big round head, compressed sides, tapering to the tail
  const bg = new THREE.SphereGeometry(1, 56, 40), bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const taper = z < 0 ? Math.max(0.12, 1 + z * 0.62) : 1;
    z = z < 0 ? z * 1.9 : z * 1.05; x *= 0.78 * taper; y *= taper * (y < 0 && z > 0 ? 1.12 : 0.92);
    const n = 1 + 0.035 * Math.sin(x * 11) * Math.cos(y * 9) * Math.sin(z * 7);
    bp.setXYZ(i, x * n, y * n, z * n);
  }
  bg.computeVertexNormals(); inner.add(new THREE.Mesh(bg, skin));
  // mouth cavity: dark, deep, faintly red
  const cav = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a0306, roughness: 0.4, side: THREE.BackSide }));
  cav.rotation.x = Math.PI / 2; cav.scale.set(1.05, 1, 0.75); cav.position.set(0, -0.2, 0.95); inner.add(cav);
  const lipM = new THREE.MeshStandardMaterial({ map: skinMap, normalMap: skinNorm, roughness: 0.5 });
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 10, 48), lipM); lip.position.set(0, -0.2, 0.98); lip.scale.y = 0.7; inner.add(lip);
  // fangs: glass-clear, hooked inward, irregular (the lower jaw juts out further)
  const toothM = new THREE.MeshPhysicalMaterial({ color: 0xdcefff, roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.88, clearcoat: 1, emissive: 0x050808 });
  const upper = new THREE.Group(), lower = new THREE.Group(); inner.add(upper, lower);
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (0.06 + 0.88 * i / 16), len = (0.2 + 0.32 * Math.pow(Math.sin(a), 2)) * rand(0.7, 1.25);
    const tU = new THREE.Mesh(fangGeo(0.028, len, -0.35), toothM); tU.rotation.set(Math.PI + 0.25, 0, 0); tU.position.set(Math.cos(a) * 0.62, -0.2 + Math.sin(a) * 0.42, 1.0); upper.add(tU);
    const lenL = len * rand(1.0, 1.4);
    const tL = new THREE.Mesh(fangGeo(0.03, lenL, -0.4), toothM); tL.rotation.set(-0.35, 0, 0); tL.position.set(Math.cos(a) * 0.6, -0.22 - Math.sin(a) * 0.45, 1.06); lower.add(tL);
  }
  // eyes: small, milky, dead
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x8fa6ae, roughness: 0.15, clearcoat: 1, emissive: 0x0c1416 });
  const pupM = new THREE.MeshBasicMaterial({ color: 0x05080a });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), eyeM); e.position.set(s * 0.5, 0.38, 0.72); inner.add(e);
    const pp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), pupM); pp.position.set(s * 0.56, 0.4, 0.77); inner.add(pp);
  }
  // fins: ragged translucent fans
  const finM = new THREE.MeshStandardMaterial({ color: 0x3a2a26, roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  const fan = (r, a0, a1, rays = 9) => { const v = []; for (let k = 0; k < rays; k++) { const aa = a0 + (a1 - a0) * k / rays, ab = a0 + (a1 - a0) * (k + 1) / rays, rr = r * (0.85 + 0.15 * Math.sin(k * 2.7)); v.push(0, 0, 0, Math.cos(aa) * rr, Math.sin(aa) * rr, 0, Math.cos(ab) * rr * 0.9, Math.sin(ab) * rr * 0.9, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
  const tail = new THREE.Mesh(fan(0.75, Math.PI * 0.62, Math.PI * 1.38, 11), finM); tail.position.set(0, 0, -1.75); tail.rotation.y = Math.PI / 2; inner.add(tail);
  const pecs = [];
  for (const s of [-1, 1]) { const f = new THREE.Mesh(fan(0.42, -0.9, 0.9, 7), finM); f.position.set(s * 0.62, -0.25, -0.1); f.rotation.y = s * 2.2; inner.add(f); pecs.push(f); }
  const dorsal = new THREE.Mesh(fan(0.5, 0.2, 1.5, 8), finM); dorsal.position.set(0, 0.55, -0.9); dorsal.rotation.y = Math.PI / 2; inner.add(dorsal);
  // photophores along the flank
  const photoM = new THREE.MeshBasicMaterial({ color: 0x5fd8ff, fog: false });
  for (let i = 0; i < 26; i++) { const z = rand(-1.4, 0.6), side = Math.random() < .5 ? -1 : 1; const ph = new THREE.Mesh(new THREE.SphereGeometry(rand(0.018, 0.035), 8, 6), photoM); ph.position.set(side * (0.66 + z * 0.12) * (z < 0 ? 1 + z * 0.4 : 1), rand(-0.45, 0.1), z); inner.add(ph); }
  // the illicium: a fishing rod grown from its skull, and the esca at the end
  const stalkCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.78, 0.35), new THREE.Vector3(0, 1.45, 0.6), new THREE.Vector3(0, 1.5, 1.35), new THREE.Vector3(0, 1.05, 1.85)]);
  inner.add(new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 32, 0.022, 6), skin));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xcfffee })); bulb.position.set(0, 0.98, 1.88); inner.add(bulb);
  for (let k = 0; k < 6; k++) { const fc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(rand(-.08, .08), -0.12, rand(-.08, .08)), new THREE.Vector3(rand(-.15, .15), -0.28, rand(-.15, .15))]); const fl = new THREE.Mesh(new THREE.TubeGeometry(fc, 8, 0.006, 4), new THREE.MeshBasicMaterial({ color: 0x7fffe0 })); bulb.add(fl); }
  const halo = glowSprite(0x9fffe0, 0.55); bulb.add(halo);
  grp.visible = false; scene.add(grp);
  return { grp, inner, upper, lower, bulb, halo, pecs, tail, anchor: V(), dir: V() };
})();
export function updateAngler(dt, t, now) {
  const at = t - T.ANG;
  angler.grp.visible = S.running && at > 0 && at < 6.4;
  if (!angler.grp.visible) return false;
  once('angIn', () => { angler.dir.copy(S.fwdFlat); angler.anchor.set(S.head.x, S.head.y + 0.1, S.head.z); SND.eerie(6); SND.thump(40, 0.6, 1.5); });
  steer(angler.dir, 0.9, dt); angler.anchor.lerp(tA.set(S.head.x, S.head.y + 0.1, S.head.z), Math.min(dt * 2, 1));
  // the lure appears alone; the body creeps in behind it until the light reaches its face
  const dist = 9.5 - 5.8 * smooth(0.6, 3.6, at) + 14 * smooth(5.0, 6.4, at);
  angler.grp.position.copy(angler.anchor).addScaledVector(angler.dir, dist).add(tC.set(Math.sin(now * 0.9) * 0.15, Math.sin(now * 1.3) * 0.1 - 0.4, 0));
  angler.grp.lookAt(S.head.x, angler.grp.position.y, S.head.z);
  angler.pecs.forEach((f, i) => { f.rotation.z = Math.sin(now * 3 + i) * 0.35; }); angler.tail.rotation.x = Math.sin(now * 2.2) * 0.25;
  angler.bulb.getWorldPosition(lureLight.position); lureLight.color.setHex(0x9fffe0);
  if (at > 2.2) once('angSwell', () => SND.reverseSwell(1.6, 0.55));
  const reveal = smooth(2.6, 3.4, at);
  if (at > 3.0) once('angReveal', () => { SND.noiseHit({ dur: 0.9, f: 4000, f2: 500, q: 0.5, vol: 0.55 }); SND.thump(42, 0.9, 0.6); buzz(0.5, 200); });
  lureLight.intensity = (0.6 + 7.5 * reveal) * smooth(0.2, 1.2, at) * (1 - smooth(4.8, 6, at)) * (0.85 + 0.15 * Math.sin(now * 7));
  angler.halo.material.opacity = 0.5 + 0.5 * reveal;
  const open = smooth(3.2, 4.2, at) * (1 - smooth(4.55, 4.66, at));
  angler.upper.position.y = 0.18 * open; angler.lower.position.y = -0.26 * open; angler.lower.rotation.x = 0.25 * open;
  if (at > 4.62) once('angSnap', () => { SND.noiseHit({ dur: 0.18, f: 2600, type: 'highpass', vol: 0.8 }); SND.thump(90, 0.7, 0.2); buzz(0.7, 160); S.flash = 0.45; });
  return true;
}

// =====================================================================
// THE LOST DIVER: someone else came down here. They sink past you. Then they don't.
// =====================================================================
export const diver = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const suit = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.75 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x2b3840, roughness: 0.6 });
  const gear = new THREE.MeshStandardMaterial({ color: 0x8a7a3a, roughness: 0.4, metalness: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1418, roughness: 0.05, metalness: 0.2, clearcoat: 1 });
  const cap = (r, l, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 12), m);
  const torso = new THREE.Group(); grp.add(torso);
  const chest = cap(0.17, 0.42, suit); chest.scale.set(1.15, 1, 0.8); torso.add(chest);
  const bcd = cap(0.18, 0.3, panel); bcd.scale.set(1.2, 1, 0.85); bcd.position.y = 0.05; torso.add(bcd);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 16), gear); tank.position.set(0, 0.05, -0.2); torso.add(tank);
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.8, roughness: 0.3 })); valve.position.set(0, 0.4, -0.2); torso.add(valve);
  const headG = new THREE.Group(); headG.position.y = 0.42; torso.add(headG);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), suit); hood.scale.set(0.95, 1.1, 1); headG.add(hood);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12, -1, 2, 1.0, 1.0), glass); mask.position.set(0, 0.015, 0.05); mask.scale.set(1.2, 0.8, 1); headG.add(mask);
  const reg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 10), new THREE.MeshStandardMaterial({ color: 0x222222 })); reg.rotation.x = Math.PI / 2; reg.position.set(0, -0.06, 0.1); headG.add(reg);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.06, 0.12), new THREE.Vector3(0.08, -0.1, 0.08), new THREE.Vector3(0.1, 0.0, -0.18), new THREE.Vector3(0, 0.4, -0.2)]), 16, 0.012, 6), suit); headG.parent.add(hose);
  const limb = (parent, x, y, r, l, m) => { const j = new THREE.Group(); j.position.set(x, y, 0); parent.add(j); const c = cap(r, l, m); c.position.y = -l / 2 - r * 0.5; j.add(c); return j; };
  const armL = limb(torso, -0.22, 0.26, 0.05, 0.26, suit), armR = limb(torso, 0.22, 0.26, 0.05, 0.26, suit);
  const foreL = limb(armL, 0, -0.33, 0.045, 0.24, suit), foreR = limb(armR, 0, -0.33, 0.045, 0.24, suit);
  for (const f of [foreL, foreR]) { const glove = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), panel); glove.scale.set(1, 1.3, 0.6); glove.position.y = -0.36; f.add(glove); }
  const legL = limb(torso, -0.1, -0.3, 0.07, 0.36, suit), legR = limb(torso, 0.1, -0.3, 0.07, 0.36, suit);
  const shinL = limb(legL, 0, -0.45, 0.055, 0.34, suit), shinR = limb(legR, 0, -0.45, 0.055, 0.34, suit);
  const finG = new THREE.BoxGeometry(0.16, 0.01, 0.55); finG.translate(0, 0, 0.2);
  for (const s of [shinL, shinR]) { const f = new THREE.Mesh(finG, panel); f.position.y = -0.46; f.rotation.x = -1.3; s.add(f); }
  // the green glow stick clipped to the vest: the only reason you can see them at all
  const stick = new THREE.Group(); stick.position.set(0.1, 0.15, 0.16); torso.add(stick);
  stick.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), new THREE.MeshBasicMaterial({ color: 0x9dff7a })));
  const stickGlow = glowSprite(0x7dff6a, 0.7, 0.9); stick.add(stickGlow);
  return { grp, torso, headG, armL, armR, foreL, foreR, legL, legR, shinL, shinR, stick, stickGlow, start: V(), side: V(), yank: V(), loose: V(), looseVel: 0 };
})();
export function updateDiver(dt, t, now) {
  const dt0 = t - T.DIVER, yk = t - T.DIVER_YANK;
  const vis = S.running && dt0 > 0 && t < T.SHARK + 1.5;
  diver.grp.visible = vis && yk < 1.0;
  diver.stick.visible = true;
  if (!vis) { fillLight.intensity = 0; return; }
  once('diverIn', () => {
    // off to one side, in the background, where you'll catch it from the corner of your eye
    diver.side.copy(S.fwdFlat).applyAxisAngle(UP, Math.random() < 0.5 ? 0.75 : -0.75);
    diver.start.copy(S.head).addScaledVector(diver.side, 7.5); diver.start.y = S.head.y + 4.2;
    diver.grp.position.copy(diver.start); diver.torso.add(diver.stick); diver.stick.position.set(0.1, 0.15, 0.16);
  });
  if (yk < 0) {
    // limp, sinking slowly, turning a little in the current
    diver.grp.position.copy(diver.start); diver.grp.position.y -= dt0 * 0.85;
    diver.grp.rotation.set(0.5 + Math.sin(now * 0.4) * 0.15, now * 0.12, Math.sin(now * 0.33) * 0.4);
    diver.armL.rotation.set(-0.6 + Math.sin(now * 0.7) * 0.3, 0, -0.5); diver.armR.rotation.set(-0.9 + Math.sin(now * 0.6 + 1) * 0.3, 0, 0.4);
    diver.foreL.rotation.x = -0.6; diver.foreR.rotation.x = -0.4 + Math.sin(now * 0.8) * 0.2;
    diver.legL.rotation.x = 0.3 + Math.sin(now * 0.5) * 0.15; diver.legR.rotation.x = -0.2; diver.shinL.rotation.x = 0.5; diver.shinR.rotation.x = 0.8;
    diver.headG.rotation.set(0.5, 0, 0.3);
    if (Math.random() < dt * 0.8) { diver.headG.getWorldPosition(tA); spawnBurst(tA, 0xd8f4ff, 10, 0.05, 0.02, 2.5, 0.8); }
    diver.stick.getWorldPosition(fillLight.position); fillLight.color.setHex(0x7dff6a); fillLight.intensity = 3.2;
  } else {
    // yanked down and away into the dark, so fast the glow stick tears loose
    once('yank', () => {
      diver.grp.getWorldPosition(diver.yank); diver.stick.getWorldPosition(diver.loose); diver.looseVel = 0;
      scene.attach(diver.stick); SND.diverScream(diver.grp); SND.whoosh(diver.grp, 0.9, 0.8); SND.thump(50, 0.7, 0.5); buzz(0.6, 250);
      spawnBurst(diver.loose, 0xd8f4ff, 120, 1.4, 0.04, 2.2, 1.2);
    });
    const k = Math.pow(Math.min(yk / 0.7, 1), 2);
    tA.copy(diver.side).multiplyScalar(6 * k); tA.y = -9 * k;
    diver.grp.position.copy(diver.yank).add(tA);
    diver.grp.rotation.x += dt * 6; diver.armL.rotation.x = diver.armR.rotation.x = -2.6;    // arms thrown up
    // the glow stick spins slowly down where they were
    diver.looseVel = Math.min(diver.looseVel + dt * 0.3, 0.35); diver.loose.y = Math.max(diver.loose.y - diver.looseVel * dt, 0.15);
    diver.stick.position.copy(diver.loose); diver.stick.rotation.z += dt * 1.5;
    diver.stick.getWorldPosition(fillLight.position);
    fillLight.intensity = 3.2 * (1 - smooth(6, 9, yk)); diver.stickGlow.material.opacity = 0.9 * (1 - smooth(6, 9, yk));
  }
}
export function resetDiver() { diver.torso.add(diver.stick); diver.stick.position.set(0.1, 0.15, 0.16); diver.stick.rotation.set(0, 0, 0); diver.stickGlow.material.opacity = 0.9; diver.grp.visible = false; }

// =====================================================================
// THE GREAT WHITE: conical snout, black eyes, rows of serrated teeth, tail-driven swimming
// =====================================================================
function sharkSkin() {
  return canvasTex(1024, 512, (x, W, H) => {
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .7 ? '60,60,64' : '255,255,255'},${rand(.02, .08)})`; x.beginPath(); x.ellipse(rand(0, W), rand(0, H), rand(2, 26), rand(1, 8), rand(0, 3), 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) { const sx = rand(0, W), sy = rand(80, 420); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + rand(-40, 40), sy + rand(-60, 60)); x.stroke(); }
    x.strokeStyle = 'rgba(25,22,26,.95)'; x.lineWidth = 5; x.lineCap = 'round';
    for (const cx of [W * 0.25, W * 0.75]) for (let k = 0; k < 5; k++) { const y = 360 + k * 13; x.beginPath(); x.moveTo(cx - 62 + k * 3, y); x.quadraticCurveTo(cx, y + 9, cx + 62 - k * 3, y + 2); x.stroke(); }
  });
}
export const shark = (() => {
  const SC = 1.65, grp = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(SC); grp.add(body);
  const u = { uSwim: { value: 0 }, uAmp: { value: 0.25 } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide, map: sharkSkin() });
  const skinN = normalFromHeight(256, 128, (a, b) => 0.5 + 0.5 * Math.sin(a * 600) * 0.15 + hash(Math.floor(a * 300), Math.floor(b * 150)) * 0.15, 2);
  mat.normalMap = skinN; mat.normalScale.set(0.4, 0.4);
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSwim = u.uSwim; sh.uniforms.uAmp = u.uAmp;
    sh.vertexShader = 'uniform float uSwim; uniform float uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float tz = clamp((0.9 - position.z) / 2.8, 0., 1.);
       transformed.x += sin(uSwim - position.z * 1.8) * uAmp * tz * tz;`);
  };
  const colorize = g => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3), top = new THREE.Color(0x3a4b58), belly = new THREE.Color(0xc4cbce), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const wav = Math.sin(p.getZ(i) * 3.1) * 0.04; tmp.copy(belly).lerp(top, smooth(-0.12 + wav, 0.04 + wav, p.getY(i))); c.set([tmp.r, tmp.g, tmp.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  // fusiform body: conical snout, deepest at the first third, keeled tail stock
  const Lb = 3.4, pts = [];
  for (let i = 0; i <= 40; i++) { const s = i / 40; // tail(0) → nose(1)
    const r = 0.44 * Math.pow(Math.sin(Math.PI * Math.pow(s, 1.55)), 0.62 + 0.9 * smooth(0.75, 1, s)) + 0.012;
    pts.push(new THREE.Vector2(r, (s - 0.5) * Lb)); }
  const bodyG = new THREE.LatheGeometry(pts, 40); bodyG.rotateX(Math.PI / 2);
  { const p = bodyG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i);
      p.setY(i, y * (y < 0 ? 0.78 : 0.92)); p.setX(i, x * (1 + (z < -0.9 ? 0.25 * smooth(-0.9, -1.4, z) * (Math.abs(y) < 0.05 ? 1 : 0) : 0))); }   // flat belly, caudal keel
    bodyG.computeVertexNormals(); }
  body.add(new THREE.Mesh(colorize(bodyG), mat));
  const fin = verts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(verts.length * 2).fill(0.5), 2)); g.computeVertexNormals(); return colorize(g); };
  body.add(new THREE.Mesh(fin([[0, 0.3, 0.55], [0, 0.3, -0.25], [0, 1.08, -0.38], [0, 0.3, 0.55], [0, 1.08, -0.38], [0, 0.78, 0.05]]), mat));   // first dorsal
  body.add(new THREE.Mesh(fin([[0, 0.14, -1.05], [0, 0.12, -1.2], [0, 0.26, -1.22]]), mat));                                                    // second dorsal
  body.add(new THREE.Mesh(fin([[0, -0.12, -1.05], [0, -0.1, -1.2], [0, -0.24, -1.22]]), mat));                                                  // anal
  for (const s of [-1, 1]) {
    body.add(new THREE.Mesh(fin([[s * 0.3, -0.18, 0.85], [s * 0.3, -0.18, 0.3], [s * 1.25, -0.55, -0.12], [s * 0.3, -0.18, 0.3], [s * 1.25, -0.55, -0.12], [s * 1.1, -0.5, -0.2]]), mat)); // pectorals
    body.add(new THREE.Mesh(fin([[s * 0.15, -0.2, -0.55], [s * 0.12, -0.18, -0.78], [s * 0.38, -0.36, -0.82]]), mat));                         // pelvics
  }
  body.add(new THREE.Mesh(fin([[0, 0.06, -1.5], [0, -0.04, -1.8], [0, 1.08, -2.38], [0, 0.06, -1.5], [0, 1.08, -2.38], [0, 0.55, -1.75],      // tail upper lobe
    [0, -0.02, -1.55], [0, 0.03, -1.82], [0, -0.82, -2.12]]), mat));                                                                             // tail lower lobe
  // eyes: black, flat, no expression at all
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: 0.05, metalness: 0.2, clearcoat: 1 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), eyeM); e.position.set(s * 0.24, 0.06, 1.18); body.add(e); }
  // mouth: rows of serrated triangles; the upper jaw protrudes when it bites
  const gumM = new THREE.MeshStandardMaterial({ color: 0x5a1420, roughness: 0.45 });
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 14), new THREE.MeshStandardMaterial({ color: 0x14030a, roughness: 0.6, side: THREE.BackSide })); cavity.scale.set(1.05, 0.62, 0.95); cavity.position.set(0, -0.2, 1.15); body.add(cavity);
  const toothM = new THREE.MeshStandardMaterial({ color: 0xfbf6ea, roughness: 0.28, emissive: 0x0a0906 });
  const triG = (w, h) => { const g = new THREE.ConeGeometry(w, h, 3); g.scale(1, 1, 0.35); return g; };
  const upperJaw = new THREE.Group(); upperJaw.position.set(0, -0.2, 1.02); body.add(upperJaw);
  const ug = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 28, Math.PI * 1.05), gumM); ug.rotation.set(Math.PI / 2, 0, -0.08 + Math.PI); ug.position.z = 0.16; ug.scale.y = 1.25; upperJaw.add(ug);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 21; i++) { const a = -1.32 + 2.64 * i / 20, rr = 0.26 - row * 0.05, t = new THREE.Mesh(triG(0.03 - row * 0.006, 0.13 - row * 0.03), toothM);
    t.rotation.set(Math.PI + row * 0.4, -a, 0); t.position.set(Math.sin(a) * rr, -0.04 + row * 0.02, 0.16 + Math.cos(a) * rr * 1.25); upperJaw.add(t); }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.22, 0.96); body.add(jaw);
  const jawMesh = new THREE.Mesh(colorize(new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.85, 0.32, 1.1)), mat);
  jawMesh.position.set(0, 0, 0.2); jaw.add(jawMesh);
  const lg = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 8, 28, Math.PI * 1.05), gumM); lg.rotation.set(Math.PI / 2, 0, -0.08 + Math.PI); lg.position.set(0, 0.02, 0.2); lg.scale.y = 1.25; jaw.add(lg);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 19; i++) { const a = -1.25 + 2.5 * i / 18, rr = 0.25 - row * 0.05, t = new THREE.Mesh(triG(0.026 - row * 0.005, 0.11 - row * 0.03), toothM);
    t.rotation.set(-row * 0.4, -a, 0); t.position.set(Math.sin(a) * rr, 0.06 - row * 0.02, 0.2 + Math.cos(a) * rr * 1.25); jaw.add(t); }
  grp.visible = false; scene.add(grp);
  return { grp, body, jaw, upperJaw, u, ang: 0, prev: V(), p0: V(), p1: V(), p2: V(), dir: V(), bite: V(), vel: V(), nextBeat: 0, roll: 0 };
})();
export function updateShark(dt, t, now) {
  const st = t - T.SHARK, { head, fwdFlat } = S;
  shark.grp.visible = S.running && st > 0 && t < T.SHARK_END;
  if (!shark.grp.visible) return;
  const P = shark.grp.position, sw = T.S_SWING - T.SHARK, ch = T.S_CHARGE - T.SHARK, bi = T.S_BITE - T.SHARK, se = T.S_SENSE - T.SHARK, fl = T.S_FLEE - T.SHARK;
  once('sharkIn', () => { shark.ang = Math.atan2(-fwdFlat.z, -fwdFlat.x); shark.nextBeat = st; P.set(head.x + Math.cos(shark.ang) * 20, head.y - 0.3, head.z + Math.sin(shark.ang) * 20); shark.prev.copy(P); shark.dir.copy(fwdFlat); });
  shark.prev.copy(P);
  let swimSpeed = 7, lookHead = false;
  if (st < sw) { // circling, closing in
    shark.ang += dt * 0.55; const r = 20 - 13.5 * smooth(0, sw, st);
    P.set(head.x + Math.cos(shark.ang) * r, head.y - 0.3 + Math.sin(st * 0.8) * 0.3, head.z + Math.sin(shark.ang) * r);
    if (st > 1.2) once('sharkSilence', () => SND.silence(1.8, 0.25));
  } else if (st < ch) { // swings out in front of wherever you're looking
    once('sharkTurn', () => { shark.p0.copy(P); shark.dir.copy(fwdFlat); });
    steer(shark.dir, 1.4, dt); shark.p2.copy(head).addScaledVector(shark.dir, 10); shark.p2.y = head.y - 0.1;
    shark.p1.copy(shark.p0).lerp(shark.p2, 0.5).addScaledVector(tB.subVectors(shark.p0, head).setY(0).normalize(), 6);
    const u = smooth(sw, ch, st), k = 1 - u;
    P.set(0, 0, 0).addScaledVector(shark.p0, k * k).addScaledVector(shark.p1, 2 * k * u).addScaledVector(shark.p2, u * u);
  } else if (st < bi) { // CHARGE, straight at your face
    once('sharkCharge', () => { SND.noiseHit({ dur: 1.4, f: 250, f2: 1800, q: 0.8, vol: 0.7, at: shark.grp }); SND.braam(0.75); });
    if (!S.fired.sharkTurn) { S.fired.sharkTurn = 1; shark.p0.copy(P); }
    const u = (st - ch) / (bi - ch), e = u * u;
    steer(shark.dir, 3.5, dt);
    shark.p2.copy(head).addScaledVector(shark.dir, 10); shark.p2.y = head.y + 0.15;
    tB.copy(head).addScaledVector(shark.dir, 2.7); tB.y = head.y - 0.05;
    P.copy(shark.p2).lerp(tB, e); swimSpeed = 17; lookHead = true;
  } else if (st < fl) { // bite... then it freezes. It has felt something underneath you.
    once('bite', () => {
      shark.bite.copy(P); S.flash = 0.9; buzz(1.0, 350); SND.breath(true, 0.45, 0.45); S.o2 -= 6;
      SND.noiseHit({ dur: 0.35, f: 900, q: 0.7, vol: 1.0 }); SND.thump(48, 1.0, 0.4);
      tA.copy(head).addScaledVector(shark.dir, 0.5); spawnBurst(tA, 0xdff6ff, 160, 1.4, 0.05, 2.2, 1.2);
    });
    const back = smooth(bi, se, st) * 0.9;                       // recoils half a body length
    P.copy(shark.bite).addScaledVector(shark.dir, back); P.y = shark.bite.y - smooth(se, fl, st) * 0.4 + Math.sin(now * 40) * 0.01 * smooth(se, fl, st);
    swimSpeed = st < se ? 6 : 1.5; lookHead = st < se;
  } else { // panic: it bolts up and away
    once('sharkFlee', () => { shark.p0.copy(P); SND.whoosh(shark.grp, 0.8, 1.0); });
    const u = smooth(fl, fl + 2.1, st);
    tB.copy(shark.p0).addScaledVector(shark.dir, 18).add(tC.set(0, 9, 0)).addScaledVector(S.rightFlat, 8);
    P.copy(shark.p0).lerp(tB, u); swimSpeed = 24;
  }
  tB.subVectors(P, shark.prev);
  if (lookHead) shark.grp.lookAt(head);
  else if (st > se - (T.S_BITE - T.SHARK - (se - 0.4)) && st < fl) { tC.copy(P).addScaledVector(shark.dir, 3); tC.y -= 2.6; shark.grp.lookAt(tC); }   // it looks down. At the seabed. At what's under it.
  else if (tB.lengthSq() > 1e-6) {
    const prevQ = shark.grp.quaternion.clone(); shark.grp.lookAt(tC.copy(P).add(tB));
    const turn = prevQ.angleTo(shark.grp.quaternion) / Math.max(dt, 1e-3); shark.roll += (clamp(turn * 0.15, 0, 0.6) - shark.roll) * Math.min(dt * 4, 1);
    shark.grp.quaternion.slerpQuaternions(prevQ, shark.grp.quaternion, Math.min(dt * 6, 1)); shark.grp.rotateZ(-shark.roll);
  }
  shark.u.uSwim.value += dt * swimSpeed; shark.u.uAmp.value = lookHead ? 0.12 : (st > se && st < fl ? 0.06 + 0.05 * Math.sin(now * 37) : 0.25);
  const open = smooth(ch + 0.35, bi - 0.15, st) * (1 - smooth(bi - 0.08, bi + 0.02, st));
  shark.jaw.rotation.x = open * 0.95; shark.body.rotation.x = -open * 0.2; shark.upperJaw.position.z = 1.02 + open * 0.08; shark.upperJaw.rotation.x = -open * 0.18;
  if (st < bi && st >= shark.nextBeat) { SND.heartbeat(0.45 + st * 0.06); shark.nextBeat = st + Math.max(0.32, 0.95 - st * 0.12); }
}
