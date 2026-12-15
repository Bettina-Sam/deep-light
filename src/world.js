// Deep Light · the world. The seabed is not rock. It is the back of something asleep.
import { THREE, scene, U, S, rand, smooth, hash, canvasTex, normalFromHeight, scaleHeight, pointsMat, mergeGeo } from './core.js';

// ---------------------------------------------------------------------
// water column dome (stays still: a stable horizon while the world moves)
// ---------------------------------------------------------------------
{
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime, uDim; varying vec3 vP;
      void main(){ float y = vP.y;
        vec3 c = mix(vec3(0.004,0.03,0.05), vec3(0.01,0.12,0.17), smoothstep(-0.3, 0.35, y));
        c = mix(c, vec3(0.12,0.42,0.5), smoothstep(0.45, 1.0, y));
        vec2 q = vP.xz / max(y, 0.2) * 3.0;
        float ca = sin(q.x*3.1 + uTime*0.6 + sin(q.y*2.3 + uTime*0.4)) * sin(q.y*2.7 - uTime*0.5 + sin(q.x*1.9 - uTime*0.3));
        c += vec3(0.12,0.3,0.34) * smoothstep(0.55, 1.0, y) * pow(max(ca, 0.), 3.) * 0.7;
        gl_FragColor = vec4(c * (0.04 + 0.96*min(uDim, 1.6)), 1.); }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(190, 48, 24), m));
}

// ---------------------------------------------------------------------
// the ground: yaw → roll → body. At the end the whole thing turns over.
// ---------------------------------------------------------------------
export const groundYaw = new THREE.Group(); scene.add(groundYaw);
export const groundRoll = new THREE.Group(); groundYaw.add(groundRoll);
export const ground = new THREE.Group(); groundRoll.add(ground);
export const EYE_AT = new THREE.Vector3(0, 0, -8.5);  // the "rock formation" just ahead of where you start
export const W = { uBreath: { value: 0 }, uScale: { value: 0.05 }, uHeave: { value: 0 }, uEyeOpen: { value: 0 }, uReef: { value: 1 }, uG: { value: new THREE.Matrix4() }, uGInv: { value: new THREE.Matrix4() } };

