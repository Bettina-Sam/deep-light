// Deep Light · anatomy: the toolkit every creature is built from.
// Bodies are lofted from cross-sections (not spheres and cones), teeth are curved and uneven, fins have thickness,
// and the skin shader bends the whole spine when it swims.
import { THREE, U, NOISE_GLSL, rand, clamp } from './core.js';

// ---- a body lofted along z: prof(s) → { w, h, y, sq } for s 0 (tail) … 1 (nose); sq = superellipse exponent (2 = ellipse)
export function bodyGeo(z0, z1, nz, nr, prof) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nz; i++) {
    const s = i / nz, z = z0 + (z1 - z0) * s, P = prof(s), sq = P.sq || 2;
    for (let j = 0; j <= nr; j++) {
      const a = j / nr * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / sq) * P.w, y = (P.y || 0) + Math.sign(sn) * Math.pow(Math.abs(sn), 2 / sq) * (sn > 0 ? (P.h) : (P.hb ?? P.h));
      pos.push(x, y, z); uv.push(j / nr, s);
    }
  }
  for (let i = 0; i < nz; i++) for (let j = 0; j < nr; j++) { const a = i * (nr + 1) + j, b = a + nr + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// smooth bump: 0 outside [a, b], 1 at the middle
export const bump = (s, a, b) => { const t = clamp((s - a) / (b - a), 0, 1); return Math.sin(t * Math.PI); };

// ---- a fang: curved, flattened like a blade, sharp; base at the origin, growing along +y, curving toward +z
export function fangGeo(r, len, bend, seg = 7, radial = 6, flat = 0.6) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const s = i / seg, y = s * len, z = bend * len * s * s, rr = r * Math.pow(1 - s, 0.85) + 0.0004;
    for (let j = 0; j <= radial; j++) { const a = j / radial * Math.PI * 2; pos.push(Math.cos(a) * rr * flat, y, z + Math.sin(a) * rr); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a row of uneven teeth set along a curve, merged into one mesh. at(s) → { p: Vector3, n: Vector3 (out of the gum), t: Vector3 (toward the throat) }
export function teethRow(n, at, { r = 0.01, len = 0.05, vary = 0.6, bend = 0.25, skip = 0.12 } = {}) {
  const parts = [], q = new THREE.Quaternion(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), zz = new THREE.Vector3(0, 0, 1), bas = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    if (Math.random() < skip) continue;                                  // gaps where a tooth has broken off
    const s = (i + rand(-0.25, 0.25)) / (n - 1), { p, n: nn, t } = at(clamp(s, 0, 1));
    const L = len * (1 - vary * 0.5 + vary * Math.random()) * (Math.random() < 0.12 ? 1.6 : 1), R = r * (0.7 + 0.6 * Math.random()) * (L / len) ** 0.5;
    const g = fangGeo(R, L, bend * rand(0.5, 1.4), 6, 5);
    // orient: +y along the gum normal, +z curving toward the throat, with a crooked twist
    const Y = nn.clone().normalize(), Z = t.clone().sub(Y.clone().multiplyScalar(t.dot(Y))).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
    bas.makeBasis(X, Y, Z); q.setFromRotationMatrix(bas); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-0.25, 0.25), rand(-0.5, 0.5), rand(-0.2, 0.2))));
    m.compose(p, q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m);
    const base = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < base.length; k += 3) base.set([p.x, p.y, p.z], k);
    g.setAttribute('aBase', new THREE.BufferAttribute(base, 3)); parts.push(g);
  }
  return parts.length ? mergeAll(parts) : new THREE.BufferGeometry();
}
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const mergeAll = parts => mergeGeometries(parts.map(g => (g.index ? g : g)), false);

