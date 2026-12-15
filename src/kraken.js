// Deep Light · the kraken. The tentacle on your wrist is one of its arms. While it holds you, the rest of it
// comes up out of the sand in front of you: arms first, all around you, then the head, and two big red eyes
// that look straight at you from three metres away. Then the shark comes, and it is afraid, and it goes.
import { THREE, scene, U, S, T, rand, smooth, clamp, once, steer, glowSprite, spawnBurst, buzz, NOISE_GLSL, tA, tB, tC, tD, UP, V } from './core.js';
import * as SND from './audio.js';
import { bodyGeo, countershade, skinMat, DynTube, tentacleMat } from './anatomy.js';

// =====================================================================
// THE BODY: one lofted surface, arm crown → head → neck → mantle that leans back. Built along z, stood up.
// =====================================================================
const Z0 = -1.2, Z1 = 3.6;
const bodyG = (() => {
  const g = bodyGeo(Z0, Z1, 72, 40, s => {
    const z = Z0 + (Z1 - Z0) * s;
    const head = 1.0 * Math.exp(-(((z - 0.05) / 0.85) ** 2));
    const mantle = 1.15 * Math.pow(Math.sin(Math.PI * clamp((z - 0.35) / 3.25, 0, 1)), 0.6);
    const crown = 0.7 * Math.exp(-(((z + 0.85) / 0.5) ** 2));
    const k = 7, sm = Math.log(Math.exp(k * head) + Math.exp(k * mantle) + Math.exp(k * crown)) / k - Math.log(3) / k * 0.6;   // one skin, no creases between the parts
    const w = Math.max(sm, 0.035) * (1 + 0.025 * Math.sin(z * 9));
    return { w, h: w * 0.96, hb: w * 0.9, y: 0.14 * Math.max(0, z - 0.6) ** 2, sq: 2 };   // the mantle leans away from you
  });
  countershade(g, 0x3e0b16, 0x8a3236, -0.6, 0.5);   // dark back (+y here = away from you once stood up), paler face
  g.rotateX(-Math.PI / 2);                            // z → up; original +y → -z (behind)
  return g;
})();
const bodyM = skinMat({ axis: 'x', zHead: 3.6, zTail: -1.2, amp: 0.0, waves: 0.5, detail: 3.2, relief: 0.05, rough: 0.38, scars: 0.3,
  extraFrag: `diffuseColor.rgb *= 0.78 + 0.45 * smoothstep(0.55, 0.85, vnoise(vOP.xy * 9.0 + vOP.z * 5.0));               // papillae
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.45, 0.4), smoothstep(0.82, 0.95, vnoise(vOP.xy * 23.0)) * 0.35);` });