const sandTex = (() => {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), img = x.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const px = i % N, py = (i / N) | 0, k = 2 * Math.PI / N;
    const rip = 0.5 + 0.5 * Math.sin(px * k * 6 + Math.sin(py * k * 2) * 2.5 + Math.sin(py * k * 5) * 0.6);
    const v = 105 + rip * 45 + (Math.random() - 0.5) * 80;
    img.data.set([v * 0.72, v * 0.86, v * 0.84, 255], i * 4);
  }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '20,30,30' : '200,215,205'},${rand(.05, .18)})`; x.beginPath(); x.arc(rand(0, N), rand(0, N), rand(1, 5), 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(56, 56); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})();
export { sandTex };

// GLSL shared by everything that lies on the creature's back: breathing, tremor, hidden scales
export const BACK_GLSL = `
  uniform float uTime, uDim, uBreath, uScale, uHeave, uEyeOpen; uniform mat4 uG, uGInv;
  vec3 toG(vec3 w){ return (uGInv * vec4(w, 1.0)).xyz; }
  vec3 backMove(vec3 wp){
    float r = length(wp.xz - vec2(${EYE_AT.x.toFixed(1)}, ${EYE_AT.z.toFixed(1)}));
    float breath = sin(uTime*1.15 - r*0.08) * uBreath * 0.16 * (1.0 - smoothstep(10.0, 60.0, r));
    float heave = uHeave * (0.35 * sin(uTime*2.3 - r*0.35) + 0.15 * sin(uTime*5.1 + wp.x*0.7)) * (1.0 - smoothstep(4.0, 40.0, r));
    return vec3(0.0, breath + heave, 0.0);
  }`;
const SCALE_FRAG = `
  float scaleCell(vec2 p, out float edge, out vec2 id){
    p *= vec2(1.0, 1.25); float row = floor(p.y); p.x += mod(row, 2.0) * 0.5; id = vec2(floor(p.x), row);
    vec2 f = vec2(fract(p.x) - 0.5, p.y - row);
    float d = length(vec2(f.x * 1.2, (f.y - 0.1)));
    edge = smoothstep(0.62, 0.5, d); return d; }`;

// seabed: dense enough to breathe
const floorMat = new THREE.MeshStandardMaterial({ map: sandTex, color: 0x5f8a8c, roughness: 1 });
floorMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { uTime: U.uTime, uDim: U.uDim, ...W });
  sh.vertexShader = BACK_GLSL + '\nvarying vec3 vWP;\n' + sh.vertexShader
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 wp0 = (modelMatrix * vec4(transformed, 1.0)).xyz; transformed.z += backMove(toG(wp0)).y;`) // plane is rotated: local z is up
    .replace('#include <project_vertex>', '#include <project_vertex>\n vWP = toG((modelMatrix * vec4(transformed, 1.0)).xyz);');
  sh.fragmentShader = 'uniform float uTime, uDim, uScale, uHeave, uEyeOpen; uniform mat4 uG, uGInv; varying vec3 vWP;\n' + SCALE_FRAG + '\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      // under the sand: enormous overlapping scales, showing through where the sand is thin
      vec2 lp = (vWP.xz - vec2(${EYE_AT.x.toFixed(1)}, ${EYE_AT.z.toFixed(1)}));
      float rr = length(lp);
      float edge; vec2 id; float d = scaleCell(lp * 0.45, edge, id);
      float show = uScale * (0.45 + 0.55 * smoothstep(26.0, 6.0, rr)) * (0.6 + 0.4 * fract(sin(dot(id, vec2(12.9,78.2))) * 437.5));
      vec3 scaleCol = mix(vec3(0.05,0.08,0.08), vec3(0.16,0.22,0.2), edge) * (0.8 + 0.4 * (1.0 - d));
      diffuseColor.rgb = mix(diffuseColor.rgb, scaleCol, show * (0.35 + 0.65 * (1.0 - edge * 0.6)));`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 q = vWP.xz * 0.6;
      float c1 = sin(q.x*2.1 + uTime*0.9 + sin(q.y*1.7 + uTime*0.6)*1.5) * sin(q.y*2.3 - uTime*0.7 + sin(q.x*1.3 - uTime*0.5)*1.5);
      totalEmissiveRadiance += vec3(0.25, 0.55, 0.6) * pow(max(c1, 0.0), 4.0) * 0.3 * min(uDim,1.4) * (1.0 - smoothstep(8.0, 40.0, length(vWP.xz)));
      // bioluminescent pores between the scales, waking up
      float pore = smoothstep(0.08, 0.0, abs(d - 0.55)) * step(0.82, fract(sin(dot(id, vec2(3.1,9.7))) * 991.3));
      totalEmissiveRadiance += vec3(0.1, 0.9, 0.75) * pore * uScale * (0.4 + 0.6 * sin(uTime*1.7 + id.x*1.3 + id.y)) * 0.8;`);
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 220, 220), floorMat);
floor.rotation.x = -Math.PI / 2; floor.frustumCulled = false; ground.add(floor);

