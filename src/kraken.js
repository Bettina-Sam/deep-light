// Deep Light · the kraken (which is afraid of something), its coil on your wrist, and the parasite.
import { THREE, scene, U, S, T, rand, smooth, clamp, once, glowSprite, glowTex, canvasTex, normalFromHeight, hash, spawnBurst, buzz,
  lureLight, fillLight, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';

// world-space anchors on the viewer's own (virtual) hand, written every frame by main.js
export const HAND = { wrist: new THREE.Object3D(), mid: new THREE.Object3D(), tip: new THREE.Object3D(), up: V(0, 1, 0), along: V(0, 0, -1) };
scene.add(HAND.wrist, HAND.mid, HAND.tip);

// =====================================================================
// TENTACLES: a curvature-integrated arm in the vertex shader, two rows of real suckers
// =====================================================================
const ARM_GLSL = `
  uniform float uTime, uRise, uCurl, uLen, uPh, uReach, uWithdraw;
  varying float vS; varying float vSide; varying float vSuck; varying float vAng;
  float phiAt(float s){ return uCurl * (0.25 * s + 1.9 * s * s) * (1.0 + 0.35 * sin(uTime * 0.8 + uPh)) + sin(uTime * 1.6 + uPh - s * 5.0) * 0.18 * s + uReach * s * 0.6; }
  vec2 centerAt(float s){ // integrate the bend: (along-up, toward-viewer)
    vec2 c = vec2(0.0); float ds = s / 10.0;
    for (int i = 0; i < 10; i++) { float ph = phiAt((float(i) + 0.5) * ds); c += vec2(cos(ph), sin(ph)) * ds; }
    return c * uLen; }
  float suckerField(float s, float ang, out float cell){
    float row = s * 46.0; cell = floor(row); float f = fract(row) - 0.5;
    float side = (mod(cell, 2.0) - 0.5) * 0.5;          // alternating double row
    float da = (ang - side) * 3.2;
    float d = length(vec2(f, da)) / (0.55 - 0.25 * s);
    return smoothstep(1.0, 0.55, d); }`;
function armMaterial() {
  const u = { uRise: { value: 0 }, uCurl: { value: 1 }, uLen: { value: 5 }, uPh: { value: 0 }, uReach: { value: 0 }, uWithdraw: { value: 0 } };
  const skin = canvasTex(256, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#4a0d1c'); g.addColorStop(0.5, '#7a1a28'); g.addColorStop(1, '#4a0d1c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '20,0,6' : '160,60,60'},${rand(.05, .22)})`; x.beginPath(); x.ellipse(rand(0, w), rand(0, h), rand(1, 6), rand(1, 4), 0, 0, 7); x.fill(); }
  }, { repeat: [1, 3] });
  const norm = normalFromHeight(128, 256, (a, b) => 0.5 + 0.2 * Math.sin(b * 160 + Math.sin(a * 20) * 2) + hash(Math.floor(a * 64), Math.floor(b * 128)) * 0.08, 1.2, [1, 3]);
  const m = new THREE.MeshStandardMaterial({ map: skin, normalMap: norm, roughness: 0.38, metalness: 0.05, emissive: 0x120208 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.uTime }, u);
    sh.vertexShader = ARM_GLSL + '\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
        float s0 = clamp(position.y / uLen, 0.0, 1.0);
        float ph0 = phiAt(s0); vec3 Nn = vec3(0.0, -sin(ph0), cos(ph0));
        vec3 objectNormal = normal.x * vec3(1.0, 0.0, 0.0) + normal.z * Nn + normal.y * vec3(0.0, cos(ph0), sin(ph0));`)
      .replace('#include <begin_vertex>', `
        float s = clamp(position.y / uLen, 0.0, 1.0); vS = s;
        float ang = atan(position.x, position.z); vSide = cos(ang); vAng = ang;
        float cell; float suck = suckerField(s, ang, cell) * smoothstep(-0.2, 0.6, cos(ang)) * step(0.04, s);
        vSuck = suck;
        vec2 cs = position.xz * (1.0 + suck * 0.22);                 // suckers stand out from the skin
        float ph = phiAt(s); vec2 c = centerAt(s);
        vec3 N = vec3(0.0, -sin(ph), cos(ph));
        vec3 transformed = vec3(cs.x, 0.0, 0.0) + N * cs.y + vec3(sin(uTime * 1.1 + uPh + s * 3.0) * 0.35 * s * s, c.x, c.y);
        transformed.y -= (1.0 - uRise) * (uLen + 0.5);                // emerging from under the sand
        transformed.y -= uWithdraw * (uLen + 1.0) * (0.5 + 0.5 * s);`);
    sh.fragmentShader = 'uniform float uLen; varying float vS; varying float vSide; varying float vSuck; varying float vAng;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float inner = smoothstep(-0.1, 0.7, vSide);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.58, 0.56), inner * 0.55);              // pale underside
        // suckers, per pixel: round cups in an alternating double row along the inner face
        float rowF = vS * 46.0, cellF = floor(rowF), fy = fract(rowF) - 0.5;
        float sideF = (mod(cellF, 2.0) - 0.5) * 0.55;
        float radF = (0.5 - 0.22 * vS);
        float dS = length(vec2(fy, (vAng - sideF) * 2.6)) / radF;
        float onInner = smoothstep(-0.1, 0.55, vSide) * step(0.04, vS);
        float rim = smoothstep(1.0, 0.85, dS) * smoothstep(0.45, 0.62, dS) * onInner;
        float cup = smoothstep(0.5, 0.3, dS) * onInner;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.78, 0.74), rim * 0.8);                 // sucker rims
        diffuseColor.rgb *= 1.0 - cup * 0.7;                                                           // and the dark cup inside
        diffuseColor.rgb *= 0.65 + 0.35 * smoothstep(1.0, 0.6, vS);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.9, 0.35, 0.15) * rim * 0.12;`);
  };
  return { m, u };
}
function armGeometry(L, r0) {
  const g = new THREE.CylinderGeometry(r0 * 0.08, r0, L, 28, 150, false); g.translate(0, L / 2, 0);
  const p = g.attributes.position; // taper profile: thick root, long whip tip
  for (let i = 0; i < p.count; i++) { const s = p.getY(i) / L, k = Math.pow(1 - s, 0.85) * 0.94 + 0.06, r = Math.hypot(p.getX(i), p.getZ(i)); if (r > 1e-5) { const f = (r0 * k) / r; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } }
  g.computeVertexNormals(); return g;
}
export const kraken = (() => {
  const grp = new THREE.Group(); scene.add(grp); grp.visible = false;
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const L = rand(4.6, 6.4), { m, u } = armMaterial(); u.uLen.value = L; u.uPh.value = rand(0, 6);
    const mesh = new THREE.Mesh(armGeometry(L, rand(0.2, 0.3)), m); mesh.frustumCulled = false;
    const holder = new THREE.Group(); holder.add(mesh); grp.add(holder);
    arms.push({ holder, mesh, u, a: 0, r: 0, delay: rand(0, 1.4), curl: rand(0.8, 1.35), base: V() });
  }
  return { grp, arms };
})();
// the body: a mantle three metres long, rising from behind the reef ridge, with amber eyes
export const kBody = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const skin = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#5a1222'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${Math.random() < .55 ? '25,2,8' : '170,70,70'},${rand(.04, .2)})`; x.beginPath(); x.ellipse(rand(0, w), rand(0, h), rand(2, 14), rand(1, 7), rand(0, 3), 0, 7); x.fill(); }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(230,150,120,${rand(.15, .35)})`; x.beginPath(); x.arc(rand(0, w), rand(0, h), rand(2, 6), 0, 7); x.fill(); }   // papillae
  });
  const norm = normalFromHeight(256, 256, (a, b) => 0.5 + 0.3 * Math.sin(b * 70 + Math.sin(a * 13) * 3) * Math.sin(a * 41) + hash(Math.floor(a * 90), Math.floor(b * 90)) * 0.3, 4);
  const u = { uBreath: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ map: skin, normalMap: norm, roughness: 0.42, emissive: 0x260812 });
  m.onBeforeCompile = sh => { sh.uniforms.uBreath = u.uBreath; sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'uniform float uBreath, uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.xz *= 1.0 + 0.06 * uBreath * smoothstep(0.0, 1.5, position.y) + 0.015 * sin(position.y * 6.0 + uTime * 2.0);`); };
  const pts = []; for (let i = 0; i <= 40; i++) { const s = i / 40; pts.push(new THREE.Vector2(Math.max(1.35 * Math.pow(Math.sin(Math.PI * (0.08 + s * 0.92)), 0.7) * (1 - s * 0.25), 0.01), s * 3.4)); }
  const mantle = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m); mantle.rotation.x = -0.5; mantle.position.set(0, 0.6, -0.9); grp.add(mantle);
  const headG = new THREE.SphereGeometry(1.15, 40, 28); headG.scale(1.2, 0.85, 1); const headM = new THREE.Mesh(headG, m); grp.add(headM);
  // eyes: amber, a horizontal bar pupil, thick lids
  const eyeTex = canvasTex(256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#ffcf4a'); g.addColorStop(0.55, '#e08a12'); g.addColorStop(0.9, '#5a2a04'); g.addColorStop(1, '#1a0a02'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(90,40,0,.45)'; for (let i = 0; i < 140; i++) { const a = rand(0, 6.28); x.lineWidth = rand(0.5, 2); x.beginPath(); x.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30); x.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); x.stroke(); }
  });
  const eyes = [], pupils = [];
  for (const s of [-1, 1]) {
    const socket = new THREE.Group(); socket.position.set(s * 1.05, 0.25, 0.55); socket.rotation.y = s * 0.7; grp.add(socket);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: eyeTex, emissive: 0xffa020, emissiveMap: eyeTex, emissiveIntensity: 0.9, roughness: 0.05 })); socket.add(ball);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.301, 24, 12, -0.5, 1.0, 1.35, 0.42), new THREE.MeshBasicMaterial({ color: 0x050101 })); pupil.rotation.y = Math.PI / 2; ball.add(pupil);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.09, 10, 32), m); lid.scale.set(1, 0.75, 1); socket.add(lid); lid.position.z = 0.1;
    const glow = glowSprite(0xffa030, 2.6, 0.75); glow.position.z = 0.25; socket.add(glow);
    eyes.push(ball); pupils.push(pupil);
  }
  // arm roots: a crown of thick tentacles hanging under it
  const roots = [];
  for (let i = 0; i < 8; i++) { const { m: am, u: au } = armMaterial(); au.uLen.value = 3.2; au.uRise.value = 1; au.uCurl.value = -0.6; au.uPh.value = rand(0, 6);
    const arm = new THREE.Mesh(armGeometry(3.2, 0.26), am); arm.frustumCulled = false; const h = new THREE.Group(); h.add(arm); h.rotation.x = Math.PI; h.rotation.y = (i / 8) * 6.28;
    h.position.set(Math.cos(i / 8 * 6.28) * 0.6, -0.5, Math.sin(i / 8 * 6.28) * 0.6); grp.add(h); roots.push(au); }
  return { grp, eyes, u, roots, start: V(), dir: V(), fleeFrom: V() };
})();
// ink: a dark cloud it leaves behind
const ink = (() => {
  const N = 900, pos = new Float32Array(N * 3), vel = [];
  for (let i = 0; i < N; i++) vel.push(new THREE.Vector3().randomDirection().multiplyScalar(rand(0.4, 2.8)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0x010203, size: 1.1, transparent: true, opacity: 0, depthWrite: false, map: glowTex });
  const p = new THREE.Points(g, m); p.visible = false; p.frustumCulled = false; scene.add(p); return { p, vel, age: 0 };
})();

