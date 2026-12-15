// Deep Light · what you carry: the torch and the dive card; plus the opening cue, credits, WATCH AGAIN.
import { THREE, scene, camera, S, T, rand, smooth, canvasTex } from './core.js';

// =====================================================================
// TEXT IN THE WORLD (subtitles, the odd instruction)
// =====================================================================
export function textPlane(lines, w, h, sizes, glow = 'rgba(90,230,255,.9)', colors) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(2048 * h / w);
  const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  const total = lines.reduce((s, _, i) => s + (sizes[i] || sizes[0]) * 1.25, 0);
  let y = c.height / 2 - total / 2 + (sizes[0] * 1.25) / 2;
  lines.forEach((t, i) => {
    const s = sizes[i] || sizes[0];
    x.font = `${i === 0 ? 800 : 500} ${s}px system-ui, -apple-system, Segoe UI, sans-serif`;
    x.shadowColor = glow; x.shadowBlur = s * 0.35; x.fillStyle = (colors && colors[i]) || (i === 0 ? '#ffffff' : '#bdf6ff');
    x.fillText(t, c.width / 2, y); y += s * 1.25;
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, opacity: 0, fog: false }));
  m.renderOrder = 10; m.visible = false; scene.add(m); return m;
}
export const cues = [
  { m: textPlane(['Look up.'], 2.2, 0.54, [160], 'rgba(255,95,124,.85)'), a: T.KRAKEN + 0.36, b: T.KRAKEN + 2.7, d: 4.4, dy: 0.85 },
  { m: textPlane(['Look or point at a jellyfish', 'Watch it glow. Sound on.'], 4.2, 1.0, [110, 80]), a: 0.8, b: 5.4, d: 4.3, dy: 0.5 },
  { m: textPlane(['Reach out. Touch one.'], 1.7, 0.32, [120]), a: 2.0, b: 5.8, d: 2.2, dy: -0.45, xrOnly: true },
];

// =====================================================================
// HEAD-LOCKED RETICLE + FADER (fades only; never a strobe)
// =====================================================================
export const reticle = new THREE.Group();
const ringA = new THREE.Mesh(new THREE.RingGeometry(0.010, 0.014, 40), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.7, depthTest: false }));
export const ringB = new THREE.Mesh(new THREE.RingGeometry(0.016, 0.022, 40, 1, 0, 0.001), new THREE.MeshBasicMaterial({ color: 0x7ff3ff, depthTest: false }));
ringA.renderOrder = ringB.renderOrder = 1000; reticle.add(ringA, ringB); reticle.position.z = -1; camera.add(reticle);
export const fader = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 8), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 1, depthTest: false, fog: false }));
fader.renderOrder = 2000; camera.add(fader);