// =====================================================================
// THE EYES: big, wet, glowing red, with the horizontal bar pupil of an octopus
// =====================================================================
function eyeMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uGlow: { value: 0.6 }, uPupil: { value: 0.6 } }]), fog: true,
    vertexShader: `varying vec3 vP; varying vec3 vWN; varying vec3 vWP;
      #include <fog_pars_vertex>
      void main(){ vP = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime, uGlow, uPupil; varying vec3 vP; varying vec3 vWN; varying vec3 vWP;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}
      void main(){
        vec3 p = normalize(vP); vec2 q = p.xy; float r = length(q) / 0.8, ang = atan(q.y, q.x);
        float front = smoothstep(0.0, 0.2, p.z);
        float fib = fbm(vec2(ang * 8.0, r * 3.0 + uTime * 0.05)) * 0.6 + fbm(vec2(ang * 24.0, r * 7.0)) * 0.4;
        vec3 iris = mix(vec3(1.0, 0.25, 0.06), vec3(0.6, 0.02, 0.02), smoothstep(0.1, 0.85, r)) * (0.55 + 0.8 * fib);
        iris += vec3(1.0, 0.55, 0.2) * smoothstep(0.07, 0.0, abs(r - 0.36)) * 0.5;
        iris *= 1.0 - smoothstep(0.88, 1.0, r) * 0.8;
        // horizontal bar pupil, a little curved, softer at the ends
        float bw = 0.55 + 0.1 * uPupil, bh = 0.05 + 0.16 * uPupil;
        float py = q.y + 0.08 * q.x * q.x;
        float pupil = smoothstep(bh + 0.015, bh - 0.01, abs(py)) * smoothstep(bw + 0.05, bw - 0.08, abs(q.x)) * front;
        vec3 col = mix(iris, vec3(0.02, 0.0, 0.0), pupil);
        float vein = smoothstep(0.04, 0.0, abs(fbm(p.xy * 3.5 + p.z * 2.0) - 0.5));
        vec3 scl = mix(vec3(0.32, 0.06, 0.05), vec3(0.6, 0.05, 0.04), vein);
        float isIris = smoothstep(1.03, 0.97, r) * front;
        col = mix(scl, col, isIris);
        vec3 N = normalize(vWN), Vw = normalize(cameraPosition - vWP), L = normalize(vec3(0.3, 1.0, 0.4)), R = reflect(-Vw, N);
        float spec = pow(max(dot(R, L), 0.0), 160.0) * 1.8 + pow(max(dot(R, normalize(vec3(-0.5, 0.7, 0.6))), 0.0), 500.0);
        vec3 lit = col * (0.35 + 0.4 * max(dot(N, L), 0.0)) + col * isIris * (1.0 - pupil) * uGlow * 1.3 + vec3(1.0, 0.92, 0.9) * spec;
        gl_FragColor = vec4(lit, 1.0);
        #include <fog_fragment>
      }`,
  });
  return m;
}

export const kraken = (() => {
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body); grp.visible = false; scene.add(grp);
  body.add(new THREE.Mesh(bodyG, bodyM));
  // two eyes on the front-sides of the head, under heavy lids
  const eyes = [];
  for (const s of [-1, 1]) {
    const socket = new THREE.Group(); socket.position.set(s * 0.6, 0.12, 0.6); socket.rotation.y = s * 0.45; body.add(socket);
    const m = eyeMaterial(); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 40, 28), m); socket.add(ball);
    const lidG = new THREE.TorusGeometry(0.44, 0.14, 14, 40); lidG.scale(1.05, 0.72, 1.0);
    countershade(lidG, 0x4a0f1c, 0x6a2026, -0.3, 0.3);
    const lid = new THREE.Mesh(lidG, bodyM); lid.position.z = 0.1; socket.add(lid);
    const glow = glowSprite(0xff1a08, 2.4, 0.0); glow.material.depthWrite = false; glow.position.z = 0.6; socket.add(glow);
    eyes.push({ socket, ball, m, lid, glow, s });
  }
  // arms: one ring out of the sand around you, plus the crown under its head
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const tube = new DynTube(46, 10, tentacleMat(0xa03040, 0xf0c0b4)); tube.m.visible = false; scene.add(tube.m);
    arms.push({ tube, base: V(), inward: V(), side: V(), L: rand(5.6, 6.6), r0: rand(0.26, 0.36), ph: rand(0, 6), delay: i * 0.1, curl: rand(0.7, 0.93), crown: i >= 6 });
  }
  return { grp, body, eyes, arms, u: bodyM.userData.u, pos: V(), dir: V(), placed: false };
})();
export function resetKraken() { kraken.placed = false; kraken.grp.visible = false; kraken.arms.forEach(a => { a.tube.m.visible = false; }); }