// ---------------------------------------------------------------------
// "rocks": smooth boulders, and long ridges that are really dorsal plates
// ---------------------------------------------------------------------
const rockTex = sandTex.clone(); rockTex.repeat.set(2, 2); rockTex.needsUpdate = true;
const rockNorm = normalFromHeight(256, 256, (u, v) => 0.5 + 0.25 * Math.sin(u * 40) * Math.sin(v * 31) + 0.25 * hash(Math.floor(u * 64), Math.floor(v * 64)), 3, [2, 2]);
export const rockMat = new THREE.MeshStandardMaterial({ color: 0x3c5a5c, map: rockTex, normalMap: rockNorm, roughness: 1 });
rockMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { uTime: U.uTime, uDim: U.uDim, ...W });
  sh.vertexShader = BACK_GLSL + '\n' + sh.vertexShader.replace('#include <project_vertex>', `
    vec4 wpos = modelMatrix * vec4(transformed, 1.0); wpos.xyz += mat3(uG) * backMove(toG(wpos.xyz));
    vec4 mvPosition = viewMatrix * wpos; gl_Position = projectionMatrix * mvPosition;`);
};
export const rocks = [];
for (let i = 0; i < 40; i++) {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, ph = [rand(0, 9), rand(0, 9), rand(0, 9)];
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const n = 1 + 0.18 * Math.sin(x * 2.3 + ph[0]) * Math.sin(y * 2.9 + ph[1]) + 0.12 * Math.sin(z * 3.7 + ph[2]) + 0.05 * Math.sin((x + y + z) * 9);
    p.setXYZ(k, x * n, y * n * (y < -0.2 ? 0.6 : 1), z * n);
  }
  g.computeVertexNormals();
  let a, d, px, pz; do { a = rand(0, 6.28); d = rand(6, 36); px = Math.cos(a) * d; pz = Math.sin(a) * d; } while (Math.hypot(px - EYE_AT.x, pz - EYE_AT.z) < 8.5);
  const r = new THREE.Mesh(g, rockMat), s = rand(0.4, 2.6);
  r.position.set(px, s * 0.3, pz); r.scale.set(s * rand(1, 1.8), s, s * rand(1, 1.6)); r.rotation.y = rand(0, 6);
  r.userData = { base: r.position.clone(), rot: r.rotation.clone(), ph: rand(0, 6) };
  ground.add(r); rocks.push(r);
}
// dorsal plates: rows of huge curved spines that read as rock ridges until the end
{
  const plateG = (() => {
    const g = new THREE.ConeGeometry(1, 1, 9, 6); g.translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) * 0.35 - y * y * 0.6); p.setX(i, p.getX(i) * (1 + 0.1 * Math.sin(y * 9))); }
    g.computeVertexNormals(); return g;
  })();
  for (const side of [-1, 1]) for (let k = 0; k < 9; k++) {
    const m = new THREE.Mesh(plateG, rockMat), z = 18 + k * 5.5, x = side * (12 + k * 1.8) + rand(-1, 1);
    const s = rand(2.2, 4.2) * (1 - k * 0.05);
    m.position.set(x, -0.3, z); m.scale.set(s * 1.3, s * 1.6, s); m.rotation.set(-0.35, side * 0.4, side * 0.12);
    m.userData = { base: m.position.clone(), rot: m.rotation.clone(), ph: rand(0, 6) };
    ground.add(m); rocks.push(m);
  }
}

