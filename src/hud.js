// Deep Light · what you carry: torch, wrist gauge, your (virtual) arm; plus subtitles, credits, WATCH AGAIN.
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
const RADIO = 'rgba(255,200,90,.9)', RED = 'rgba(255,40,70,.95)';
export const cues = [
  { m: textPlane(['Look at a jellyfish to light it up', 'Look around. Sound on.'], 4.2, 1.0, [110, 80]), a: 0.8, b: 5.6, d: 4.3, dy: 0.5 },
  { m: textPlane(['Reach out. Touch one.'], 1.7, 0.32, [120]), a: 2.4, b: 6.0, d: 2.2, dy: -0.45, xrOnly: true },
  { m: textPlane(['RADIO · SURFACE', '“Stay quiet. It can hear you.”'], 4.6, 1.0, [60, 92], RADIO, ['#ffd27a', '#ffffff']), a: T.RADIO1 + 0.3, b: T.RADIO1 + 3.4, d: 4.3, dy: 0.2, f: 0.35, follow: true },
  { m: textPlane(['Don’t move.'], 3.0, 0.7, [170], RED), a: T.SHARK + 1.4, b: T.SHARK + 3.4, d: 4.3, dy: 0.4 },
  { m: textPlane(['RADIO · SURFACE', '“Swim up! We’ve found you!”'], 4.6, 1.0, [60, 92], RADIO, ['#ffd27a', '#ffffff']), a: T.RADIO2 + 0.3, b: T.RADIO2 + 3.2, d: 4.3, dy: 0.2, f: 0.35, follow: true },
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
// YOUR ARM (on screens and phones: the diver's forearm, glove and gauge in the corner of your view)
// =====================================================================
export const arm = (() => {
  const grp = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0x111619, roughness: 0.8 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x1d2a30, roughness: 0.6 });
  const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.26, 6, 14), suit); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.1; grp.add(sleeve);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 18), glove); cuff.rotation.x = Math.PI / 2; cuff.position.z = -0.04; grp.add(cuff);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), glove); palm.scale.set(1.05, 0.45, 1.25); palm.position.z = -0.1; grp.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.055, 4, 8), glove); f.rotation.x = Math.PI / 2 - 0.25; f.position.set(-0.03 + i * 0.02, -0.008, -0.175 + Math.abs(i - 1.5) * 0.008); grp.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.045, 4, 8), glove); th.rotation.set(Math.PI / 2, 0, 0.9); th.position.set(0.052, -0.005, -0.1); grp.add(th);
  const wrist = new THREE.Object3D(); wrist.position.set(0, 0.0, -0.02); grp.add(wrist);
  const mid = new THREE.Object3D(); mid.position.set(0, 0.02, -0.1); grp.add(mid);
  const tip = new THREE.Object3D(); tip.position.set(0, 0.012, -0.19); grp.add(tip);
  return { grp, wrist, mid, tip, parts: grp.children.slice(0, 7) };
})();