// teeth that grow out of the gum: every tooth scales from its own root (no popping)
export function toothMaterial(opts = {}) {
  const u = { uGrow: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xeee6d6, roughness: 0.25, emissive: 0x16120a, ...opts });
  m.onBeforeCompile = sh => { sh.uniforms.uGrow = u.uGrow; sh.vertexShader = 'attribute vec3 aBase; uniform float uGrow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = aBase + (transformed - aBase) * uGrow;'); };
  m.userData.u = u; return m;
}

// ---- a fin with real thickness: outline in (x, y), extruded and bevelled, thinner toward the edge
export function finGeo(outline, t = 0.02, curveSeg = 10) {
  const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: t * 0.4, bevelEnabled: true, bevelThickness: t * 0.5, bevelSize: t * 0.5, bevelSegments: 2, curveSegments: curveSeg });
  g.translate(0, 0, -t * 0.2); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

// ---- countershading baked into vertex colours (dark back, pale belly), plus a few optional stripes
export function countershade(g, top, belly, y0 = -0.02, y1 = 0.06, extra) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), T = new THREE.Color(top), B = new THREE.Color(belly), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = clamp((y - y0) / (y1 - y0), 0, 1); tmp.copy(B).lerp(T, k * k * (3 - 2 * k)); if (extra) extra(tmp, p.getX(i), y, p.getZ(i)); c.set([tmp.r, tmp.g, tmp.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

// ---- the skin: a standard material whose spine bends as it swims, with procedural relief and a wet sheen
// axis 'x' = side-to-side (fish, sharks), 'y' = up-and-down (dolphins, whales). zHead/zTail in object space.
export function skinMat({ color = 0xffffff, rough = 0.45, metal = 0.0, axis = 'x', zHead = 1, zTail = -1, amp = 0.1, waves = 1.2, detail = 6, relief = 0.035, scars = 0, emissive = 0x000000, side = THREE.FrontSide, extraFrag = '' } = {}) {
  const u = { uSwim: { value: 0 }, uAmp: { value: amp }, uMorph: { value: 0 }, uGlow: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors: true, emissive, side });
  // the hook's source is identical for every skin, so key the program on what is baked into it
  const key = 'skin:' + [axis, zHead, zTail, waves, detail, relief, scars, extraFrag].join('|'); m.customProgramCacheKey = () => key;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, { uTime: U.uTime });
    sh.vertexShader = 'uniform float uSwim, uAmp, uMorph, uTime; varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP = position;
      float tz = clamp((${zHead.toFixed(3)} - position.z) / ${(zHead - zTail).toFixed(3)}, 0.0, 1.0);
      float bendA = sin(uSwim - tz * ${(waves * Math.PI * 2).toFixed(3)}) * uAmp * (0.15 + tz * tz * 1.6);
      transformed.${axis} += bendA;`);
    sh.fragmentShader = `uniform float uMorph, uGlow, uTime; varying vec3 vOP;\n${NOISE_GLSL}
      vec3 bumpN(vec3 sp, vec3 sn, float h){ vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
        float det = dot(sx, r1); vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * sn - grad); }
      float gH;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nd = fbm(vOP.xz * ${detail.toFixed(2)} + vOP.y * ${(detail * 0.7).toFixed(2)});
        float fine = vnoise(vOP.zy * ${(detail * 9).toFixed(2)});
        gH = (nd * 0.8 + fine * 0.2) * ${relief.toFixed(3)};
        diffuseColor.rgb *= 0.82 + 0.36 * nd;
        ${scars ? `float sc = smoothstep(0.985, 1.0, sin(vOP.z * 47.0 + sin(vOP.y * 31.0) * 2.0 + vOP.x * 13.0)) * step(0.55, vnoise(vOP.zy * 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.82, 0.78), sc * ${scars.toFixed(2)}); gH += sc * 0.004;` : ''}
        ${extraFrag}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gH);');
  };
  m.userData.u = u; return m;
}