const phi = (a, s, now, reach) => a.curl * (0.25 * s + 1.9 * s * s) * (1 + 0.35 * Math.sin(now * 0.8 + a.ph)) + Math.sin(now * 1.6 + a.ph - s * 5) * 0.18 * s + reach * s * 0.6;
export function updateKraken(dt, t, now) {
  const K = kraken, kt = t - T.KRAKEN, vis = S.running && kt > 0 && t < T.K_GONE + 0.5;
  K.grp.visible = vis; K.arms.forEach(a => { a.tube.m.visible = vis; });
  if (!vis) return;
  if (!K.placed) {   // it comes up in front of you, wherever you happen to be facing when it grips your wrist
    K.placed = true; K.dir.copy(S.fwdFlat);
    K.pos.copy(S.head).addScaledVector(S.fwdFlat, 4.4); K.pos.y = -4.6;
    const yaw = Math.atan2(S.fwdFlat.x, S.fwdFlat.z);
    K.arms.forEach((a, i) => {
      if (a.crown) { const sd = i === 6 ? -1 : 1; a.base.copy(K.pos).addScaledVector(S.rightFlat, sd * 1.32).addScaledVector(S.fwdFlat, -0.6); }
      else { const ang = yaw + [-2.3, -1.3, -0.68, 0.68, 1.3, 2.3][i], r = 3.1; a.base.set(S.head.x + Math.sin(ang) * r, 0, S.head.z + Math.cos(ang) * r); }
      a.base.y = 0; a.inward.copy(S.head).sub(a.base).setY(0).normalize(); a.side.crossVectors(UP, a.inward).normalize();
    });
    SND.subBoom(0.6); SND.slither(K.grp, 0.9);
  }
  // ---- the arms: burst out of the sand around you, curl over toward you, sway; sink back when it flees
  const flee = smooth(T.K_FLEE, T.K_GONE, t);
  K.arms.forEach((a, i) => {
    const rise = smooth(T.KRAKEN + a.delay, T.KRAKEN + a.delay + 1.3, t), sink = smooth(T.K_FLEE + a.delay * 0.3, T.K_FLEE + 1.2 + a.delay * 0.3, t);
    if (rise > 0.02) once('kArm' + i, () => { spawnBurst(tA.copy(a.base).setY(0.05), 0xa8b8a8, 45, 1.3, 0.06, 2, 0.8); if (i % 3 === 0) SND.slither(a.tube.m, 0.5); });
    // The two front arms grow from the crown and unfurl past the eyes.
    if (a.crown) {
      const side = i === 6 ? -1 : 1;
      a.base.copy(K.pos).addScaledVector(K.dir, -0.34).addScaledVector(tC.crossVectors(K.dir, UP), side * 0.46);
      a.base.y -= 0.55;
      for (let k = 0; k <= a.tube.nSeg; k++) {
        const s = k / a.tube.nSeg, curl = s * Math.PI;
        a.tube.pts[k].copy(a.base)
          .addScaledVector(tC, side * (1.18 * Math.sin(curl * 0.8) + 0.2 * s * Math.sin(now * 3 + curl)))
          .addScaledVector(K.dir, -s * (1.1 + 0.48 * Math.sin(now * 2 + a.ph)))
          .addScaledVector(UP, -0.44 * Math.sin(curl * 2) + 2.38 * s * s);
      }
      a.tube.ref.copy(K.dir);
      a.tube.update(s => 0.31 * (1 - s) + 0.018);
      return;
    }
    const n = a.tube.nSeg, ds = 1 / n, reach = smooth(T.K_STARE, T.TUG, t) * (1 - sink) * 0.6;
    let cx = 0, cy = 0;
    for (let k = 0; k <= n; k++) {
      const s = k / n;
      if (k > 0) { const f = phi(a, s - ds * 0.5, now, reach); cx += Math.cos(f) * ds * a.L; cy += Math.sin(f) * ds * a.L; }
      const sway = Math.sin(now * 1.1 + a.ph + s * 3) * 0.35 * s * s;
      a.tube.pts[k].copy(a.base).addScaledVector(UP, cx - (1 - rise + sink) * (a.L + 0.5)).addScaledVector(a.inward, cy).addScaledVector(a.side, sway);
    }
    a.tube.ref.copy(a.inward).negate();
    a.tube.update(s => a.r0 * (Math.pow(1 - s, 0.85) * 0.94 + 0.06) * (1 + 0.06 * Math.sin(now * 3 + s * 14 + a.ph)));
  });
  // ---- the body: rises slowly, sand pouring off it; leans in to look at you; then drops away
  steer(K.dir, 1.6, dt);
  const up = smooth(T.KBODY, T.K_STARE, t), lean = smooth(T.K_STARE, T.TUG, t) * (1 - flee);
  tA.copy(S.head).addScaledVector(K.dir, 4.4 - lean * 1.1); tA.y = THREE.MathUtils.lerp(-4.6, S.head.y - 0.35, up) - flee * flee * 6;
  tA.addScaledVector(K.dir, flee * 2.5);
  K.pos.lerp(tA, Math.min(dt * 5, 1)); K.grp.position.copy(K.pos);
  K.grp.lookAt(tB.copy(S.head).setY(K.pos.y)); K.body.rotation.z = Math.sin(now * 0.6) * 0.05; K.body.rotation.x = -0.1 * lean + Math.sin(now * 0.45) * 0.04;
  const br = 1 + 0.035 * Math.sin(now * 1.3); K.body.scale.set(br, 1 + 0.02 * Math.sin(now * 1.3 + 1), br);   // it breathes through the mantle
  if (t > T.KBODY) once('kBody', () => { SND.groan(K.grp, 0.9, 0.8); SND.rockGrind(K.grp, 0.6, 2.5); spawnBurst(tB.copy(K.pos).setY(0.1), 0x9aaa9a, 140, 2.2, 0.08, 2.6, 1.1); buzz(0.6, 500); });
  if (t > T.K_STARE) once('kStare', () => { SND.braam(0.55); SND.groan(K.grp, 0.7, 0.6); buzz(0.5, 300); });
  if (t > T.K_FLEE) once('kFlee', () => { SND.whoosh(K.grp, 0.9, 1.4); SND.subBoom(0.5); spawnBurst(tB.copy(K.pos).setY(0.2), 0x9aaa9a, 160, 2.6, 0.09, 2.4, 0.9); });
  if (t >= T.TUG) once('kWhip', () => {
    SND.whoosh(K.grp, 0.55, 0.46);
    SND.noiseHit({ f: 1250, f2: 110, dur: 0.42, vol: 0.48, delay: 0.27 });
    buzz(0.45, 140);
  });
  K.body.position.z = 0.52 * smooth(T.TUG, T.TUG + 0.32, t) * (1 - smooth(T.TUG + 0.36, T.TUG + 1.24, t));
  // ---- the eyes: they find you and stay on you; they glow brighter as it leans in, pupils squeeze to slits
  const stare = smooth(T.KBODY + 0.6, T.K_STARE + 0.4, t) * (1 - flee * 0.7);
  K.eyes.forEach(e => {
    e.ball.getWorldPosition(tC); e.ball.lookAt(tD.copy(S.head).addScaledVector(tB.set(Math.sin(now * 1.7 + e.s), Math.cos(now * 1.3), 0), 0.04 * (1 - stare)));
    e.m.uniforms.uTime.value = now; e.m.uniforms.uGlow.value = 0.5 + 1.1 * stare + 0.15 * Math.sin(now * 2.2);
    e.m.uniforms.uPupil.value = 0.9 - 0.75 * stare;
    e.glow.material.opacity = 0.18 + 0.5 * stare; e.glow.scale.setScalar(1.8 + 1.4 * stare);
    // a slow blink right as it settles on you
    const blink = Math.sin(clamp((t - (T.K_STARE + 0.9)) / 0.35, 0, 1) * Math.PI);
    e.lid.scale.set(1, 1 + blink * 0.9, 1);
  });
  K.u.uSwim.value += dt;
}