// =====================================================================
// THE WRIST GAUGE (fictional simulation readings, clearly labelled)
// =====================================================================
export const gauge = (() => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.08), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthTest: false, toneMapped: false }));
  m.renderOrder = 1500;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.09, 0.012), new THREE.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.4, metalness: 0.7 }));
  bezel.position.z = -0.0065; m.add(bezel);
  return { m, c, x, tex, next: 0, sweep: 0, blips: [] };
})();
export function drawGauge(d) { // d = { depth, o2, bpm, battery, sonar, signal, warn, now }
  const { x } = gauge, alarm = !!d.warn, col = alarm ? '#ff3b5c' : '#7ff3ff', W = 640, H = 400;
  x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(2,10,14,.9)'; x.strokeStyle = col; x.lineWidth = 6;
  x.beginPath(); x.roundRect(5, 5, W - 10, H - 10, 30); x.fill(); x.stroke();
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  // left column: depth, O2, heart, torch
  x.fillStyle = '#8fb9c2'; x.font = '600 24px system-ui'; x.fillText('DEPTH', 28, 46);
  x.fillStyle = '#fff'; x.font = '800 64px system-ui'; x.fillText(d.depth.toFixed(0) + ' m', 24, 106);
  x.fillStyle = '#8fb9c2'; x.font = '600 24px system-ui'; x.fillText('O₂', 28, 148); x.fillText('TORCH', 196, 148);
  const o2c = d.o2 < 30 ? '#ff3b5c' : '#7ff3ff';
  x.fillStyle = o2c; x.font = '800 44px system-ui'; x.fillText(Math.max(0, d.o2).toFixed(0) + '%', 26, 192);
  x.fillStyle = d.battery < 15 ? '#ff3b5c' : '#ffd27a'; x.fillText(Math.max(0, d.battery).toFixed(0) + '%', 194, 192);
  x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(28, 204, 140, 12); x.fillRect(196, 204, 140, 12);
  x.fillStyle = o2c; x.fillRect(28, 204, 140 * Math.max(0, d.o2) / 100, 12);
  x.fillStyle = d.battery < 15 ? '#ff3b5c' : '#ffd27a'; x.fillRect(196, 204, 140 * Math.max(0, d.battery) / 100, 12);
  x.fillStyle = '#ff8a9b'; x.font = '700 34px system-ui'; x.fillText('♥ ' + d.bpm.toFixed(0) + ' bpm', 28, 260);
  // radio signal bars
  x.fillStyle = '#8fb9c2'; x.font = '600 22px system-ui'; x.fillText('RADIO', 232, 260);
  for (let i = 0; i < 4; i++) { x.fillStyle = d.signal > (i + 0.5) / 4 ? '#ffd27a' : 'rgba(255,255,255,.15)'; x.fillRect(310 + i * 12, 262 - (i + 1) * 8, 8, (i + 1) * 8); }
  // right: sonar
  const cx = 500, cy = 150, R = 108;
  x.strokeStyle = 'rgba(127,243,255,.35)'; x.lineWidth = 2;
  [R, R * 0.66, R * 0.33].forEach(r => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); });
  x.beginPath(); x.moveTo(cx - R, cy); x.lineTo(cx + R, cy); x.moveTo(cx, cy - R); x.lineTo(cx, cy + R); x.stroke();
  gauge.sweep = (d.now * 2.2) % (Math.PI * 2);
  const sg = x.createConicGradient ? x.createConicGradient(gauge.sweep - 0.9, cx, cy) : null;
  if (sg) { sg.addColorStop(0, 'rgba(127,243,255,0)'); sg.addColorStop(0.14, 'rgba(127,243,255,.45)'); sg.addColorStop(0.145, 'rgba(127,243,255,0)'); x.fillStyle = sg; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); }
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
  if (d.sonar >= 3) { // the contact is bigger than the screen
    const a = 0.35 + 0.25 * Math.sin(d.now * 3); x.fillStyle = `rgba(255,59,92,${a})`; x.beginPath(); x.ellipse(cx, cy + 40, 200, 120, 0, 0, 7); x.fill();
  } else if (d.sonar > 0) {
    const n = d.sonar === 2 ? 7 : 1;
    for (let i = 0; i < n; i++) { const a = i * 2.4 + d.now * 0.1, r = R * (0.45 + 0.4 * ((i * 0.37) % 1)); x.fillStyle = `rgba(255,59,92,${0.5 + 0.5 * Math.sin(d.now * 6 + i)})`; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 9, 0, 7); x.fill(); }
  }
  x.restore();
  x.fillStyle = '#8fb9c2'; x.font = '600 20px system-ui'; x.textAlign = 'center'; x.fillText('SONAR', cx, cy + R + 28);
  // warning strip
  if (alarm) {
    const blink = Math.floor(d.now * 2.5) % 2 === 0;    // 2.5 Hz text blink, small area: no strobe
    x.fillStyle = blink ? 'rgba(255,59,92,.95)' : 'rgba(255,59,92,.55)'; x.beginPath(); x.roundRect(22, 290, W - 44, 56, 12); x.fill();
    x.fillStyle = '#fff'; x.font = `800 ${d.warn.length > 26 ? 26 : 32}px system-ui`; x.fillText('⚠ ' + d.warn, W / 2, 330);
  }
  x.fillStyle = 'rgba(160,190,200,.75)'; x.font = '600 18px system-ui'; x.textAlign = 'center'; x.fillText('FICTIONAL SIMULATION · NOT REAL DIVE DATA', W / 2, 380);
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