export function updateKraken(dt, t, now) {
  const kt = t - T.KRAKEN, vis = S.running && kt > 0 && t < T.KRAKEN_END;
  kraken.grp.visible = vis;
  if (vis) {
    once('krakenIn', () => {
      SND.groan(kraken.grp, 0.9, 1); SND.silence(0.6, 0.3);
      kraken.grp.position.set(S.head.x, 0, S.head.z);
      const yaw = Math.atan2(S.fwdFlat.x, S.fwdFlat.z);
      kraken.arms.forEach((a, i) => {
        // a ring around you, densest in front and to the sides, one directly behind
        const ang = yaw + (i / 8) * Math.PI * 2 + rand(-0.2, 0.2), r = rand(2.4, 3.6);
        a.holder.position.set(Math.sin(ang) * r, 0, Math.cos(ang) * r);
        a.holder.rotation.y = ang + Math.PI;                                       // local +z faces you
      });
    });
    const withdraw = smooth(T.K_SENSE - T.KRAKEN + 0.3, T.K_FLEE - T.KRAKEN + 1.2, kt);
    kraken.arms.forEach((a, i) => {
      const rise = smooth(a.delay, a.delay + 1.6, kt);
      a.u.uRise.value = rise; a.u.uCurl.value = a.curl * (0.6 + 0.5 * rise) * (1 - withdraw * 0.6);
      a.u.uWithdraw.value = withdraw; a.u.uReach.value = 0.35 * Math.sin(now * 0.7 + i) * rise;
      if (kt > a.delay && kt < a.delay + 0.1) once('arm' + i, () => { SND.slither(a.holder, 0.7); a.holder.getWorldPosition(tA); spawnBurst(tA, 0xbfa58a, 60, 0.9, 0.08, 2.4, 0.9); });
    });
    if (kt > 0.4 && kt < 6) { if (Math.random() < dt * 1.2) SND.creak(kraken.arms[(Math.random() * 8) | 0].holder); }
    if (t > T.K_SENSE + 0.3) once('armsBack', () => { kraken.arms.forEach((a, i) => setTimeout(() => SND.slither(a.holder, 0.5), i * 90)); });
  }
  // body
  const bt = t - T.KBODY, bvis = S.running && bt > 0 && t < T.KRAKEN_END + 0.5;
  kBody.grp.visible = bvis;
  if (!bvis) return;
  once('kbodyIn', () => {
    kBody.dir.copy(S.fwdFlat); kBody.start.copy(S.head).addScaledVector(kBody.dir, 9.5); kBody.start.y = -3.5;
    SND.groan(kBody.grp, 1.0, 0.7); SND.braam(0.55, 32.7); buzz(0.5, 500);
  });
  kBody.u.uBreath.value = 0.5 + 0.5 * Math.sin(now * 1.4);
  const rise = smooth(0, 2.2, bt), fleeK = smooth(T.K_FLEE - T.KBODY, T.K_FLEE - T.KBODY + 2.2, bt), sense = smooth(T.K_SENSE - T.KBODY, T.K_SENSE - T.KBODY + 0.6, bt);
  const P = kBody.grp.position;
  P.copy(kBody.start); P.y = -3.5 + rise * 5.1 + Math.sin(now * 0.8) * 0.15;
  // panic: jets backwards, up and away, trailing ink
  P.addScaledVector(kBody.dir, fleeK * fleeK * 22); P.y += fleeK * 7;
  tA.copy(S.head); tA.y = P.y + (S.head.y - P.y) * 0.4;
  kBody.grp.lookAt(tA.x, P.y, tA.z);
  kBody.grp.rotateX(-0.15 + fleeK * 0.9);
  // the eyes find you... then slide down to look at the seabed, beneath you
  kBody.eyes.forEach((e, i) => {
    e.parent.updateWorldMatrix(true, false);
    tB.copy(S.head); tC.copy(S.head).addScaledVector(kBody.dir, -1.5); tC.y = -2.5;   // under you
    tB.lerp(tC, sense); e.lookAt(tB);
  });
  if (t > T.K_SENSE) once('kSense', () => { SND.silence(0.9, 0.15); SND.thump(28, 0.9, 1.8); S.shake = Math.max(S.shake, 0.25); });
  if (t > T.K_FLEE) once('kFlee', () => {
    SND.whoosh(kBody.grp, 1.0, 1.6); SND.noiseHit({ dur: 1.6, f: 140, f2: 60, type: 'lowpass', vol: 0.8, at: kBody.grp });
    ink.age = 0; ink.p.visible = true; ink.p.position.copy(P); const pa = ink.p.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setXYZ(i, 0, 0, 0); pa.needsUpdate = true;
  });
}
export function updateInk(dt) {
  if (!ink.p.visible) return;
  ink.age += dt; const pa = ink.p.geometry.attributes.position, k = 1 - Math.exp(-ink.age * 1.4);
  for (let i = 0; i < pa.count; i++) { const v = ink.vel[i]; pa.setXYZ(i, v.x * k * 2.2, v.y * k * 2.2, v.z * k * 2.2); }
  pa.needsUpdate = true; ink.p.material.opacity = 0.85 * smooth(0, 0.2, ink.age) * (1 - smooth(3, 6, ink.age));
  if (ink.age > 6) ink.p.visible = false;
}

