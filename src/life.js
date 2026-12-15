// Deep Light · the beautiful ones: jellyfish, fish, mantas, the whale of light, and the dolphin that isn't.
import { THREE, scene, U, S, T, rand, smooth, clamp, glowTex, glowSprite, canvasTex, pointsMat, spawnBurst, tA, tB, tC, UP, V } from './core.js';

// =====================================================================
// JELLYFISH: translucent bells with canals and gonads, frilly oral arms, long tentacles
// =====================================================================
export const PALETTE = [0x58f3ff, 0xff5fd2, 0x9a7cff, 0x5dffc0, 0xffa0e0, 0x6fb6ff];
export const jellies = [], hitMeshes = [];
const bellGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
const BELL_V = `uniform float uTime, uPh; varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main(){ vec3 p = position; float k = clamp(1.0 - (p.y + 0.18) / 1.18, 0.0, 1.0);    // 0 crown → 1 margin
    float pulse = 0.5 + 0.5 * sin(uTime * 2.1 + uPh);
    float ang = atan(p.z, p.x);
    float r = 1.0 - 0.16 * pulse * pow(k, 1.5) + 0.035 * pow(k, 6.0) * sin(ang * 16.0);  // contraction + lappets
    p.xz *= r; p.y *= 1.0 + 0.1 * pulse * (1.0 - k); p.y -= 0.06 * pulse * k * k;
    vP = position; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const BELL_F = `uniform vec3 uColor; uniform float uGlow, uInner; varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0);
    float ang = atan(vP.z, vP.x), k = clamp(1.0 - (vP.y + 0.18) / 1.18, 0.0, 1.0);
    float canal = pow(abs(cos(ang * 4.0)), 60.0) * smoothstep(0.05, 0.9, k) + pow(abs(cos(ang * 8.0)), 120.0) * smoothstep(0.4, 1.0, k) * 0.6;
    float gon = smoothstep(0.17, 0.08, abs(length(vec2(cos(ang*2.0), k * 3.0 - 0.9)) - 0.55)) * smoothstep(0.6, 0.2, k);   // four horseshoe gonads
    float rim = smoothstep(0.86, 1.0, k);
    vec3 c = uColor * (0.18 + f * 1.5 + canal * 0.9 + gon * 1.3 + rim * 0.8) * (0.32 + uGlow * 1.7);
    float a = (0.08 + f * 0.75 + canal * 0.25 + gon * 0.35 + rim * 0.3) * (0.42 + 0.58 * uGlow) * uInner;
    gl_FragColor = vec4(c, a); }`;
const ARM_V = `uniform float uTime, uPh, uLen; varying float vS; varying float vX;
  void main(){ vec3 p = position; float s = -p.y / uLen; vS = s; vX = uv.x;
    p.x += sin(uTime * 1.3 + uPh - s * 5.0) * 0.18 * s * uLen; p.z += cos(uTime * 1.1 + uPh - s * 4.0) * 0.12 * s * uLen;
    p.x += sin(s * 40.0 + uTime * 3.0 + uPh) * 0.012 * (0.4 + s);      // frills
    vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; }`;
const ARM_F = `uniform vec3 uColor; uniform float uGlow; varying float vS; varying float vX;
  void main(){ float edge = pow(abs(vX - 0.5) * 2.0, 3.0); float fr = 0.5 + 0.5 * sin(vS * 90.0);
    gl_FragColor = vec4(uColor * (0.4 + edge * 1.2 + fr * 0.3) * (0.3 + uGlow * 1.4), (0.08 + edge * 0.35) * (1.0 - vS * 0.8) * (0.5 + 0.5 * uGlow)); }`;
const JN = 14;
for (let i = 0; i < JN; i++) {
  const col = new THREE.Color(PALETTE[i % PALETTE.length]), size = rand(0.32, 0.55), ph = rand(0, 10);
  const a = -Math.PI / 2 + (i / JN) * Math.PI * 2 + rand(-.15, .15), r = rand(2.8, 7);
  const group = new THREE.Group(); group.position.set(Math.cos(a) * r, rand(1.2, 3.2), Math.sin(a) * r);
  const u = { uColor: { value: col }, uGlow: { value: 0 }, uTime: U.uTime, uPh: { value: ph }, uInner: { value: 1 } };
  const mk = (inner) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...u, uInner: { value: inner } }, vertexShader: BELL_V, fragmentShader: BELL_F });
  const bellMat = mk(1), innerMat = mk(0.55);
  const bell = new THREE.Mesh(bellGeo, bellMat); bell.scale.setScalar(size); group.add(bell);
  const inner = new THREE.Mesh(bellGeo, innerMat); inner.scale.setScalar(size * 0.72); inner.position.y = -size * 0.05; group.add(inner);
  const core = glowSprite(col, size * 2.2, 0.35); core.material.fog = true; core.position.y = size * 0.25; group.add(core);
  // oral arms: 4 frilly ribbons under the bell
  const armMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: u.uColor, uGlow: u.uGlow, uTime: U.uTime, uPh: u.uPh, uLen: { value: size * 2.4 } }, vertexShader: ARM_V, fragmentShader: ARM_F });
  for (let k = 0; k < 4; k++) {
    const g = new THREE.PlaneGeometry(size * 0.22, size * 2.4, 1, 28); g.translate(0, -size * 1.2, 0);
    const m = new THREE.Mesh(g, armMat); m.rotation.y = k * Math.PI / 4 + 0.3; m.position.y = -size * 0.1; m.frustumCulled = false; group.add(m);
  }
  // tentacles from the margin
  const tentacles = [];
  for (let k = 0; k < 12; k++) {
    const n = 22, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.userData = { ang: (k / 12) * Math.PI * 2, len: size * rand(3, 6), n, ph: rand(0, 6) }; l.frustumCulled = false; group.add(l); tentacles.push(l);
  }
  const hit = new THREE.Mesh(new THREE.SphereGeometry(size * 1.7, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = -size * 0.4; hit.userData.jelly = i; group.add(hit); hitMeshes.push(hit);
  scene.add(group);
  jellies.push({ group, bell, core, u, tentacles, size, col, glow: 0, target: 0, lit: false, base: group.position.clone(), ph, off: V(), cw: 0, nextTouch: 0, flee: 0 });
}
export let litCount = 0;
export function resetJellies() { litCount = 0; jellies.forEach(j => { j.lit = false; j.target = 0; j.glow = 0; j.off.set(0, 0, 0); j.cw = 0; j.flee = 0; }); }
export function ignite(i, onChime) {
  const j = jellies[i]; if (j.lit) return;
  j.lit = true; j.target = 1; litCount++;
  j.group.getWorldPosition(tA); spawnBurst(tA, j.col, 70, 1.6, 0.05, 1.6);
  if (onChime) onChime(litCount - 1);
}
// jellies drift, pulse, glow; two curious ones come within reach in VR; hands push them away
export function updateJellies(dt, t, now, dim, touch, onTouch, onChime) {
  const curiousT = S.xr && S.running && ((t > 2.2 && t < 6.6) || (t > T.REEF + 1 && t < T.LURE + 1)) ? 1 : 0;
  jellies.forEach((j, ji) => {
    j.group.visible = !(t > T.LIGHTOUT + 1.5);
    j.cw += ((ji < 2 ? curiousT : 0) - j.cw) * Math.min(dt * 0.5, 1);
    tC.set(j.base.x, j.base.y + Math.sin(now * 0.45 + j.ph) * 0.25, j.base.z);
    if (j.cw > 0.001) { tB.copy(S.head).addScaledVector(S.fwdFlat, 0.62).addScaledVector(S.rightFlat, ji ? 0.32 : -0.3); tB.y = S.head.y - 0.22 + Math.sin(now * 0.7 + j.ph) * 0.06; tC.lerp(tB, j.cw); }
    j.group.position.copy(tC).add(j.off); j.group.scale.setScalar(1 - 0.45 * j.cw); j.group.rotation.y += dt * 0.15;
    j.off.multiplyScalar(1 - Math.min(dt * 0.35, 1));
    for (let k = 0; k < touch.n; k++) {
      const d = touch.p[k].distanceTo(j.group.position), R = j.size * j.group.scale.x * 1.25 + 0.05;
      if (d < R && t < T.LIGHTOUT) {
        tA.copy(j.group.position).sub(touch.p[k]).normalize(); j.off.addScaledVector(tA, (R - d) + dt * 1.2);
        if (!j.lit) ignite(ji, onChime);
        if (now > j.nextTouch) { j.nextTouch = now + 0.6; onTouch(j, ji, k); }
      }
    }
    const pulse = Math.sin(now * 2.1 + j.ph);
    j.glow += (j.target - j.glow) * Math.min(dt * 3, 1);
    const g = (j.glow + (j.lit ? 0.25 * Math.max(pulse, 0) : 0)) * (0.1 + 0.9 * Math.max(Math.min(dim, 1.2), 0.12));
    j.u.uGlow.value = g; j.core.material.opacity = 0.18 + g * 0.7; j.core.scale.setScalar(j.size * (2 + g * 2.5));
    j.tentacles.forEach(l => { const { ang, len, n, ph } = l.userData, p = l.geometry.attributes.position, r0 = j.size * (0.86 - 0.12 * (0.5 + 0.5 * pulse));
      for (let k = 0; k < n; k++) { const s = k / (n - 1), sw = Math.sin(now * 1.6 + ph - s * 4) * 0.14 * s;
        p.setXYZ(k, Math.cos(ang) * r0 * (1 - s * 0.4) + sw, -0.1 * j.size - s * len, Math.sin(ang) * r0 * (1 - s * 0.4) + Math.cos(now * 1.3 + ph - s * 3) * 0.12 * s); }
      p.needsUpdate = true; l.material.opacity = 0.16 + g * 0.45; });
  });
}

// =====================================================================
// FISH SCHOOL: swirls around you, then flees from something much bigger than the shark
// =====================================================================
const FN = 240;
const fishGeo = (() => {
  const L = 0.2, pts = [];
  for (let i = 0; i <= 16; i++) { const s = i / 16; pts.push(new THREE.Vector2(Math.max(0.036 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.8), 0.002), (s - 0.5) * L)); }
  const body = new THREE.LatheGeometry(pts, 12); body.rotateX(Math.PI / 2); body.scale(0.42, 1, 1);
  const P = Array.from(body.toNonIndexed().attributes.position.array);
  P.push(0, 0, -0.088, 0, 0.05, -0.165, 0, 0.004, -0.125, 0, 0, -0.088, 0, -0.004, -0.125, 0, -0.05, -0.165); // forked tail
  P.push(0, 0.026, 0.03, 0, 0.055, -0.025, 0, 0.024, -0.05);                                                 // dorsal fin
  P.push(0, -0.02, -0.02, 0, -0.038, -0.05, 0, -0.018, -0.06);                                              // anal fin
  P.push(0.014, -0.006, 0.05, 0.05, -0.02, 0.02, 0.014, -0.012, 0.025, -0.014, -0.006, 0.05, -0.05, -0.02, 0.02, -0.014, -0.012, 0.025); // pectorals
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
})();
const fishMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.75, roughness: 0.28, emissive: 0x03141a, side: THREE.DoubleSide });
export const fishU = { uPanic: { value: 0 } };
fishMat.onBeforeCompile = sh => {
  sh.uniforms.uT = U.uTime; sh.uniforms.uPanic = fishU.uPanic;
  sh.vertexShader = 'uniform float uT, uPanic;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.3;
    // countershading stripe + tail-driven swimming (faster when panicking)
    transformed.x += sin(uT * (15.0 + uPanic * 22.0) + ph - position.z * 20.0) * (0.024 + uPanic * 0.012) * smoothstep(0.07, -0.17, position.z);`);
};
export const fish = new THREE.InstancedMesh(fishGeo, fishMat, FN);
fish.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fish.frustumCulled = false; scene.add(fish);
const F = [], dummy = new THREE.Object3D();
for (let i = 0; i < FN; i++) {
  F.push({ th: rand(0, 6.28), r: rand(3.4, 6.4), h: rand(0.6, 3.4), sp: rand(0.45, 0.8), ph: rand(0, 10), lag: rand(0, 0.5), dx: 0, dz: 0 });
  fish.setColorAt(i, new THREE.Color().setHSL(rand(0.48, 0.62), rand(0.2, 0.55), rand(0.45, 0.8)));
}
export const school = { c: V(), spread: 1, scale: 0, flee: V(), fleeK: 0 };
export function updateFish(dt, t, now) {
  school.c.lerp(tA.set(S.head.x, 0, S.head.z), Math.min(dt * 0.6, 1));
  const fleeing = t > T.FISH_FLEE && t < T.REEF + 0.5;
  school.fleeK += ((fleeing ? 1 : 0) - school.fleeK) * Math.min(dt * (fleeing ? 0.9 : 0.4), 1);
  fishU.uPanic.value = clamp(school.fleeK * 1.4, 0, 1);
  const scaleT = (t < 3 || (t > T.FISH_FLEE + 3.5 && t < T.REEF + 1.2) || t > T.LIGHTOUT + 0.5) ? 0 : (t > T.REEF ? 0.75 : 1);
  school.scale += (scaleT - school.scale) * Math.min(dt * 1.2, 1);
  fish.visible = school.scale > 0.01;
  if (!fish.visible) return;
  for (let i = 0; i < FN; i++) {
    const f = F[i]; f.th += f.sp * dt * (1 - school.fleeK * 0.7);
    const run = Math.max(0, school.fleeK - f.lag * 0.3) * 26;                // the whole school streams away together
    const r = f.r * (1 + school.fleeK * 0.4), x = school.c.x + Math.cos(f.th) * r + school.flee.x * run, z = school.c.z + Math.sin(f.th) * r + school.flee.z * run;
    const y = f.h + Math.sin(now * 0.9 + f.ph) * 0.35 + school.fleeK * 1.2;
    dummy.position.set(x, y, z);
    if (school.fleeK > 0.3) dummy.lookAt(x + school.flee.x, y + 0.05, z + school.flee.z); else dummy.lookAt(x - Math.sin(f.th), y, z + Math.cos(f.th));
    dummy.scale.setScalar(school.scale); dummy.updateMatrix(); fish.setMatrixAt(i, dummy.matrix);
  }
  fish.instanceMatrix.needsUpdate = true;
}