// =====================================================================
// THE TORCH: old, and it knows it
// =====================================================================
export const torch = new THREE.SpotLight(0xfff0d6, 0, 26, 0.36, 0.55, 1.3);
export const torchRig = new THREE.Group(); torchRig.add(torch, torch.target); torch.target.position.set(0, 0, -1);
export const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uO: { value: 0 } },
  vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uO; varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ gl_FragColor = vec4(vec3(1.0,0.95,0.85), uO * pow(abs(dot(vN, vV)), 1.5) * pow(vY, 2.2)); }`,
});
{ const g = new THREE.CylinderGeometry(0.03, 2.4, 9, 28, 1, true); g.translate(0, -4.5, 0); g.rotateX(Math.PI / 2); torchRig.add(new THREE.Mesh(g, beamMat)); }
{ // the torch body itself (you see it in your hand)
  const m = new THREE.MeshStandardMaterial({ color: 0x1b2328, roughness: 0.5, metalness: 0.6 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.16, 16), m); b.rotation.x = Math.PI / 2; b.position.z = 0.06; torchRig.add(b);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 20), new THREE.MeshBasicMaterial({ color: 0xfff0d6 })); lens.position.z = -0.021; lens.rotation.y = Math.PI; torchRig.add(lens);
  torchRig.userData.lens = lens;
}

// =====================================================================
// THE DIVE CARD: the original clean flat card. Depth, O2, heart rate. (Fictional readings.)
// Quest: on your left controller / wrist. Screens: low in the left corner of your view, flat and upright.
// =====================================================================
export const gauge = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthTest: false, toneMapped: false }));
  m.renderOrder = 1500; return { m, c, x, tex, next: 0 };
})();
export function drawGauge(depth, o2, bpm, warn, line) {
  const { x } = gauge, col = warn ? '#ff3b5c' : '#7ff3ff';
  x.clearRect(0, 0, 512, 256); x.fillStyle = 'rgba(3,12,16,.82)'; x.strokeStyle = col; x.lineWidth = 6;
  x.beginPath(); x.roundRect(6, 6, 500, 244, 28); x.fill(); x.stroke();
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#8fb9c2'; x.font = '600 30px system-ui'; x.fillText('DEPTH', 34, 58); x.fillText('O\u2082', 290, 58);
  x.fillStyle = '#fff'; x.font = '800 70px system-ui'; x.fillText(depth.toFixed(0) + ' m', 30, 132);
  x.fillStyle = col; x.fillText(Math.max(0, o2).toFixed(0) + '%', 286, 132);
  x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(34, 162, 444, 22); x.fillStyle = col; x.fillRect(34, 162, 444 * Math.max(0, o2) / 100, 22);
  if (line) { x.fillStyle = '#ffd27a'; x.font = '600 30px system-ui'; x.fillText(line, 34, 230); }
  else { x.fillStyle = warn ? '#ff3b5c' : '#ff8a9b'; x.font = '700 36px system-ui'; x.fillText('\u2665 ' + bpm.toFixed(0) + ' bpm', 34, 230);
    if (warn && Math.floor(performance.now() / 400) % 2) { x.fillStyle = '#ff3b5c'; x.fillText('LOW OXYGEN', 270, 230); } }
  gauge.tex.needsUpdate = true;
}

// =====================================================================
// CREDITS (57–60 s) + WATCH AGAIN
// =====================================================================
export const credits = (() => {
  const L = [['DEEP LIGHT', 'title'], ['The deeper you go, the less human the world becomes.', 'sub'], ['', 'gap'], ['DIVE STATUS: SIGNAL LOST', 'status'], ['', 'gap'],
    ['Created by Bettina Anne Sam', 'name'], ['Be Seen. Be Found. Be Felt.', 'small'], ["St. Xavier's College (Autonomous), Palayamkottai", 'small'], ['', 'gap'],
    ['three.js · WebXR · Web Audio · a fictional simulation', 'tiny']];
  const ST = { title: [170, 900, '#ffffff'], sub: [54, 500, '#bdf6ff'], status: [64, 800, '#ff3b5c'], name: [58, 700, '#ffffff'], small: [42, 500, '#9fc3cc'], tiny: [32, 500, '#6f97a2'], gap: [36, 400, '#000'] };
  const W = 1800, H = L.reduce((h, [, k]) => h + ST[k][0] * 1.4, 0) + 80, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; let y = 40;
  L.forEach(([txt, k]) => { const [sz, wt, col] = ST[k]; y += sz * 0.7; x.font = `${wt} ${sz}px system-ui, -apple-system, Segoe UI, sans-serif`; x.fillStyle = col;
    x.shadowColor = k === 'title' || k === 'status' ? 'rgba(255,40,70,.8)' : 'rgba(90,230,255,.5)'; x.shadowBlur = sz * 0.3; if (txt) x.fillText(txt, W / 2, y); y += sz * 0.7; });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const w = 4.2, h = w * H / W;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 }));
  m.renderOrder = 3000; m.visible = false; scene.add(m);
  return { m, h };
})();
export const again = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300; const x = c.getContext('2d');
  x.fillStyle = 'rgba(40,0,8,.85)'; x.strokeStyle = '#ff3b5c'; x.lineWidth = 10; x.beginPath(); x.roundRect(10, 10, 1004, 200, 100); x.fill(); x.stroke();
  x.fillStyle = '#fff'; x.font = '800 92px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('⟲  WATCH AGAIN', 512, 112);
  x.fillStyle = '#9fc3cc'; x.font = '500 40px system-ui'; x.fillText('look at it, or point and pull the trigger', 512, 262);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.44), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  m.renderOrder = 3001; m.visible = false; scene.add(m); return { m };
})();