// =====================================================================
// THE COIL: one thin tentacle tip finds your wrist and wraps it, twice
// =====================================================================
function dynTube(nSeg, nRad, mat) {
  const pos = new Float32Array((nSeg + 1) * (nRad + 1) * 3), idx = [];
  for (let i = 0; i < nSeg; i++) for (let j = 0; j < nRad; j++) { const a = i * (nRad + 1) + j, b = a + nRad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return { m, nSeg, nRad };
}
const _n = V(), _b = V(), _t = V(), _p = V();
function setTube(tube, pts, rFn) {
  const { m, nSeg, nRad } = tube, P = m.geometry.attributes.position, Nn = m.geometry.attributes.normal; let prevN = null;
  for (let i = 0; i <= nSeg; i++) {
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, nSeg)]; _t.subVectors(b, a).normalize();
    if (!prevN) { _n.set(0, 1, 0); if (Math.abs(_t.y) > 0.9) _n.set(1, 0, 0); _n.sub(_p.copy(_t).multiplyScalar(_n.dot(_t))).normalize(); prevN = V().copy(_n); }
    else { _n.copy(prevN).sub(_p.copy(_t).multiplyScalar(prevN.dot(_t))).normalize(); prevN.copy(_n); }
    _b.crossVectors(_t, _n); const r = rFn(i / nSeg);
    for (let j = 0; j <= nRad; j++) { const ang = j / nRad * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang), k = i * (nRad + 1) + j;
      const nx = _n.x * c + _b.x * s, ny = _n.y * c + _b.y * s, nz = _n.z * c + _b.z * s;
      P.setXYZ(k, pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); Nn.setXYZ(k, nx, ny, nz); }
  }
  P.needsUpdate = true; Nn.needsUpdate = true; m.geometry.computeBoundingSphere();
}
const coilMat = new THREE.MeshStandardMaterial({ color: 0x8a2234, roughness: 0.35, emissive: 0x1a0308 });
const coil = dynTube(90, 10, coilMat); scene.add(coil.m); coil.m.visible = false;
const coilPts = Array.from({ length: 91 }, () => V());
const coilFrom = V();
export function updateCoil(dt, t, now) {
  const ct = t - T.WRIST, vis = S.running && ct > -0.8 && ct < 2.4;
  coil.m.visible = vis; if (!vis) return;
  once('coilIn', () => { coilFrom.copy(S.head).addScaledVector(S.rightFlat, -0.9).addScaledVector(S.fwdFlat, 1.6); coilFrom.y = 0; });
  HAND.wrist.getWorldPosition(tA);
  const reach = smooth(-0.8, 0.2, ct), wrap = smooth(0.0, 0.7, ct), release = smooth(1.5, 2.3, ct);
  // build the curve: from the seabed, up to the wrist, then a helix around it
  tB.copy(HAND.along).normalize();                                        // wrist axis
  tC.copy(HAND.up).normalize(); tD.crossVectors(tB, tC).normalize();
  const nReach = 50, nHelix = 40, R = 0.055 * (1 - release * 0.4) + (1 - wrap) * 0.05;
  for (let i = 0; i <= 90; i++) {
    if (i <= nReach) { // the reaching strand, lagging slightly so it reads as muscle, not wire
      const s = i / nReach, sway = Math.sin(now * 2.2 + s * 6) * 0.12 * (1 - s);
      coilPts[i].lerpVectors(coilFrom, tA, s * reach); coilPts[i].y += Math.sin(s * Math.PI) * 0.6 * reach; coilPts[i].x += sway; coilPts[i].z += sway * 0.6;
      if (s * reach >= 0.999) coilPts[i].addScaledVector(tC, R);
    } else { // two turns around the wrist, tightening
      const s = (i - nReach) / nHelix, a = s * Math.PI * 4 * wrap, along = (s - 0.5) * 0.11;
      coilPts[i].copy(tA).addScaledVector(tB, along).addScaledVector(tC, Math.cos(a) * R).addScaledVector(tD, Math.sin(a) * R);
      coilPts[i].lerp(coilPts[nReach], 1 - wrap);
    }
    if (release > 0) coilPts[i].y -= release * release * 1.2 * (i / 90);
  }
  setTube(coil, coilPts, s => (s < 0.55 ? 0.05 - s * 0.05 : 0.022 - (s - 0.55) * 0.03) * (1 - release * 0.3));
  if (ct > 0.1) once('coilGrip', () => { SND.squeeze(HAND.wrist); buzz(0.8, 900); S.warn = 'PRESSURE ON WRIST'; });
  if (ct > 0.7) once('coilPulse', () => buzz(1.0, 400));
}