// =====================================================================
// MANTA RAYS: thick wings, cephalic fins, white bellies, slow traveling wing-beats
// =====================================================================
const mantaTop = canvasTex(256, 256, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#111c26'); g.addColorStop(1, '#22323e'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,0,0,${rand(.04, .18)})`; x.fillRect(rand(0, 256), rand(0, 256), 2, 2); }
  for (const s of [-1, 1]) { x.fillStyle = 'rgba(200,215,220,.55)'; x.beginPath(); x.ellipse(128 + s * 52, 70, 34, 14, s * 0.5, 0, 7); x.fill(); } // shoulder marks
});
const mantaBelly = canvasTex(256, 256, (x) => {
  x.fillStyle = '#d9e2e4'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(20,30,40,${rand(.2, .6)})`; x.beginPath(); x.ellipse(rand(80, 176), rand(90, 190), rand(3, 10), rand(2, 7), 0, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(40,50,60,.5)'; x.lineWidth = 3; for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * (30 + k * 6), 70 + k * 12); x.lineTo(128 + s * (44 + k * 6), 66 + k * 12); x.stroke(); }
});
function makeManta() {
  const wing = (yOff) => {
    const g = new THREE.PlaneGeometry(4.6, 2.6, 36, 14); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), ax = Math.abs(x) / 2.3, w = Math.pow(Math.max(0, 1 - ax), 0.75) * 1.2 + 0.05;
      const sweep = -ax * 0.85 + 0.35; p.setZ(i, (-z / 1.3) * w + sweep);
      const thick = (1 - Math.min(ax * 2.2, 1)) * 0.2 * (1 - Math.abs(z / 1.3));
      p.setY(i, yOff > 0 ? thick : -thick * 0.6);
    }
    g.computeVertexNormals(); return g;
  };
  const u = { uT: { value: 0 } };
  const mk = (map) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.uniforms.uT = u.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float ax = abs(position.x); transformed.y += sin(uT*1.6 - ax*0.8) * pow(ax, 1.4) * 0.34; transformed.z += sin(uT*1.6 - ax*0.8 - 1.2) * pow(ax, 1.6) * 0.06;`); };
    return m; };
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(wing(1), mk(mantaTop)), new THREE.Mesh(wing(-1), mk(mantaBelly)));
  // cephalic fins: curled lobes either side of the mouth
  const lobeM = new THREE.MeshStandardMaterial({ color: 0x18242e, roughness: 0.6, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const lg = new THREE.CylinderGeometry(0.03, 0.11, 0.62, 8, 4, true, 0, Math.PI * 1.3); lg.rotateX(Math.PI / 2); const l = new THREE.Mesh(lg, lobeM); l.position.set(s * 0.32, 0.02, 0.62); l.rotation.y = s * 0.25; grp.add(l); }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.035, 2.4, 6), lobeM); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0, -2.0); grp.add(tail);
  scene.add(grp);
  return { grp, u, a: rand(0, 6.28), r: rand(9, 14), y: rand(5, 8.5), sp: rand(0.1, 0.16) * (Math.random() < .5 ? 1 : -1), ph: rand(0, 6) };
}
export const mantas = [makeManta(), makeManta(), makeManta()];
export function updateMantas(dt, t, now) {
  mantas.forEach(m => {
    const panic = t > T.FISH_FLEE && t < T.REEF;
    m.u.uT.value += dt * (panic ? 2.2 : 1); m.a += m.sp * dt * (panic ? 3 : 1);
    const x = school.c.x + Math.cos(m.a) * m.r, z = school.c.z + Math.sin(m.a) * m.r, y = m.y + Math.sin(now * 0.3 + m.ph) * 0.6 + (panic ? 6 : 0);
    m.grp.position.lerp(tA.set(x, y, z), Math.min(dt * 2, 1)); const s = Math.sign(m.sp);
    m.grp.lookAt(m.grp.position.x - Math.sin(m.a) * s, m.grp.position.y, m.grp.position.z + Math.cos(m.a) * s); m.grp.rotateZ(-0.25 * s);
    m.grp.visible = t < T.FISH_FLEE + 4 || (t > T.REEF + 2 && t < T.LIGHTOUT + 1);
  });
}