// ---------------------------------------------------------------------
// plankton glints, kelp, light rays, marine snow
// ---------------------------------------------------------------------
{
  const N = 1100, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = 1 + Math.pow(Math.random(), 0.7) * 34, a = rand(0, 6.28); pos.set([Math.cos(a) * r, 0.05, Math.sin(a) * r], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(g, pointsMat(`uniform float uTime, uPx, uDim; attribute float aSeed; varying vec3 vC; varying float vA;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = (0.06 + aSeed*0.08) * uPx / -mv.z;
      gl_Position = projectionMatrix*mv; vA = (0.25 + 0.75*min(uDim,1.)) * (0.35 + 0.65*pow(0.5+0.5*sin(uTime*(0.6+aSeed)+aSeed*40.), 3.));
      vC = mix(vec3(0.2,0.9,1.), vec3(0.4,1.,0.7), aSeed); }`));
  p.frustumCulled = false; ground.add(p);
}
export const kelp = [];
{
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x1c6b52, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x03140e, transparent: true, opacity: 0.85 });
  kelpMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float s = position.y / 7.0; float ph = modelMatrix[3].x * 1.3 + modelMatrix[3].z * 0.7;
      transformed.x += sin(uTime*0.6 + ph + s*2.0) * s*s*1.1; transformed.z += cos(uTime*0.5 + ph + s*1.7) * s*s*0.8;`);
  };
  const blade = new THREE.PlaneGeometry(0.22, 7, 1, 24); blade.translate(0, 3.5, 0);
  { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 7; p.setX(i, p.getX(i) * (0.4 + Math.sin(y * Math.PI) * 1.2) + Math.sin(y * 18) * 0.04); } blade.computeVertexNormals(); }
  for (let i = 0; i < 46; i++) {
    const r = rand(6, 30), a = rand(0, 6.28), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - EYE_AT.x, z - EYE_AT.z) < 7) continue;
    const m = new THREE.Mesh(blade, kelpMat); m.position.set(x, 0, z); m.rotation.y = rand(0, 6.28); m.scale.y = rand(0.45, 1.15);
    m.frustumCulled = false; ground.add(m); kelp.push(m);
  }
}
export const rayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uO: { value: 0.11 } },
  vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uO; varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ gl_FragColor = vec4(vec3(0.55,0.9,1.0), uO * pow(abs(dot(vN, vV)), 2.) * smoothstep(0.0, 0.7, vY)); }`,
});
export const rays = [];
for (let i = 0; i < 8; i++) {
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.5, rand(2.6, 4.6), 46, 24, 1, true), rayMat);
  const a = rand(0, 6.28), r = rand(4, 22); ray.position.set(Math.cos(a) * r, 21, Math.sin(a) * r);
  ray.userData = { rx: rand(-.12, .12), rz: rand(-.12, .12), ph: rand(0, 9) }; scene.add(ray); rays.push(ray);
}
export const snow = (() => {
  const N = 3500, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([rand(-25, 25), rand(0, 20), rand(-25, 25)], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  // uRise pushes the snow upward: water displaced by something enormous moving beneath you
  const p = new THREE.Points(g, pointsMat(`uniform float uTime, uPx, uDim, uRise; attribute float aSeed; varying vec3 vC; varying float vA;
    void main(){ vec3 p = position; p.y = mod(p.y - uTime*(0.08+aSeed*0.15) + uRise*(0.6+aSeed), 20.);
      p.x += sin(uTime*0.3 + aSeed*20.)*0.4; p.z += cos(uTime*0.25 + aSeed*17.)*0.4;
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (0.025 + aSeed*0.03) * uPx / -mv.z;
      gl_Position = projectionMatrix*mv; vA = 0.2 + 0.4*min(uDim,1.); vC = vec3(0.7,0.95,1.); }`, { uRise: { value: 0 } }));
  p.frustumCulled = false; scene.add(p); return p;
})();

// silt that lifts off the back when it moves
export const silt = (() => {
  const N = 2600, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = Math.pow(Math.random(), 0.6) * 24, a = rand(0, 6.28); pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = pointsMat(`uniform float uTime, uPx, uLift; attribute float aSeed; varying vec3 vC; varying float vA;
    void main(){ vec3 p = position; float k = uLift * (0.4 + aSeed * 1.6);
      p.y += k * (1.0 + aSeed * 3.0); p.x += sin(uTime*0.7 + aSeed*30.) * k * 0.6; p.z += cos(uTime*0.6 + aSeed*20.) * k * 0.6;
      vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (0.05 + aSeed*0.12) * uPx / -mv.z; gl_Position = projectionMatrix*mv;
      vA = min(uLift, 1.0) * 0.45 * (1.0 - smoothstep(4.0, 9.0, p.y)); vC = mix(vec3(0.55,0.7,0.65), vec3(0.3,0.9,0.8), aSeed*aSeed); }`, { uLift: { value: 0 } });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.position.copy(EYE_AT); ground.add(p);
  return { p, mat: m };
})();

// ---------------------------------------------------------------------
// distant shadows: something huge passing at the edge of visibility
// ---------------------------------------------------------------------
export const shadowShape = (() => {
  const pts = []; for (let i = 0; i <= 30; i++) { const s = i / 30; pts.push(new THREE.Vector2(Math.max(5.5 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.8), 0.05), (s - 0.5) * 70)); }
  const g = new THREE.LatheGeometry(pts, 20); g.rotateX(Math.PI / 2); g.scale(1, 0.6, 1);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000507, transparent: true, opacity: 0 }));
  m.visible = false; scene.add(m); return m;
})();