// =====================================================================
// THE PARASITE: lands on the back of your hand, crawls to your wrist, grows, lets go
// =====================================================================
export const parasite = (() => {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); grp.visible = false; scene.add(grp);
  const shellM = new THREE.MeshPhysicalMaterial({ color: 0x3c4a52, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.2, emissive: 0x0b2c2a });
  const segs = [], spots = [];
  const spotM = new THREE.MeshBasicMaterial({ color: 0x5fffe0 });
  for (let i = 0; i < 9; i++) {
    const s = i / 8, w = 0.016 * Math.sin(Math.PI * (0.12 + s * 0.8)) + 0.004;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), shellM); seg.scale.set(w * 1.5, w * 0.6, 0.0075); seg.position.z = 0.03 - s * 0.06; body.add(seg); segs.push(seg);
    if (i > 0 && i < 8) for (const sd of [-1, 1]) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 4), spotM); sp.position.set(sd * w * 0.8, w * 0.5, seg.position.z); body.add(sp); spots.push(sp); }
  }
  // legs: seven pairs, jointed
  const legM = new THREE.MeshStandardMaterial({ color: 0x2a3338, roughness: 0.4 });
  const legs = [];
  for (let i = 1; i < 8; i++) for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * 0.012, -0.002, 0.03 - i / 8 * 0.06); body.add(hip);
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0016, 0.014, 4).translate(0, -0.007, 0), legM); femur.rotation.z = sd * 1.9; hip.add(femur);
    const knee = new THREE.Group(); knee.position.set(sd * 0.013, 0.005, 0); hip.add(knee);
    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0012, 0.014, 4).translate(0, -0.007, 0), legM); tibia.rotation.z = sd * 0.4; knee.add(tibia);
    legs.push({ hip, sd, i });
  }
  // antennae and tail-paddles
  for (const sd of [-1, 1]) {
    const an = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(sd * 0.004, 0, 0.034), V(sd * 0.015, 0.006, 0.055), V(sd * 0.03, 0.002, 0.07)]), 10, 0.0006, 4), legM); body.add(an);
    const up = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), shellM); up.scale.set(0.006, 0.0015, 0.012); up.position.set(sd * 0.006, 0, -0.036); up.rotation.y = sd * 0.4; body.add(up);
  }
  const glow = glowSprite(0x5fffe0, 0.09, 0.6); glow.position.y = 0.01; body.add(glow);
  grp.scale.setScalar(1.4);
  return { grp, body, legs, spots, glow, shellM, from: V(), vel: V() };
})();
export function updateParasite(dt, t, now) {
  const pt = t - T.PARASITE, vis = S.running && pt > 0 && pt < 5.2;
  parasite.grp.visible = vis; if (!vis) return;
  HAND.tip.getWorldPosition(tA); HAND.mid.getWorldPosition(tB); HAND.wrist.getWorldPosition(tC);
  const land = smooth(0, 0.7, pt), crawl = smooth(0.8, 2.6, pt), grow = smooth(1.8, 3.4, pt), drop = smooth(3.6, 5.2, pt);
  once('paraIn', () => { parasite.from.copy(tA).addScaledVector(S.fwd, 0.4).add(tD.set(0.15, 0.5, 0)); SND.skitter(HAND.wrist, 4, 0.5); });
  // path: fingertip → back of hand → wrist (the gauge)
  if (crawl < 0.5) tD.lerpVectors(tA, tB, crawl * 2); else tD.lerpVectors(tB, tC, crawl * 2 - 1);
  tD.addScaledVector(HAND.up, 0.012 + 0.01 * grow);
  const P = parasite.grp.position;
  if (drop > 0) { // lets go and swims off into the dark, a little bigger than it was
    once('paraOff', () => { parasite.vel.copy(S.fwd).multiplyScalar(0.6).add(tA.set(0, 0.35, 0)); SND.skitter(parasite.grp, 6, 0.4); SND.noiseHit({ dur: 0.3, f: 1200, f2: 300, q: 3, vol: 0.4, at: parasite.grp }); });
    P.addScaledVector(parasite.vel, dt); parasite.body.rotation.z += dt * 2;
  } else P.lerpVectors(parasite.from, tD, land);
  // orient: belly to skin, head along the path
  if (drop === 0) {
    tA.copy(crawl < 0.5 ? tB : tC).sub(P); if (tA.lengthSq() < 1e-8) tA.copy(HAND.along);
    parasite.grp.up.copy(HAND.up); parasite.grp.lookAt(tB.copy(P).add(tA));
  }
  const s = 1 + grow * 0.75 + Math.sin(now * 9) * 0.04 * grow;
  parasite.body.scale.set(s, s * (1 + Math.sin(now * 4) * 0.08 * grow), s);
  // legs ripple in a metachronal wave while it crawls
  const moving = crawl > 0 && crawl < 1 ? 1 : 0.15;
  parasite.legs.forEach(l => { l.hip.rotation.x = Math.sin(now * 22 - l.i * 0.9 + (l.sd > 0 ? Math.PI : 0)) * 0.6 * moving; l.hip.rotation.z = l.sd * (0.1 + Math.sin(now * 22 - l.i * 0.9) * 0.15 * moving); });
  const pulse = 0.5 + 0.5 * Math.sin(now * 5);
  parasite.spots.forEach((sp, i) => sp.scale.setScalar(1 + grow * (0.5 + 0.5 * Math.sin(now * 6 + i))));
  parasite.glow.material.opacity = 0.25 + grow * 0.5 * pulse;
  parasite.glow.getWorldPosition(fillLight.position); fillLight.color.setHex(0x5fffe0); fillLight.intensity = 0.3 + grow * 1.2 * pulse;
  if (crawl > 0.05 && crawl < 0.95 && Math.random() < dt * 4) { SND.skitter(HAND.wrist, 3, 0.25); buzz(0.15, 30); }
  if (pt > 1.9) once('paraGrow', () => { S.warn = 'FOREIGN ORGANISM ON SUIT'; SND.noiseHit({ dur: 0.8, f: 500, f2: 900, q: 6, vol: 0.3, at: HAND.wrist }); });
}