// ---- a tube rebuilt every frame along moving points (tentacles that reach, wrap and pull)
// radius(s) tapers; a row of suckers is shaded on the underside via the 'aS' (along) and 'aA' (around) attributes
export class DynTube {
  constructor(nSeg, nRad, mat) {
    this.nSeg = nSeg; this.nRad = nRad;
    const n = (nSeg + 1) * (nRad + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aS = new Float32Array(n), aA = new Float32Array(n), idx = [];
    for (let i = 0; i <= nSeg; i++) for (let j = 0; j <= nRad; j++) { aS[i * (nRad + 1) + j] = i / nSeg; aA[i * (nRad + 1) + j] = j / nRad; }
    for (let i = 0; i < nSeg; i++) for (let j = 0; j < nRad; j++) { const a = i * (nRad + 1) + j, b = a + nRad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); g.setAttribute('aA', new THREE.BufferAttribute(aA, 1)); g.setIndex(idx);
    this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false;
    this.pts = Array.from({ length: nSeg + 1 }, () => new THREE.Vector3());
    this._t = new THREE.Vector3(); this._n = new THREE.Vector3(); this._b = new THREE.Vector3(); this._p = new THREE.Vector3(); this._prev = new THREE.Vector3(); this.ref = new THREE.Vector3(0, 1, 0);
  }
  // rFn(s) → radius; ref = a direction the suckers should face away from (the underside faces -ref)
  update(rFn) {
    const { nSeg, nRad, pts, _t, _n, _b, _p, _prev } = this, P = this.m.geometry.attributes.position, N = this.m.geometry.attributes.normal;
    for (let i = 0; i <= nSeg; i++) {
      _t.subVectors(pts[Math.min(i + 1, nSeg)], pts[Math.max(i - 1, 0)]); if (_t.lengthSq() < 1e-10) _t.set(0, 0, 1); _t.normalize();
      if (i === 0) { _n.copy(this.ref); if (Math.abs(_n.dot(_t)) > 0.95) _n.set(1, 0, 0); }
      else _n.copy(_prev);
      _n.sub(_p.copy(_t).multiplyScalar(_n.dot(_t))).normalize(); _prev.copy(_n);       // parallel transport: no twisting
      _b.crossVectors(_t, _n); const r = rFn(i / nSeg);
      for (let j = 0; j <= nRad; j++) { const a = j / nRad * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * (nRad + 1) + j;
        const nx = _n.x * c + _b.x * s, ny = _n.y * c + _b.y * s, nz = _n.z * c + _b.z * s;
        P.setXYZ(k, pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); N.setXYZ(k, nx, ny, nz); }
    }
    P.needsUpdate = true; N.needsUpdate = true;
  }
}
// muscular tentacle skin: mottled, wet, with two rows of suckers on the underside (around = 0.5)
export function tentacleMat(color = 0x7a2a36, belly = 0xe8b8b0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.02 });
  m.customProgramCacheKey = () => 'tentacle:' + belly;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'attribute float aS, aA; varying float vS, vA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = aS; vA = aA;');
    sh.fragmentShader = `varying float vS, vA; uniform float uTime;\n${NOISE_GLSL}` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float under = 1.0 - smoothstep(0.115, 0.22, abs(vA - 0.5));
      vec2 cf = fract(vec2(vS * 26.0, (vA - 0.5) * 6.0)) - 0.5;
      float radius = length(cf * vec2(1.0, 1.12));
      float sucker = (1.0 - smoothstep(0.32, 0.43, radius)) * under;
      float ring = (1.0 - smoothstep(0.045, 0.12, abs(radius - 0.29))) * under;
      float mott = fbm(vec2(vS * 40.0, vA * 6.0));
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.65 + 0.6 * mott), vec3(${new THREE.Color(belly).toArray().map(v => v.toFixed(3)).join(',')}), under * 0.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35, sucker) + ring * 0.15;
      totalEmissiveRadiance += vec3(1.0, 0.16, 0.25) * ring * (0.55 + 0.3 * sin(19.0 * vS - uTime * 4.0));`);
  };
  return m;
}
