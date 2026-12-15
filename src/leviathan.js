// Deep Light · the Leviathan. The seabed you have been standing on all along.
//   A · the seabed awakens   B · the eye opens   C · it turns over   D · it swallows you
import { THREE, scene, U, S, T, rand, smooth, clamp, once, steer, glowSprite, glowTex, canvasTex, normalFromHeight, scaleHeight, hash,
  spawnBurst, buzz, levLight, lureLight, tA, tB, tC, tD, tQ, UP, V } from './core.js';
import { ground, groundYaw, groundRoll, EYE_AT, W, rocks, silt, snow, sandTex } from './world.js';
import * as SND from './audio.js';

// =====================================================================
// SKIN: overlapping scales, wet sheen, bioluminescent pores. Shared by lids, lips, head and jaws.
// =====================================================================
const SC_N = [14, 18];
const skinMap = canvasTex(512, 512, (x, w, h) => {
  const img = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h, s = scaleHeight(u, v, SC_N[0], SC_N[1]), k = hash(Math.floor(u * SC_N[0] + (Math.floor(v * SC_N[1]) % 2) * 0.5), Math.floor(v * SC_N[1]));
    const edge = s < 0.08 ? 1 : 0, n = hash(i, j) * 0.12;
    const r = (0.07 + s * 0.16 + k * 0.05 + n) * 255, g = (0.1 + s * 0.2 + k * 0.04 + n) * 255, b = (0.1 + s * 0.17 + n) * 255;
    img.data.set([r * (1 - edge * 0.7), g * (1 - edge * 0.7), b * (1 - edge * 0.7), 255], (j * w + i) * 4);
  }
  x.putImageData(img, 0, 0);
}, { repeat: [6, 3] });
const skinNorm = normalFromHeight(512, 512, (u, v) => scaleHeight(u, v, SC_N[0], SC_N[1]) + hash(Math.floor(u * 512), Math.floor(v * 512)) * 0.03, 6, [6, 3]);
const poreMap = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  for (let r = 0; r < SC_N[1]; r++) for (let c = 0; c < SC_N[0]; c++) {
    if (hash(c * 3.1, r * 7.7) < 0.72) continue;
    const cx = (c + 0.5 + (r % 2) * 0.5) / SC_N[0] * w, cy = (r + 0.85) / SC_N[1] * h, g = x.createRadialGradient(cx, cy, 0, cx, cy, 9);
    g.addColorStop(0, 'rgba(120,255,225,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - 10, cy - 10, 20, 20);
  }
}, { repeat: [6, 3] });
export const L = { uSand: { value: 1 }, uPore: { value: 0 }, uWet: { value: 0 } };
const SKINS = [];
function skinMat(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ map: skinMap, normalMap: skinNorm, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.42, metalness: 0.1,
    emissive: 0xffffff, emissiveMap: poreMap, emissiveIntensity: 1, side: opts.side ?? THREE.FrontSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.uTime }, L, { uSandMap: { value: sandTex } });
    sh.vertexShader = 'varying vec3 vWN; varying vec3 vWP2;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vWN = normalize(mat3(modelMatrix) * objectNormal); vWP2 = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = 'uniform float uTime, uSand, uPore, uWet; uniform sampler2D uSandMap; varying vec3 vWN; varying vec3 vWP2;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${opts.flesh ? `if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.2, 0.03, 0.045) * (0.6 + 0.4 * sin(vWP2.x * 3.0 + vWP2.z * 2.0)) * (0.7 + 0.6 * diffuseColor.g); }` : ''}
        // a crust of sand over the scales (it was the seabed, after all)
        float up = smoothstep(0.2, 0.85, vWN.y) * (gl_FrontFacing ? 1.0 : 0.0);
        vec3 sand = texture2D(uSandMap, vWP2.xz * 0.43).rgb * vec3(0.37, 0.54, 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, sand, uSand * up);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.16, uWet);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= uPore * (0.55 + 0.45 * sin(uTime * 1.7 + vWP2.x * 0.9 + vWP2.z * 0.6)) * (1.0 - uSand * up) * vec3(0.3, 1.0, 0.85);`);
  };
  SKINS.push(m); return m;
}
const fleshMat = new THREE.MeshStandardMaterial({ color: 0x5a0e16, roughness: 0.22, metalness: 0.05, emissive: 0x140206 });

// =====================================================================
// THE EYE: layered iris with depth, a slit pupil that hunts you, veined sclera, a wet cornea
// =====================================================================
const R = 5.6;                                            // eyeball radius (metres)
export const eye = (() => {
  const root = new THREE.Group(); root.position.copy(EYE_AT); root.rotation.x = 0.7; ground.add(root);   // tilted toward where you stand
  const ctr = new THREE.Group(); ctr.position.y = -R + 0.8; root.add(ctr);                                // asleep, it is only a low mound of sand
  const u = { uLook: { value: V(0, 1, 0) }, uCamL: { value: V() }, uPupil: { value: 0.42 }, uGlow: { value: 0 }, uLit: { value: 0 }, uMem: { value: -1 }, uBlood: { value: 0 }, uTime: U.uTime, uSac: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `
    uniform vec3 uLook; varying vec3 vN; varying vec3 vVP; varying vec3 vLN; varying vec3 vLP;
    void main(){ vec3 n = normalize(position); float a = acos(clamp(dot(n, normalize(uLook)), -1.0, 1.0));
      vec3 p = position + n * 0.34 * smoothstep(0.62, 0.0, a);                 // corneal dome
      vLN = n; vLP = p; vec4 mv = modelViewMatrix * vec4(p, 1.0); vVP = mv.xyz; vN = normalize(normalMatrix * normalize(p + n * 2.0)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
    uniform vec3 uLook, uCamL; uniform float uPupil, uGlow, uLit, uMem, uBlood, uTime;
    varying vec3 vN; varying vec3 vVP; varying vec3 vLN; varying vec3 vLP;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n21(p); p *= 2.03; a *= 0.5; } return s; }
    void main(){
      vec3 g = normalize(uLook), n = normalize(vLN);
      // refraction through the cornea: the iris sits deeper than the surface, so it shifts as you move
      vec3 Vl = normalize(uCamL - vLP); vec3 Vt = Vl - g * dot(Vl, g);
      vec3 ni = normalize(n - Vt * 0.07);
      vec3 ev = normalize(vec3(0.0, 0.0, -1.0) - g * (-g.z)); vec3 eh = normalize(cross(g, ev));
      const float IR = 0.43;
      float a = acos(clamp(dot(ni, g), -1.0, 1.0)), rr = a / IR;
      vec2 q = vec2(dot(ni, eh), dot(ni, ev)) / sin(IR); float th = atan(q.y, q.x);
      // ---- iris
      float fib = fbm(vec2(th * 7.0, rr * 3.0) + 4.0);
      float fib2 = 0.5 + 0.5 * sin(th * 90.0 + fbm(vec2(th * 3.0, rr * 5.0)) * 9.0);
      float jag = 0.045 * sin(th * 13.0) + 0.03 * sin(th * 31.0 + 1.3);
      float collR = 0.34 + uPupil * 0.3 + jag;
      float coll = smoothstep(0.07, 0.0, abs(rr - collR));
      vec3 deep = vec3(0.005, 0.1, 0.11), teal = vec3(0.03, 0.52, 0.48), green = vec3(0.2, 0.55, 0.2), gold = vec3(0.85, 0.62, 0.16);
      vec3 iris = mix(deep, teal, smoothstep(1.0, 0.5, rr) * (0.5 + 0.7 * fib));
      iris = mix(iris, green, smoothstep(collR + 0.25, collR, rr) * 0.55);
      iris = mix(iris, gold, smoothstep(collR + 0.05, collR - 0.15, rr) * 0.75 + coll * 0.7);
      iris *= 0.6 + 0.6 * fib2;
      vec2 cc = vec2(th * 7.0 / 3.14159, rr * 6.0); float cr = smoothstep(0.34, 0.1, length(fract(cc) - 0.5)) * step(0.55, h21(floor(cc))) * smoothstep(collR, collR + 0.15, rr) * smoothstep(0.95, 0.75, rr);
      iris *= 1.0 - cr * 0.7;                                          // crypts
      float furrow = smoothstep(0.02, 0.0, abs(fract(rr * 4.5 - 0.2) - 0.5) - 0.47) * smoothstep(collR, 0.9, rr);
      iris *= 1.0 - furrow * 0.4;                                      // contraction furrows
      iris *= mix(1.0, 0.15, smoothstep(0.84, 1.0, rr));               // dark limbal ring
      vec2 fc = vec2(th * 24.0, rr * 16.0); float fl = step(0.9, h21(floor(fc))) * smoothstep(0.4, 0.0, length(fract(fc) - 0.5)) * step(rr, 0.95);
      vec3 flecks = vec3(0.3, 1.0, 0.85) * fl * (0.5 + 0.5 * sin(uTime * 3.0 + h21(floor(fc)) * 40.0));
      // ---- pupil: a vertical slit (it points at you)
      float pw = max(uPupil, 0.03);
      float pd = length(vec2(q.x / pw, q.y / (0.93 - 0.1 * (1.0 - pw))));
      float pupil = smoothstep(1.0, 0.86, pd);
      vec3 tapetum = vec3(0.02, 0.2, 0.16) * smoothstep(0.9, 0.0, pd) * (0.3 + uGlow);
      // ---- sclera: dark, olive, veined
      float ra = acos(clamp(dot(n, g), -1.0, 1.0)) / IR;
      vec2 sq = vec2(dot(n, eh), dot(n, ev)); float sth = atan(sq.y, sq.x);
      vec3 scl = mix(vec3(0.36, 0.33, 0.2), vec3(0.12, 0.11, 0.07), smoothstep(1.1, 2.6, ra));
      float v1 = smoothstep(0.035, 0.0, abs(fbm(vec2(sth * 4.0, ra * 1.3) + 7.0) - 0.5));
      float v2 = smoothstep(0.025, 0.0, abs(fbm(vec2(sth * 9.0, ra * 3.0) + 2.0) - 0.5));
      float vein = (v1 + v2 * 0.6) * smoothstep(1.05, 1.7, ra) * (0.55 + uBlood);
      scl = mix(scl, vec3(0.42, 0.03, 0.03), clamp(vein, 0.0, 1.0) * 0.85);
      float kI = smoothstep(1.03, 0.97, rr);
      vec3 col = mix(scl, iris, kI);
      col = mix(col, vec3(0.0, 0.006, 0.006) + tapetum, pupil * kI);
      // ---- nictitating membrane: a milky film that sweeps across once
      float band = smoothstep(uMem - 0.35, uMem, n.x * 0.5 + 0.5) * smoothstep(uMem + 0.08, uMem, n.x * 0.5 + 0.5);
      col = mix(col, vec3(0.5, 0.56, 0.5), band * 0.55);
      // ---- lighting: barely lit by the levLight above it, its own glow, and the wet surface
      vec3 N = normalize(vN), Vv = normalize(-vVP);
      vec3 L1 = normalize(vec3(-0.35, 0.85, 0.4)), L2 = normalize(vec3(0.6, 0.3, 0.75));
      float dif = 0.35 + 0.65 * max(dot(N, L1), 0.0);
      vec3 c = col * dif * uLit + iris * kI * (1.0 - pupil) * uGlow * 0.55 + flecks * uGlow * 1.5;
      float fr = pow(1.0 - max(dot(N, Vv), 0.0), 4.0);
      float sp = pow(max(dot(N, normalize(Vv + L1)), 0.0), 420.0) * 2.4 + pow(max(dot(N, normalize(Vv + L2)), 0.0), 90.0) * 0.25;
      c += vec3(0.75, 0.95, 1.0) * sp * (0.35 + uLit) + vec3(0.04, 0.14, 0.16) * fr * (0.3 + uLit);
      gl_FragColor = vec4(c, 1.0); }` });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), mat); ctr.add(ball);
  // eyelids: two thick scaled shells on the same sphere; they slide apart like real lids
  const lidM = skinMat({ flesh: true, side: THREE.DoubleSide });
  const lids = [];
  for (const side of [-1, 1]) { // -1: far (upper) lid, +1: near (lower) lid
    const pivot = new THREE.Group(); ctr.add(pivot);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(R + 0.42, 96, 40, side < 0 ? Math.PI : 0, Math.PI, 0, 1.25), lidM); pivot.add(shell);
    // the rim: a wet, swollen edge of tissue, and a row of tubercles along it
    const arc = []; for (let i = 0; i <= 48; i++) { const th = -1.25 + 2.5 * i / 48; arc.push(V(Math.sin(th) * (R + 0.4), Math.cos(th) * (R + 0.4), side * 0.02)); }
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 96, 0.24, 12), fleshMat); pivot.add(rim);
    lids.push({ pivot, side });
  }
  // a glow pooled in the iris that lights the water above it
  const halo = glowSprite(0x46ffd2, 9, 0); halo.position.y = R + 0.8; ctr.add(halo);
  return { root, ctr, ball, mat, u, lids, halo, look: V(0, 1, 0), sac: V(), nextSac: 0, open: 0 };
})();
function setLids(open) { // 0 closed … 1 wide
  eye.open = open;
  eye.lids.forEach(l => { l.pivot.rotation.x = l.side * open * 0.78; });
}

// =====================================================================
// THE FALSE RESCUE LIGHT: a lure on a stalk, grown from the seabed
// =====================================================================
export const lure = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  const core = glowSprite(0xf4fff8, 1.1, 1), halo = glowSprite(0x9fffe0, 5.5, 0.55); grp.add(core, halo);
  const shaftM = new THREE.MeshBasicMaterial({ color: 0xcffff0, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const shaft = new THREE.Mesh(new THREE.ConeGeometry(2.8, 14, 24, 1, true), shaftM); shaft.position.y = -7; grp.add(shaft);
  // the stalk: a pale, faintly glowing filament you only see once the light starts to move wrong
  const N = 60, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stalk = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8fffe0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  stalk.frustumCulled = false; scene.add(stalk);
  return { grp, core, halo, shaft, stalk, N, base: V(), root: V(), dir: V() };
})();
export function updateLure(dt, t, now) {
  const lt = t - T.LURE, vis = S.running && lt > 0 && t < T.LIGHTOUT + 0.6;
  lure.grp.visible = vis; lure.stalk.visible = vis;
  if (!vis) return;
  once('lureIn', () => {
    lure.dir.copy(S.fwdFlat); lure.base.copy(S.head).addScaledVector(lure.dir, 10); lure.base.y = S.head.y + 7.5;
    lure.root.copy(S.head).addScaledVector(lure.dir, 26); lure.root.y = -0.5;
    SND.chime(4, 0.2); SND.chime(6, 0.12);
  });
  steer(lure.dir, 0.25, dt);
  const mv = smooth(T.LURE_MOVE - T.LURE, T.LURE_MOVE - T.LURE + 1.2, lt), out = smooth(T.LIGHTOUT - T.LURE, T.LIGHTOUT - T.LURE + 0.25, lt);
  // first it hovers like a search beam; then it starts to twitch and sway like something alive
  tA.copy(lure.base).add(tB.set(Math.sin(now * 0.5) * 0.3, -smooth(0, 3, lt) * 1.5 + Math.sin(now * 0.7) * 0.2, 0));
  tA.addScaledVector(S.rightFlat, mv * (Math.sin(now * 1.3) * 1.6 + Math.sin(now * 3.1) * 0.35)); tA.y += mv * Math.sin(now * 1.9 + 1) * 0.8;
  tA.y -= out * 4; lure.grp.position.copy(tA);
  const k = (1 - out) * (0.9 + 0.1 * Math.sin(now * 13) * mv);
  lure.core.material.opacity = k; lure.halo.material.opacity = 0.55 * k; lure.shaft.material.opacity = 0.08 * k * (1 - mv * 0.6);
  lureLight.position.copy(tA); lureLight.color.setHex(0xcffff0); lureLight.intensity = 4.5 * k;
  // the stalk: a hanging curve from the light down to the seabed far ahead
  const P = lure.stalk.geometry.attributes.position;
  for (let i = 0; i < lure.N; i++) {
    const s = i / (lure.N - 1);
    tB.lerpVectors(tA, lure.root, s); tB.y = tA.y + (lure.root.y - tA.y) * Math.pow(s, 0.55) + Math.sin(s * Math.PI) * 2.5;
    tB.addScaledVector(S.rightFlat, Math.sin(now * 1.3 - s * 3) * 1.4 * (1 - s) * mv);
    P.setXYZ(i, tB.x, tB.y, tB.z);
  }
  P.needsUpdate = true; lure.stalk.material.opacity = 0.32 * mv * (1 - out);
  if (lt > T.LURE_MOVE - T.LURE + 0.4) once('lureWrong', () => { SND.reverseSwell(1.2, 0.25); SND.noiseHit({ dur: 1.2, f: 300, f2: 120, q: 4, vol: 0.3, at: lure.grp }); });
}

// =====================================================================
// THE MAW: a head the size of a building, petal jaws, five rings of teeth down a living throat
// =====================================================================
function fangGeo(r, len, bend, seg = 7) {
  const g = new THREE.ConeGeometry(r, len, seg, 6); g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / len; p.setZ(i, p.getZ(i) + bend * len * y * y); p.setX(i, p.getX(i) * (1 - 0.15 * Math.sin(y * 9))); }
  g.computeVertexNormals(); return g;
}
const toothMat = new THREE.MeshPhysicalMaterial({ color: 0xe9e0cc, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.15, emissive: 0x1c1a12, sheen: 0.4 });
const throatR = d => 1.5 + 4.7 * Math.exp(-d / 6) + 0.16 * Math.sin(d * 2.3);
export const maw = (() => {
  const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  // throat: ribbed, wet, dark further down, bioluminescent spots in rows
  const pts = []; for (let i = 0; i <= 90; i++) { const d = i / 90 * 26; pts.push(new THREE.Vector2(throatR(d), -d)); }
  const thG = new THREE.LatheGeometry(pts, 72); thG.rotateX(Math.PI / 2);
  const thU = { uFlare: { value: 0 }, uPulse: { value: 0 } };
  const thM = new THREE.MeshStandardMaterial({ color: 0x6a121c, roughness: 0.25, metalness: 0.05, side: THREE.DoubleSide, emissive: 0xffffff });
  thM.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.uTime }, thU);
    sh.vertexShader = 'uniform float uTime, uPulse; varying vec3 vLP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLP = position; float d = -position.z;
      transformed.xy *= 1.0 + 0.05 * sin(uTime * 2.4 - d * 0.6) + uPulse * 0.08 * sin(uTime * 5.0 - d * 0.9);   // peristalsis`);
    sh.fragmentShader = 'uniform float uTime, uFlare; varying vec3 vLP;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float d = -vLP.z, ang = atan(vLP.y, vLP.x);
        float rib = 0.5 + 0.5 * sin(d * 2.3); float fold = 0.5 + 0.5 * sin(ang * 22.0 + sin(d * 1.3) * 2.0);
        diffuseColor.rgb *= (0.55 + 0.45 * rib) * (0.75 + 0.25 * fold);
        diffuseColor.rgb *= exp(-d / 8.5);                          // swallowed by its own darkness`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 cell = vec2(ang * 12.0 / 3.14159, d * 1.15); vec2 fc = fract(cell) - 0.5; float id = fract(sin(dot(floor(cell), vec2(12.9, 78.2))) * 437.5);
        float spot = step(0.55, id) * smoothstep(0.22, 0.0, length(fc));
        float wave = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 3.0 - d * 0.7 + id * 3.0), 3.0);
        totalEmissiveRadiance = vec3(0.15, 1.0, 0.8) * spot * wave * (0.25 + uFlare * 1.2) * exp(-d / 14.0)
          + vec3(0.25, 0.02, 0.04) * uFlare * exp(-abs(d - 6.0) / 3.0);`);
  };
  grp.add(new THREE.Mesh(thG, thM));
  // head: a vast scaled mass around the mouth
  const hp = [[6.4, 0.6], [7.4, 0.2], [9.2, -2.5], [11.2, -7], [12.2, -13], [11.6, -20], [9.4, -28], [6, -36], [2, -42]].map(([r, z]) => new THREE.Vector2(r, z)).reverse();
  const headG = new THREE.LatheGeometry(new THREE.SplineCurve(hp).getPoints(60), 72); headG.rotateX(Math.PI / 2);
  const headM = skinMat({ side: THREE.DoubleSide }); grp.add(new THREE.Mesh(headG, headM));
  // lip ring
  const lip = new THREE.Mesh(new THREE.TorusGeometry(6.35, 0.85, 20, 96), skinMat()); grp.add(lip);
  const lipIn = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.55, 14, 96), fleshMat); lipIn.position.z = -0.4; grp.add(lipIn);
  // tooth rings down the throat; each ring turns slowly, alternate directions
  const rings = [];
  [[0.5, 40, 1.9], [2.7, 34, 1.6], [5.0, 28, 1.35], [7.6, 24, 1.1], [10.8, 20, 0.9]].forEach(([d, n, len], k) => {
    const rg = new THREE.Group(); rg.position.z = -d; grp.add(rg);
    const im = new THREE.InstancedMesh(fangGeo(0.12 * len, len, -0.45), toothMat, n * 2); const o = new THREE.Object3D();
    const rr = throatR(d) - 0.1;
    for (let i = 0; i < n * 2; i++) {
      const second = i >= n, a = (i % n) / n * Math.PI * 2 + (second ? Math.PI / n : 0), sc = (second ? 0.6 : 1) * rand(0.75, 1.2);
      o.position.set(Math.cos(a) * rr, Math.sin(a) * rr, second ? -0.35 : 0);
      tA.set(-Math.cos(a), -Math.sin(a), -0.55).normalize(); o.quaternion.setFromUnitVectors(UP, tA); o.rotateY(rand(-0.3, 0.3));
      o.scale.setScalar(sc); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    rg.add(im); rings.push({ rg, d, spin: (k % 2 ? -1 : 1) * rand(0.08, 0.16), base: 1 });
  });
  // jaws: four petals hinged at the lip. Open, they fold back; closed, they seal the mouth into a cone.
  const petals = [];
  const H = 6.2;
  for (let k = 0; k < 4; k++) {
    const phi0 = k * Math.PI / 2 + 0.02, phiM = phi0 + Math.PI / 4 - 0.01;
    const pg = new THREE.CylinderGeometry(0.35, 6.35, H, 26, 10, true, phi0 + Math.PI / 2, Math.PI / 2 - 0.04);
    pg.translate(0, H / 2, 0); pg.rotateX(Math.PI / 2);
    { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / H, bulge = Math.sin(z * Math.PI) * 0.9; const r = Math.hypot(p.getX(i), p.getY(i)), a = Math.atan2(p.getY(i), p.getX(i)); p.setXYZ(i, Math.cos(a) * (r + bulge), Math.sin(a) * (r + bulge), p.getZ(i)); } pg.computeVertexNormals(); }
    const hinge = V(Math.cos(phiM) * 6.35, Math.sin(phiM) * 6.35, 0), axis = V(-Math.sin(phiM), Math.cos(phiM), 0);
    pg.translate(-hinge.x, -hinge.y, 0);
    const pivot = new THREE.Group(); pivot.position.copy(hinge); grp.add(pivot);
    pivot.add(new THREE.Mesh(pg, skinMat({ flesh: true, side: THREE.DoubleSide })));
    // teeth on the inside face of each jaw
    const im = new THREE.InstancedMesh(fangGeo(0.13, 1.25, -0.5), toothMat, 27); const o = new THREE.Object3D(); let c = 0;
    for (const hz of [0.18, 0.42, 0.66]) for (let j = 0; j < 9; j++) {
      const a = phi0 + (j + 0.5) / 9 * (Math.PI / 2 - 0.04), z = hz * H, r = 6.35 + (0.35 - 6.35) * hz + Math.sin(hz * Math.PI) * 0.9 - 0.12;
      o.position.set(Math.cos(a) * r - hinge.x, Math.sin(a) * r - hinge.y, z);
      tA.set(-Math.cos(a), -Math.sin(a), -0.6).normalize(); o.quaternion.setFromUnitVectors(UP, tA); o.scale.setScalar((1 - hz * 0.5) * rand(0.8, 1.15)); o.updateMatrix(); im.setMatrixAt(c++, o.matrix);
    }
    pivot.add(im);
    // which way is "open"? test which rotation sign swings the tip away from the axis
    tB.set(-hinge.x * 0.94, -hinge.y * 0.94, H); const r0 = Math.hypot(tB.x + hinge.x, tB.y + hinge.y);
    tC.copy(tB).applyAxisAngle(axis, 0.3); const sign = Math.hypot(tC.x + hinge.x, tC.y + hinge.y) > r0 ? 1 : -1;   // open = the tip swings outward
    petals.push({ pivot, axis, sign });
  }
  return { grp, thU, rings, petals, dir: V(), pos: V(), side: V(), lunge0: V() };
})();
function setJaws(open) { maw.petals.forEach(p => p.pivot.quaternion.setFromAxisAngle(p.axis, p.sign * open * 1.95)); }

// =====================================================================
// RESET / UPDATE
// =====================================================================
let riseAcc = 0;
export function resetLeviathan() {
  riseAcc = 0;
  groundYaw.position.set(0, 0, 0); groundYaw.rotation.set(0, 0, 0); ground.visible = true;
  groundRoll.position.set(0, -14, 0); groundRoll.rotation.set(0, 0, 0); ground.position.set(0, 14, 0);
  W.uBreath.value = 0; W.uScale.value = 0.05; W.uHeave.value = 0; W.uEyeOpen.value = 0; W.uReef.value = 1;
  L.uSand.value = 1; L.uPore.value = 0; L.uWet.value = 0;
  silt.mat.uniforms.uLift.value = 0; snow.material.uniforms.uRise.value = 0;
  rocks.forEach(r => { r.position.copy(r.userData.base); r.rotation.copy(r.userData.rot); });
  setLids(0); eye.root.position.y = EYE_AT.y; eye.u.uPupil.value = 0.42; eye.u.uGlow.value = 0; eye.u.uLit.value = 0; eye.u.uMem.value = -1; eye.u.uBlood.value = 0; eye.halo.material.opacity = 0;
  eye.look.set(0, 1, 0);
  maw.grp.visible = false; setJaws(0); maw.thU.uFlare.value = 0; maw.rings.forEach(r => { r.rg.scale.set(1, 1, 1); r.rg.rotation.z = 0; });
  levLight.intensity = 0;
}
resetLeviathan();

export function updateLeviathan(dt, t, now) {
  // ---------- foreshadowing all through the dive
  // 4.6 s: a single slow breath under the sand. 26 s: the shark feels it. 36–43: the reef is breathing.
  const stir = Math.exp(-Math.pow((t - T.STIR - 1.2) / 1.0, 2));
  const reefBreath = smooth(T.REEF + 0.5, T.REEF + 3, t);
  W.uBreath.value = S.running ? clamp(stir * 0.6 + smooth(T.BOOM, T.BOOM + 0.5, t) * (1 - smooth(T.BOOM + 2, T.BOOM + 4, t)) * 0.7 + reefBreath * 1.0, 0, 1.4) : 0;
  if (t > T.STIR && t < T.STIR + 1) once('stir', () => { SND.levBreath(0.18, true); SND.rockGrind(null, 0.12, 2.5); });
  if (t > T.BOOM) once('boom', () => { SND.subBoom(0.9); buzz(0.6, 900); S.shake = 0.5; S.sonar = Math.max(S.sonar, 1); });
  if (t > T.REEF + 1.5 && t < T.LIGHTOUT) { // the reef rises and falls with it; a heartbeat too slow for anything small
    if (!S.fired.lvB || now > S.fired.lvB) { S.fired.lvB = now + 3.4; SND.levBreath(0.28, Math.random() < 0.5); }
  }
  W.uScale.value = 0.05 + 0.25 * reefBreath + 0.7 * smooth(T.HEAVE, T.EYE_OPEN, t);
  if (t < T.LIGHTOUT) { levLight.intensity = 0; maw.grp.visible = false; SKINS.forEach(m => m.normalScale.setScalar(0.1)); return; }

  // ---------- A · the seabed awakens (43–46)
  once('lightOut', () => {
    SND.silence(0.6, 0.04); SND.radioStatic(0.2, 0.3); S.signal = 0.25;
  });
  if (t > T.LIGHTOUT + 0.35) once('recenter', () => {
    // in total darkness, bring the creature's eye round to where you are looking
    groundYaw.position.set(S.head.x, 0, S.head.z); groundYaw.rotation.y = Math.atan2(-S.fwdFlat.x, -S.fwdFlat.z);
  });
  const heave = smooth(T.HEAVE, T.HEAVE + 1, t) * (1 - 0.6 * smooth(T.EYE_OPEN, T.EYE_OPEN + 1.5, t)) + smooth(T.TURN, T.TURN + 0.4, t) * 0.6;
  W.uHeave.value = heave * (S.running ? 1 : 0);
  W.uReef.value = 1 - smooth(T.LIGHTOUT, T.LIGHTOUT + 0.4, t);
  if (t > T.HEAVE) once('heave', () => {
    SND.subBoom(1.0); SND.rockGrind(null, 0.55, 4); buzz(0.8, 1500); S.sonar = 3; S.warn = 'OBJECT SIZE EXCEEDS SENSOR RANGE';
    eye.root.getWorldPosition(tA); spawnBurst(tA, 0x9fb6a8, 260, 3.5, 0.12, 3.5, 2.5);
  });
  if (t > T.HEAVE && t < T.EYE_OPEN + 0.5 && Math.random() < dt * 1.5) { SND.rockGrind(rocks[(Math.random() * rocks.length) | 0], 0.35, 1.6); }
  if (t > T.HEAVE && t < T.TURN && (!S.fired.lvH || now > S.fired.lvH)) { S.fired.lvH = now + 1.25; SND.heartbeat(0.75, 1); buzz(0.35, 120); }
  silt.mat.uniforms.uLift.value = smooth(T.HEAVE, T.HEAVE + 2.5, t) * 1.2 + smooth(T.TURN, T.TURN + 2, t) * 2.5;
  riseAcc += dt * (smooth(T.HEAVE, T.HEAVE + 1, t) * 1.2 + smooth(T.TURN, T.TURN + 0.5, t) * 4);
  snow.material.uniforms.uRise.value = riseAcc;
  L.uSand.value = 1 - 0.75 * smooth(T.HEAVE + 0.5, T.EYE_OPEN + 1, t);
  L.uPore.value = smooth(T.HEAVE + 0.5, T.EYE_OPEN, t) * 1.2;
  L.uWet.value = smooth(T.EYE_OPEN, T.EYE_OPEN + 1, t);
  SKINS.forEach(m => m.normalScale.setScalar(0.1 + 1.1 * (1 - L.uSand.value)));
  // rocks shift: near ones roll and slide away from the waking eye
  const shift = smooth(T.HEAVE, T.EYE_OPEN, t) + smooth(T.TURN, T.TURN + 1.5, t);
  rocks.forEach((r, i) => {
    const b = r.userData.base, dx = b.x - EYE_AT.x, dz = b.z - EYE_AT.z, d = Math.hypot(dx, dz), k = shift * Math.max(0, 1 - d / 30);
    r.position.set(b.x + dx / d * k * 1.2, b.y + Math.sin(now * 3 + r.userData.ph) * 0.06 * k + k * 0.2, b.z + dz / d * k * 1.2);
    r.rotation.set(r.userData.rot.x + k * 0.25 * Math.sin(r.userData.ph), r.userData.rot.y, r.userData.rot.z + k * 0.3 * Math.cos(r.userData.ph));
  });

  // ---------- B · the eye opens (46–50)
  // first a crack... a pause... then it opens all the way, and then it looks at you
  let open = smooth(T.HEAVE + 1.2, T.HEAVE + 2.1, t) * 0.08 + smooth(T.EYE_OPEN, T.EYE_OPEN + 0.7, t) * 0.25 + smooth(T.EYE_OPEN + 1.0, T.EYE_LOCK, t) * 0.62;
  const blink = Math.exp(-Math.pow((t - (T.EYE_LOCK + 1.5)) / 0.28, 2));        // one slow, deliberate blink
  open *= 1 - blink * 0.8;
  open *= 1 - smooth(T.LUNGE, T.LUNGE + 1.5, t) * 0.7;
  setLids(open);
  eye.root.position.y = EYE_AT.y + 2.0 * smooth(T.HEAVE + 0.3, T.EYE_OPEN + 0.6, t);   // it pushes up out of the seabed
  if (t > T.HEAVE + 1.2) once('crack', () => { SND.jawCreak(eye.root, 0.5); eye.root.getWorldPosition(tA); spawnBurst(tA, 0xb8c8b8, 220, 2.2, 0.1, 3.2, 1.6); });
  if (t > T.EYE_OPEN) once('eyeOpen', () => { SND.levBreath(0.8, true); SND.jawCreak(eye.root, 0.8); SND.braam(0.55, 27.5); buzz(0.6, 800); S.warn = 'UNKNOWN LIFEFORM'; });
  if (t > T.EYE_LOCK) once('eyeLock', () => {
    SND.noiseHit({ dur: 0.5, f: 180, f2: 600, q: 6, vol: 0.55, at: eye.root }); SND.thump(30, 0.9, 1.4); SND.silence(1.1, 0.2); buzz(1, 300);
  });
  if (t > T.EYE_LOCK + 1.5) once('blink', () => SND.noiseHit({ dur: 0.7, f: 240, q: 4, vol: 0.4, at: eye.root }));
  // pupil: dilated in the dark, snaps to a slit when it finds you, flutters as it focuses
  const lock = smooth(T.EYE_LOCK - 0.2, T.EYE_LOCK + 0.35, t);
  eye.u.uPupil.value = 0.44 - 0.36 * lock + 0.02 * Math.sin(now * 2.3) * lock + 0.18 * smooth(T.TURN + 1.5, T.MOUTH + 1.2, t);
  eye.u.uMem.value = -0.3 + 1.7 * smooth(T.EYE_LOCK + 2.2, T.EYE_LOCK + 2.9, t);
  eye.u.uBlood.value = lock * 0.6 + smooth(T.TURN, T.MOUTH, t) * 0.4;
  const eyeLit = smooth(T.EYE_OPEN - 0.5, T.EYE_OPEN + 1.5, t);
  eye.u.uGlow.value = 0.25 * smooth(T.HEAVE + 1.2, T.EYE_OPEN, t) + 0.9 * eyeLit + 0.35 * lock;
  eye.u.uLit.value = 0.12 + 0.6 * eyeLit;
  eye.halo.material.opacity = 0.22 * eyeLit * (1 - smooth(T.LUNGE, T.LUNGE + 1, t));
  // gaze: wanders before it wakes; then hunts your head with saccades — quick jumps, then fixation
  eye.ctr.updateWorldMatrix(true, false);
  tA.copy(S.head); eye.ctr.worldToLocal(tA); tA.normalize();
  if (now > eye.nextSac) { eye.nextSac = now + (lock > 0.5 ? rand(0.25, 0.7) : rand(0.6, 1.2)); eye.sac.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(lock > 0.5 ? 0.025 : 0.18); }
  tB.set(Math.sin(now * 0.35) * 0.3, 1, Math.cos(now * 0.27) * 0.25).normalize();      // drifting, half-asleep
  tA.lerp(tB, 1 - smooth(T.EYE_OPEN + 0.4, T.EYE_LOCK, t)).add(eye.sac).normalize();
  // limit how far the iris can turn in its socket
  const cosLim = Math.cos(0.62); if (tA.y < cosLim) { const h = Math.hypot(tA.x, tA.z) || 1; tA.set(tA.x / h * Math.sin(0.62), cosLim, tA.z / h * Math.sin(0.62)); }
  eye.look.lerp(tA, Math.min(dt * (lock > 0.5 ? 14 : 4), 1)).normalize();
  eye.u.uLook.value.copy(eye.look);
  eye.u.uCamL.value.copy(S.head); eye.ball.worldToLocal(eye.u.uCamL.value);
  // its light: hung over the eye in the water, so lids, scales and silt catch it
  eye.root.getWorldPosition(tA); tA.y += 3.2;
  if (t < T.MOUTH) { levLight.position.copy(tA); levLight.color.setHex(0x46ffd2); levLight.intensity = 18 * (0.15 * smooth(T.HEAVE, T.EYE_OPEN, t) + eyeLit * 0.85) * (0.92 + 0.08 * Math.sin(now * 1.7)); }

  // ---------- C · it turns over (50–54)
  const roll = smooth(T.TURN, T.TURN + 2.8, t);
  groundRoll.rotation.z = roll * 0.85; groundRoll.position.y = -14 - roll * 12;   // it rolls AND sinks: the seabed never comes near your head
  if (t > T.TURN) once('turn', () => {
    SND.subBoom(1.0); SND.rockGrind(null, 0.8, 3.5); SND.levBreath(1.0, false); SND.roar(eye.root, 0.5, 0.45, 3.5); buzz(1, 2000);
    S.warn = 'MULTIPLE SIGNALS DETECTED';
    for (let i = 0; i < 5; i++) { tA.copy(S.head).add(tB.set(rand(-8, 8), -1.5, rand(-8, 8))); spawnBurst(tA, 0xa8bcb0, 120, 2.5, 0.1, 3, 2); }
  });
  const mt = t - T.MOUTH;
  ground.visible = !(S.running && t > T.LUNGE + 0.9);   // once you are inside, there is only the throat
  maw.grp.visible = S.running && mt > -0.4 && t < T.BLACK + 0.3;
  if (!maw.grp.visible) return;
  once('mawIn', () => { maw.dir.copy(S.fwdFlat); });
  if (t < T.LUNGE) steer(maw.dir, 0.55, dt);
  // rises out of the abyss the ground rolled away from, ahead and below
  const rise = smooth(-0.4, 2.0, mt), approach = smooth(2.0, T.LUNGE - T.MOUTH, mt);
  const dist = 30 - 13 * rise - 3 * approach;
  tA.copy(S.head).addScaledVector(maw.dir, dist); tA.y = S.head.y - 16 * (1 - rise) - 1.2 + Math.sin(now * 0.7) * 0.25;
  if (t < T.LUNGE) { maw.grp.position.copy(tA); maw.lunge0.copy(tA); }
  else { // D · the lunge: accelerates through the last metres until you are inside its throat
    const u = smooth(0, T.SWALLOW - T.LUNGE, t - T.LUNGE), e = u * u * (3 - 2 * u) * 0.35 + u * u * u * 0.65;
    tB.copy(S.head).addScaledVector(maw.side, -2.1);     // the lip passes 2 m behind your head
    maw.grp.position.lerpVectors(maw.lunge0, tB, e);
  }
  if (t < T.LUNGE) { maw.grp.lookAt(S.head); maw.side.subVectors(maw.grp.position, S.head).normalize(); }   // opening (+z) faces you
  else maw.grp.lookAt(tD.copy(maw.grp.position).sub(maw.side));
  // jaws: unfurl as it rises; work slowly while it stares; then slam shut around you
  const jawOpen = smooth(0.2, 2.2, mt) * (0.86 + 0.08 * Math.sin(now * 1.6)) * (1 - smooth(T.SWALLOW - 0.05, T.SWALLOW + 0.45, t));
  setJaws(jawOpen);
  maw.rings.forEach((r, k) => {
    r.rg.rotation.z += dt * r.spin * (1 + smooth(T.LUNGE, T.SWALLOW, t) * 4);
    const bite = k === 2 ? smooth(T.INSIDE + 0.2, T.BLACK - 0.2, t) * 0.5 : 0;
    const flex = 1 + 0.04 * Math.sin(now * 3 + k) - bite;
    r.rg.scale.set(flex, flex, 1);
  });
  maw.thU.uPulse.value = smooth(T.LUNGE, T.SWALLOW, t);
  maw.thU.uFlare.value = smooth(T.INSIDE, T.INSIDE + 0.25, t) * (1 - smooth(T.BLACK - 0.6, T.BLACK, t)) * 0.8 + smooth(0, 2, mt) * 0.25;
  // light lives inside the mouth: it shows you the teeth from within
  tA.set(0, 0, -1.2 - 5 * smooth(T.INSIDE, T.INSIDE + 0.4, t)); maw.grp.localToWorld(tA);
  levLight.position.copy(tA); levLight.color.setHex(0x55ffd8);
  levLight.intensity = 70 * smooth(0, 1.6, mt) * (1 - smooth(T.SWALLOW, T.SWALLOW + 0.15, t) * 0.85) + 16 * smooth(T.INSIDE, T.INSIDE + 0.15, t) * (1 - smooth(T.BLACK - 0.7, T.BLACK - 0.1, t));
  if (mt > 0) once('mawRise', () => { SND.jawCreak(maw.grp, 0.9); SND.levBreath(1.0, false); SND.groan(maw.grp, 0.8, 0.45); });
  if (mt > 1.4) once('mawRoar', () => { SND.roar(maw.grp, 0.9, 0.42, 3.2); buzz(0.9, 1600); S.warn = 'OBJECT SIZE EXCEEDS SENSOR RANGE'; });
  if (t > T.LUNGE - 0.6) once('preLunge', () => SND.silence(0.55, 0.05));
  if (t > T.LUNGE) once('lunge', () => { SND.swallow(1.0); SND.reverseSwell(1.4, 0.6); SND.roar(maw.grp, 1.0, 0.36, 3); buzz(1, 1500); });
  if (t > T.SWALLOW) once('swallowed', () => { SND.thump(26, 1.0, 2.2); SND.noiseHit({ dur: 0.4, f: 600, q: 0.6, vol: 0.9 }); buzz(1, 700); S.signal = 0; S.warn = 'SIGNAL LOST'; });
  if (t > T.INSIDE + 0.25) once('insideRing', () => { SND.jawCreak(maw.rings[2].rg, 1.0); SND.noiseHit({ dur: 0.9, f: 3200, f2: 700, q: 1.5, vol: 0.4 }); });
  if (t > T.BLACK - 0.5) once('finalRoar', () => { SND.roar(maw.grp, 1.0, 0.3, 4.5); SND.subBoom(1.0); buzz(1, 1200); });
}