// ---------------------------------------------------------------------
// the glowing reef: grows on its back
// ---------------------------------------------------------------------
export const reef = (() => {
  const grp = new THREE.Group(); grp.visible = false; ground.add(grp);
  const shade = (g, h) => {
    const pos = g.attributes.position, c = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const v = Math.pow(Math.min(Math.max(pos.getY(i) / h, 0), 1), 1.6); c.set([0.04 + v, 0.04 + v, 0.04 + v], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g;
  };
  const limb = (r0, r1, len, x, y, z, rx, rz) => { const g = new THREE.CylinderGeometry(r1, r0, len, 7, 3); g.translate(0, len / 2, 0); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g; };
  const tip = (r, x, y, z) => new THREE.SphereGeometry(r, 9, 7).translate(x, y, z);
  // branching coral, two levels of branches
  const A = [limb(0.07, 0.045, 0.38, 0, 0, 0, 0, 0)];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * 6.283 + rand(-.3, .3), tilt = rand(0.35, 0.8), len = rand(0.3, 0.55);
    A.push(limb(0.04, 0.024, len, 0, 0.32, 0, Math.cos(a) * tilt, Math.sin(a) * tilt));
    const rx = Math.cos(a) * tilt, rz = Math.sin(a) * tilt, ex = -Math.cos(rx) * Math.sin(rz) * len, ey = 0.32 + Math.cos(rx) * Math.cos(rz) * len, ez = Math.sin(rx) * len;
    A.push(tip(0.04, ex, ey, ez));
    for (let j = 0; j < 2; j++) { const l2 = len * 0.45, t2 = tilt + rand(-0.4, 0.5), a2 = a + rand(-0.8, 0.8); A.push(limb(0.02, 0.012, l2, ex, ey - 0.05, ez, Math.cos(a2) * t2, Math.sin(a2) * t2)); }
  }
  const geoA = shade(mergeGeo(A.map(g => g.toNonIndexed())), 0.8);
  // tube anemone
  const B = [new THREE.CylinderGeometry(0.09, 0.11, 0.08, 10).translate(0, 0.04, 0)];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * 6.283, tilt = rand(0.15, 0.6), len = rand(0.22, 0.38);
    B.push(limb(0.014, 0.008, len, Math.cos(a) * 0.07, 0.07, Math.sin(a) * 0.07, Math.sin(a) * tilt, -Math.cos(a) * tilt));
    B.push(tip(0.017, Math.cos(a) * (0.07 + Math.sin(tilt) * len), 0.07 + Math.cos(tilt) * len, Math.sin(a) * (0.07 + Math.sin(tilt) * len)));
  }
  const geoB = shade(mergeGeo(B.map(g => g.toNonIndexed())), 0.45);
  // sea fan: a lattice disc
  const C = [];
  for (let k = 0; k < 11; k++) { const a = -1.1 + (k / 10) * 2.2; C.push(limb(0.016, 0.008, 0.85, 0, 0, 0, 0, a * 0.9)); }
  for (let k = 1; k < 5; k++) { const tg = new THREE.TorusGeometry(k * 0.17, 0.006, 4, 24, Math.PI * 0.75); tg.rotateZ(Math.PI * 0.125); C.push(tg); }
  const geoC = shade(mergeGeo(C.map(g => g.toNonIndexed ? g.toNonIndexed() : g)), 0.85);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uDim: U.uDim, ...W });
    sh.vertexShader = BACK_GLSL + '\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wpos = modelMatrix * instanceMatrix * vec4(transformed, 1.0); wpos.xyz += mat3(uG) * backMove(toG(wpos.xyz));
      wpos.x += sin(uTime*1.3 + wpos.z) * 0.03 * transformed.y;
      vec4 mvPosition = viewMatrix * wpos; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'uniform float uReef;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= uReef;\n#include <opaque_fragment>');
  };
  const items = [];
  const make = (geo, n, s0, s1) => {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; grp.add(im);
    for (let i = 0; i < n; i++) {
      let x, z, r; do { r = 1.7 + Math.pow(Math.random(), 0.7) * 11; const a = rand(0, 6.283); x = Math.cos(a) * r; z = Math.sin(a) * r; } while (Math.hypot(x - EYE_AT.x, z - EYE_AT.z) < 5.2);
      items.push({ im, i, x, z, ry: rand(0, 6.28), s: rand(s0, s1), d: r * 0.22 + rand(0, 0.5), tx: rand(-1, 1), tz: rand(-1, 1) });
      const PAL = [0x58f3ff, 0xff5fd2, 0x9a7cff, 0x5dffc0, 0xffa0e0, 0x6fb6ff, 0xffd36a];
      im.setColorAt(i, new THREE.Color(PAL[(Math.random() * PAL.length) | 0]).multiplyScalar(rand(0.8, 1.3)));
    }
  };
  make(geoA, 80, 0.9, 2.5); make(geoB, 70, 0.7, 1.8); make(geoC, 26, 0.8, 1.6);
  return { grp, mat, items, dummy: new THREE.Object3D(), set: false };
})();