// =====================================================================
// THE WHALE OF LIGHT: a glass-like body with flowing bioluminescent pleats, plus a cloud of sparks
// =====================================================================
export const whale = (() => {
  const L = 20, R = 2.3;
  const prof = u => (u < 0.22 ? Math.sin((u / 0.22) * Math.PI / 2) : Math.pow(1 - (u - 0.22) / 0.78, 1.25)) * 0.94 + 0.06;
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const uAlpha = { value: 0 }, uSwim = { value: 0 };
  // translucent body
  const pts = []; for (let i = 0; i <= 60; i++) { const u = i / 60; pts.push(new THREE.Vector2(Math.max(R * prof(u), 0.02), L / 2 - u * L)); }
  const bodyG = new THREE.LatheGeometry(pts.reverse(), 48); bodyG.rotateX(Math.PI / 2); bodyG.scale(1, 0.78, 1);
  const WV = `uniform float uTime, uSwim; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ vec3 p = position; float u = clamp((${(L / 2).toFixed(1)} - p.z) / ${L.toFixed(1)}, 0.0, 1.0);
      p.y += sin(uSwim - u * 5.0) * 1.1 * u * u; vP = position;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
  const bodyM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uSwim, uAlpha }, vertexShader: WV,
    fragmentShader: `uniform float uTime, uAlpha; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5);
        float u = clamp((${(L / 2).toFixed(1)} - vP.z) / ${L.toFixed(1)}, 0.0, 1.0);
        float belly = smoothstep(0.1, -0.8, vP.y);
        float pleat = pow(abs(sin(atan(vP.y, vP.x) * 22.0)), 18.0) * belly * smoothstep(0.55, 0.05, u);   // ventral pleats
        float flow = pow(0.5 + 0.5 * sin(u * 34.0 - uTime * 4.0 + vP.x * 2.0), 6.0);                          // light flowing nose → tail
        float spots = pow(0.5 + 0.5 * sin(vP.x * 9.0) * sin(vP.z * 7.0 + uTime), 12.0) * (1.0 - belly);
        vec3 c = mix(vec3(0.35,0.95,1.0), vec3(0.6,0.45,1.0), u) * (f * 1.1 + pleat * 1.4 + flow * 0.5 + spots * 0.6);
        gl_FragColor = vec4(c, uAlpha * (f * 0.55 + pleat * 0.5 + flow * 0.18 + spots * 0.3)); }` });
  grp.add(new THREE.Mesh(bodyG, bodyM));
  // pectoral fins + flukes as glowing sheets
  const sheet = (verts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.computeVertexNormals(); return g; };
  const finM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uSwim, uAlpha },
    vertexShader: WV, fragmentShader: `uniform float uAlpha, uTime; varying vec3 vP; void main(){ float e = 0.5 + 0.5 * sin(length(vP.xz) * 6.0 - uTime * 3.0);
      gl_FragColor = vec4(vec3(0.45,0.9,1.0) * (0.6 + e), uAlpha * (0.22 + 0.25 * e)); }` });
  for (const s of [-1, 1]) grp.add(new THREE.Mesh(sheet([s * 1.9, -0.8, 4.4, s * 7.2, -2.2, 1.6, s * 2.0, -0.9, 2.4, s * 7.2, -2.2, 1.6, s * 6.8, -2.3, 0.6, s * 2.0, -0.9, 2.4]), finM));
  grp.add(new THREE.Mesh(sheet([0, 0, -9.6, 4.8, 0.2, -11.6, 0, 0, -10.6, 0, 0, -9.6, -4.8, 0.2, -11.6, 0, 0, -10.6, 4.8, 0.2, -11.6, 2.4, 0, -11.2, 0, 0, -10.6, -4.8, 0.2, -11.6, -2.4, 0, -11.2, 0, 0, -10.6]), finM));
  // spark cloud
  const P = [], AU = [], AS = [];
  for (let i = 0; i < 7000; i++) { const u = Math.random(), r = R * prof(u) * rand(0.85, 1.02), th = rand(0, 6.28); P.push(Math.cos(th) * r, Math.sin(th) * r * 0.78, L / 2 - u * L); AU.push(u); AS.push(Math.random()); }
  for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { P.push(s * R * 0.8, -0.2 + rand(-.07, .07), L / 2 - 0.13 * L + rand(-.07, .07)); AU.push(-1); AS.push(Math.random()); } // eyes
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(AU, 1)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(AS, 1));
  const m = pointsMat(`uniform float uTime, uPx, uAlpha, uSwim; attribute float aU, aSeed; varying vec3 vC; varying float vA;
    void main(){ vec3 p = position; float u = max(aU, 0.); p.y += sin(uSwim - u*5.0) * 1.1 * u*u;
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (aU < 0. ? 0.24 : (0.06 + aSeed*0.1)) * uPx / -mv.z; gl_Position = projectionMatrix*mv;
      vA = uAlpha * 0.55 * (0.35 + 0.65*pow(0.5+0.5*sin(uTime*2. + aSeed*30. - u*8.), 2.));
      vC = aU < 0. ? vec3(1.) : mix(vec3(0.45,0.98,1.0), vec3(0.6,0.45,1.0), smoothstep(0.1, 1.0, u)); }`, { uAlpha, uSwim });
  const sp = new THREE.Points(g, m); sp.frustumCulled = false; grp.add(sp);
  return { grp, uAlpha, uSwim, pos: V(), dir: V(), speed: 0, look: 0 };
})();

// =====================================================================
// THE DOLPHIN: beautiful... then its jaw keeps extending
// =====================================================================
export const dolphin = (() => {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); grp.visible = false; scene.add(grp);
  const u = { uSwim: { value: 0 }, uMorph: { value: 0 }, uTime: U.uTime };
  const skinTex = canvasTex(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5d6e7c'); g.addColorStop(0.5, '#7d8d98'); g.addColorStop(1, '#5d6e7c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '30,40,50' : '220,230,235'},${rand(.02, .07)})`; x.beginPath(); x.ellipse(rand(0, w), rand(0, h), rand(3, 30), rand(1, 4), 0, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 30; i++) { x.beginPath(); const sx = rand(0, w), sy = rand(0, h); x.moveTo(sx, sy); x.lineTo(sx + rand(10, 40), sy + rand(-3, 3)); x.stroke(); } // rake marks
  });
  const mat = new THREE.MeshStandardMaterial({ map: skinTex, vertexColors: true, roughness: 0.3, metalness: 0.05, emissive: 0x0b1216 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uSwim, uMorph, uTime; varying float vZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vZ = position.z;
      float tz = clamp((0.4 - position.z) / 1.6, 0., 1.);
      transformed.y += sin(uSwim - position.z * 2.2) * 0.11 * tz * tz;                       // dolphins swim with up-down tail beats
      // wrongness: a twitch that runs through the body in jerks
      float jerk = step(0.6, fract(sin(floor(uTime * 9.0) * 12.9) * 437.5));
      transformed.x += uMorph * jerk * sin(position.z * 7.0 + uTime * 30.0) * 0.035;
      transformed.y += uMorph * 0.02 * sin(position.z * 23.0 + uTime * 17.0);`);
    sh.fragmentShader = 'uniform float uMorph, uTime; varying float vZ;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      // skin greys out and darkens; veins show through
      float vein = pow(abs(sin(vZ * 31.0 + sin(vZ * 7.0) * 3.0 + vMapUv.y * 20.0)), 30.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45,0.42,0.44) + vec3(0.25,0.02,0.04) * vein, uMorph);`);
  };
  const colorize = (g, top = 0x56656f, belly = 0xe2e6e8) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3), T0 = new THREE.Color(top), B0 = new THREE.Color(belly), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) { tmp.copy(B0).lerp(T0, smooth(-0.1, 0.06, p.getY(i))); c.set([tmp.r, tmp.g, tmp.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  // body profile along z (tail -1.3 → beak tip +1.15): tail stock, torso, melon, short rostrum
  const prof = (z) => { const s = (z + 1.3) / 2.45;
    const base = 0.27 * Math.pow(Math.sin(Math.PI * clamp(s * 0.92 + 0.04, 0, 1)), 0.6) + 0.022 * Math.exp(-Math.pow((s - 0.8) / 0.05, 2));
    const beakR = 0.065 * (1 - clamp((s - 0.9) / 0.1, 0, 1) * 0.65);
    return Math.max(THREE.MathUtils.lerp(base, beakR, smooth(0.855, 0.905, s)), 0.01); };
  const pts = []; for (let i = 0; i <= 50; i++) { const z = -1.3 + (i / 50) * 2.45; pts.push(new THREE.Vector2(prof(z), z)); }
  const bodyG = new THREE.LatheGeometry(pts, 32); bodyG.rotateX(Math.PI / 2);
  { const p = bodyG.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) * 0.86); if (z > 0.75 && p.getY(i) > 0) p.setY(i, p.getY(i) * 1.15); } bodyG.computeVertexNormals(); }
  body.add(new THREE.Mesh(colorize(bodyG), mat));
  const fin = (verts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(verts.length / 3 * 2).fill(0.5), 2)); g.computeVertexNormals(); return colorize(g); };
  const finM = mat.clone(); finM.side = THREE.DoubleSide; finM.onBeforeCompile = mat.onBeforeCompile;
  body.add(new THREE.Mesh(fin([0, 0.24, 0.15, 0, 0.24, -0.25, 0, 0.55, -0.35, 0, 0.24, 0.15, 0, 0.55, -0.35, 0, 0.42, -0.05]), finM));                                       // dorsal (falcate)
  for (const s of [-1, 1]) body.add(new THREE.Mesh(fin([s * 0.18, -0.12, 0.55, s * 0.18, -0.12, 0.32, s * 0.55, -0.3, 0.2]), finM));                                       // flippers
  body.add(new THREE.Mesh(fin([0, 0, -1.22, 0.42, 0, -1.48, 0.2, 0, -1.36, 0, 0, -1.22, -0.42, 0, -1.48, -0.2, 0, -1.36, 0.2, 0, -1.36, 0, 0, -1.3, 0, 0, -1.22, -0.2, 0, -1.36, 0, 0, -1.3, 0, 0, -1.22]), finM)); // flukes
  // mouth: the lower jaw is its own piece. It extends, opens, and the teeth come.
  const mouthLine = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 4, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2a3036 }));
  mouthLine.rotation.set(Math.PI / 2, 0, Math.PI); mouthLine.position.set(0, -0.015, 1.03); body.add(mouthLine);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.03, 0.88); body.add(jaw);
  const jawG = new THREE.ConeGeometry(0.06, 0.32, 14, 4, false, 0, Math.PI); jawG.rotateX(Math.PI / 2); jawG.rotateZ(Math.PI); jawG.translate(0, 0, 0.16);
  const jawMesh = new THREE.Mesh(colorize(jawG, 0x6a767e, 0xd8dcde), mat); jaw.add(jawMesh);
  const gum = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a0a10, roughness: 0.35 }));
  gum.scale.set(0.9, 0.5, 2.4); gum.position.set(0, -0.005, 0.15); jaw.add(gum);
  const toothM = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.3, emissive: 0x111008 });
  const teeth = new THREE.Group(); body.add(teeth);
  const toothG = new THREE.ConeGeometry(0.008, 0.045, 5);
  for (let i = 0; i < 16; i++) { // upper rows
    const s = i / 15, z = 0.88 + s * 0.26, x = (0.05 - s * 0.03) * (i % 2 ? 1 : -1);
    const tt = new THREE.Mesh(toothG, toothM); tt.rotation.x = Math.PI; tt.position.set(x, -0.04, z); teeth.add(tt);
  }
  const jawTeeth = new THREE.Group(); jaw.add(jawTeeth);
  for (let i = 0; i < 22; i++) { const s = i / 21, z = s * 0.4, x = (0.045 - s * 0.025) * (i % 2 ? 1 : -1); const tt = new THREE.Mesh(toothG, toothM); tt.scale.y = 1.5; tt.position.set(x, 0.02, z); jawTeeth.add(tt); }
  // eyes: kind and dark-brown... then black and too large
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x1a1008, roughness: 0.05, metalness: 0.3, emissive: 0x000000 });
  const eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), eyeM); e.position.set(s * 0.158, 0.025, 0.69); body.add(e); eyes.push(e); }
  return { grp, body, u, jaw, teeth, jawTeeth, eyes, eyeM, pos: V(), vel: V(), dir: V(), mode: 0 };
})();
