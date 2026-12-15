// Deep Light · the director: timeline, input, devices, comfort, the frame loop.
import { THREE, T, SCENES, renderer, scene, camera, rig, hemi, sun, lureLight, levLight, fillLight, throatLight, U, updatePx, S, once, UP, tA, tB, tC, tD, V,
  smooth, win, rand, clamp, steer, flick, buzz, spawnBurst, updateBursts, clearBursts, BG, BG_DARK, FOG } from './core.js';
import * as SND from './audio.js';
import { ground, rays, rayMat, snow, kelp, AREA } from './world.js';
import { jellies, hitMeshes, resetJellies, ignite, updateJellies, updateFish, resetFish, school, updateMantas, whale, dolphin } from './life.js';
import * as LIFE from './life.js';
import { angler, updateAngler, diver, updateDiver, resetDiver, pred, updatePred } from './predators.js';
import { HAND, vhand, updateVHand, parasite, updateParasite, coil, updateCoil } from './hand.js';
import { lids, eye, resetLeviathan, updateLeviathan, sandFall, debris, spines, lipTeeth, jaw2 } from './leviathan.js';
import { cues, reticle, ringB, fader, torch, torchRig, beamMat, gauge, drawGauge, credits, again } from './hud.js';

const params = new URLSearchParams(location.search);
let skip = parseFloat(params.get('t')) || 0;                 // ?t=46 jumps ahead (rehearsal)
const HOLD = params.has('hold') ? skip : null;               // ?t=48&hold freezes time (testing)
const CLEAN = params.has('clean');                           // &clean hides gauge, arm and HUD (screenshots for slides)
if (CLEAN) document.body.classList.add('clean');
// QA only: &view=dolphin,30,2.5,0.2 renders from an orbiting inspection camera (the story still tracks your real head)
const VIEW = params.get('view') ? params.get('view').split(',') : null;
const viewCam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.03, 400);

// =====================================================================
// THE WHALE (far off) AND THE DOLPHIN (much too close)
// =====================================================================
function updateWhale(dt, t, now) {
  const vis = S.running && t > 0.8 && t < 17;
  whale.grp.visible = vis; if (!vis) return;
  once('whaleIn', () => {   // a huge shape crossing at the edge of the blue, ahead and to one side
    whale.dir.copy(S.rightFlat); whale.pos.copy(S.head).addScaledVector(S.fwdFlat, 62).addScaledVector(S.rightFlat, -34); whale.pos.y = 14;
    SND.whaleCall(whale.grp, 0.5);
  });
  if (t > 8.6) once('whaleWarn', () => { SND.whaleWarn(whale.grp, 0.8); whale.away = 1; });
  if (whale.away) { whale.dir.lerp(tA.set(whale.dir.x, -0.1, whale.dir.z).normalize(), dt); }
  whale.pos.addScaledVector(whale.dir, (3.2 + (whale.away ? 3 : 0)) * dt);
  whale.grp.position.copy(whale.pos); whale.grp.lookAt(tC.copy(whale.pos).add(whale.dir));
  whale.mat.userData.u.uSwim.value += dt * (0.9 + (whale.away ? 1.2 : 0));
}
const dol = { prev: V(), vel: V(), ang: 0, face: V() };
function updateDolphin(dt, t, now) {
  const d0 = t - T.DOLPHIN, vis = S.running && d0 > 0 && t < T.D_GONE + 1.6;
  dolphin.grp.visible = vis; if (!vis) return;
  once('dolIn', () => {
    dol.ang = Math.atan2(S.fwdFlat.x, S.fwdFlat.z) + 0.7;
    dolphin.pos.copy(S.head).add(tA.set(Math.sin(dol.ang) * 13, 0, Math.cos(dol.ang) * 13)); dolphin.pos.y = 1.8; dol.prev.copy(dolphin.pos);
    SND.dolphinClicks(dolphin.grp, 0);
  });
  // how far gone it is: it changes slowly, in plain view
  const morph = smooth(T.D_TURN, T.D_SNAP - 0.2, t), lunge = smooth(T.D_SNAP - 0.35, T.D_SNAP, t) * (1 - smooth(T.D_SNAP + 0.25, T.D_SNAP + 0.7, t)), gone = smooth(T.D_SNAP + 0.5, T.D_GONE + 1.4, t);
  const stalk = smooth(T.D_TURN - 0.5, T.D_TURN + 1.2, t);
  // play: loops round you, porpoising, always crossing your view
  dol.ang += dt * (0.55 * (1 - stalk));
  const R = 4.4 - smooth(0, 3, d0) * 0.6;
  const toward = Math.atan2(S.fwdFlat.x, S.fwdFlat.z); let da = Math.atan2(Math.sin(dol.ang - toward), Math.cos(dol.ang - toward));
  if (Math.abs(da) > 1.3) dol.ang -= Math.sign(da) * dt * 1.2;                           // stays where you can see it
  tA.set(S.head.x + Math.sin(dol.ang) * R, 1.6 + Math.sin(d0 * 2.4) * 0.5 * (1 - stalk), S.head.z + Math.cos(dol.ang) * R);
  // stalk: stops dead in front of you, hangs there, holds your gaze, drifts closer
  tB.copy(S.head).addScaledVector(S.fwdFlat, 3.0 - morph * 0.9 - lunge * 1.1).addScaledVector(S.rightFlat, Math.sin(now * 0.8) * 0.3 * (1 - lunge)); tB.y = S.head.y - 0.15;
  tA.lerp(tB, stalk);
  // gone: backs off without turning, then wheels and drops into the dark
  if (gone > 0) tA.addScaledVector(tC.copy(dolphin.pos).sub(S.head).setY(0).normalize(), gone * gone * 18).add(tD.set(0, -gone * 3, 0));
  dolphin.pos.lerp(tA, Math.min(dt * (lunge > 0 ? 10 : 2.2 + stalk * 2), 1));
  const dh = dolphin.pos.distanceTo(S.head); if (dh < 1.45) dolphin.pos.addScaledVector(tC.copy(dolphin.pos).sub(S.head).normalize(), 1.45 - dh);   // the snout stops short of your face
  dol.vel.subVectors(dolphin.pos, dol.prev).divideScalar(Math.max(dt, 1e-3)); dol.prev.copy(dolphin.pos);
  dolphin.grp.position.copy(dolphin.pos);
  if (dol.vel.lengthSq() > 0.04) dol.face.lerp(tC.copy(dol.vel).normalize(), Math.min(dt * 4, 1));
  tC.copy(S.head).sub(dolphin.pos).normalize(); dol.face.lerp(tC, Math.min(dt * 5 * stalk * (1 - gone), 1)).normalize();
  dolphin.grp.lookAt(tD.copy(dolphin.pos).add(dol.face));
  // playful roll → stiff, with small wrong twitches
  const jerk = morph > 0.2 && Math.sin(now * 19) > 0.85 ? 1 : 0;
  dolphin.body.rotation.set(jerk * 0.08 * morph, jerk * rand(-0.12, 0.12) * morph, (1 - stalk) * Math.sin(now * 1.3) * 0.6);
  dolphin.u.uSwim.value += dt * (7 * (1 - stalk) + 2 + gone * 14); dolphin.u.uAmp.value = 0.09 * (1 - stalk * 0.7) + gone * 0.08; dolphin.u.uMorph.value = morph;
  // the jaw opens a little, then more, the teeth lengthen; at the snap it opens wide and slams shut
  const snapShut = t > T.D_SNAP ? smooth(T.D_SNAP, T.D_SNAP + 0.1, t) : 0;
  dolphin.jaw.rotation.x = (morph * 0.35 + Math.sin(now * 2.7) * 0.03 * morph + lunge * 0.55) * (1 - snapShut * 0.95) + snapShut * smooth(T.D_SNAP + 0.3, T.D_SNAP + 1.2, t) * 0.4;
  dolphin.toothU.uGrow.value = 0.4 + morph * 0.9;
  dolphin.eyes.forEach(e => e.scale.set(0.6 + morph * 0.5, 1 + morph * 0.7, 1.2 + morph * 0.5)); dolphin.eyeM.color.setHex(0x1a1008).lerp(tD.set(0, 0, 0), morph); dolphin.eyeM.emissive.setRGB(0.12 * morph, 0, 0);
  if (d0 > 1.5) once('dolClick2', () => SND.dolphinClicks(dolphin.grp, 0));
  if (t > T.D_TURN) once('dolTurn', () => { SND.dolphinClicks(dolphin.grp, 1); SND.creak(dolphin.grp); });
  if (t > T.D_TURN + 1.6) once('dolHiss', () => SND.noiseHit({ dur: 1.2, f: 2600, f2: 800, q: 1.5, vol: 0.4, at: dolphin.grp }));
  if (t > T.D_SNAP) once('dolSnap', () => { SND.thump(70, 0.9, 0.25); SND.noiseHit({ dur: 0.1, f: 3000, q: 2, vol: 0.8, at: dolphin.grp }); buzz(0.9, 180); S.flash = 0.4; });
  if (t > T.D_SNAP + 0.5) once('dolFlee', () => SND.whoosh(dolphin.grp, 0.6, 1));
}

// =====================================================================
// RESTART (replay resets everything)
// =====================================================================
let t0 = 0, againDwell = 0, dwell = 0, dwellTarget = -1;
let nextBreath = 1, breathIn = true, nextHB = 0, nextBeep = 0, nextPing = 2.5, cardLine = '', cardLineUntil = 0;
const againHtml = document.getElementById('again');
function restart(at = 0) {
  t0 = performance.now() / 1000 - (skip || at); const t = skip || at; skip = 0;
  Object.assign(S, { fired: {}, fear: 0.1, o2: 100, battery: 100, torch: 1, flash: 0, blackout: false, shake: 0, sonar: 0, signal: 1, warn: '' });
  resetJellies(); resetDiver(); resetLeviathan(); resetFish(); clearBursts(); SND.resetAudio(); SND.stopVoice();
  cues.forEach(c => { c.placed = false; });
  whale.away = 0;
  [whale.grp, dolphin.grp, angler.grp, pred.grp, parasite.grp, coil.m].forEach(o => { o.visible = false; });
  lureLight.intensity = levLight.intensity = fillLight.intensity = throatLight.intensity = 0;
  credits.m.visible = again.m.visible = false; credits.m.material.opacity = 0; againHtml.hidden = true; againDwell = 0;
  nextBreath = t + 1; breathIn = true; nextHB = 0; nextBeep = 0; nextPing = t + 2.5; cardLine = ''; cardLineUntil = 0;
  if (t > T.BREATHE - 1) { rig.position.set(0, 0, 0); }
}
function watchAgain() { if (S.running) restart(0); }
againHtml.onclick = watchAgain;

// =====================================================================
// INPUT: Quest controllers + hand tracking, laptop, phone
// =====================================================================
const raycaster = new THREE.Raycaster(), tM = new THREE.Matrix4();
function hitFrom(origin, dir) { raycaster.set(origin, dir); raycaster.far = 30; const h = raycaster.intersectObjects(hitMeshes, false)[0]; return h ? h.object.userData.jelly : -1; }
const chimeFor = i => SND.chime(i);
const controllers = [], grips = [], hands = [];
[0, 1].forEach(i => {
  const c = renderer.xr.getController(i);
  c.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 0, -5)]), new THREE.LineBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.35 })));
  c.addEventListener('selectstart', () => {
    tM.identity().extractRotation(c.matrixWorld); c.getWorldPosition(tA); tB.set(0, 0, -1).applyMatrix4(tM);
    if (again.m.visible) { raycaster.set(tA, tB); if (raycaster.intersectObject(again.m)[0]) { watchAgain(); return; } }
    const j = hitFrom(tA, tB); if (j >= 0) ignite(j, chimeFor);
  });
  c.addEventListener('connected', e => { c.userData.side = e.data.handedness; c.userData.hand = !!e.data.hand; c.children[0].visible = !e.data.hand; });
  c.addEventListener('disconnected', () => { c.userData.side = null; });
  rig.add(c); controllers.push(c);
  const g = renderer.xr.getControllerGrip(i);
  g.addEventListener('connected', e => { g.userData.side = e.data.handedness; g.userData.hand = !!e.data.hand; });
  g.addEventListener('disconnected', () => { g.userData.side = null; });
  rig.add(g); grips.push(g);
  const h = renderer.xr.getHand(i);
  h.addEventListener('connected', e => { h.userData.side = e.data.handedness; });
  h.addEventListener('disconnected', () => { h.userData.side = null; });
  rig.add(h); hands.push(h);
});
import('three/addons/webxr/XRHandModelFactory.js').then(({ XRHandModelFactory }) => { const f = new XRHandModelFactory(); hands.forEach(h => h.add(f.createHandModel(h, 'mesh'))); }).catch(() => {});
import('three/addons/webxr/XRControllerModelFactory.js').then(({ XRControllerModelFactory }) => { const f = new XRControllerModelFactory(); grips.forEach(g => g.add(f.createControllerModel(g))); }).catch(() => {});

let yaw = 0, pitch = 0, dragging = false, moved = 0, lx = 0, ly = 0;
const el = renderer.domElement, keys = {};
el.addEventListener('pointerdown', e => { dragging = true; moved = 0; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); });
el.addEventListener('pointermove', e => {
  if (!dragging) return; const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  yaw += dx * 0.004; if (!gyro) pitch = clamp(pitch + dy * 0.004, -1.35, 1.35);
});
el.addEventListener('pointerup', e => {
  dragging = false; if (moved >= 8) return;
  raycaster.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const h = raycaster.intersectObjects(hitMeshes, false)[0]; if (h && S.t < T.HEAVE) ignite(h.object.userData.jelly, chimeFor);
});
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.key === 'r' || e.key === 'R') restart();
  if (e.key === 'f' || e.key === 'F') document.documentElement.requestFullscreen?.();
  const n = parseInt(e.key, 10); if (n >= 1 && n <= SCENES.length && S.running) restart(SCENES[n - 1][1]);
});
addEventListener('keyup', e => { keys[e.code] = false; });
let gyro = null, alpha0 = null, swimming = false;
const zee = V(0, 0, 1), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), eul = new THREE.Euler(), q0 = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
addEventListener('deviceorientation', e => {
  if (e.alpha == null) return; if (alpha0 == null) alpha0 = e.alpha;
  gyro = { a: THREE.MathUtils.degToRad(e.alpha - alpha0), b: THREE.MathUtils.degToRad(e.beta), g: THREE.MathUtils.degToRad(e.gamma) };
});
function applyGyro() {
  const orient = THREE.MathUtils.degToRad((screen.orientation && screen.orientation.angle) || window.orientation || 0);
  eul.set(gyro.b, gyro.a, -gyro.g, 'YXZ');
  camera.quaternion.setFromEuler(eul).multiply(q1).multiply(q0.setFromAxisAngle(zee, -orient)).premultiply(qYaw.setFromAxisAngle(UP, -yaw));
}
const swimBtn = document.getElementById('swim');
swimBtn.addEventListener('pointerdown', e => { e.preventDefault(); swimming = true; swimBtn.classList.add('on'); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => swimBtn.addEventListener(ev, () => { swimming = false; swimBtn.classList.remove('on'); }));
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); updatePx(); });

// =====================================================================
// START / VR BUTTONS (the rectangle in the corner: ENTER VR on Quest, full screen elsewhere)
// =====================================================================
const intro = document.getElementById('intro'), vrBtn = document.getElementById('vrBtn'), startBtn = document.getElementById('startBtn'), vrCorner = document.getElementById('vrCorner');
function begin() { intro.classList.add('hide'); SND.initAudio(); S.running = true; restart(); if (!renderer.xr.isPresenting && matchMedia('(pointer: coarse)').matches) swimBtn.hidden = false; }
startBtn.onclick = async () => {
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (_) {}
  begin();
};
async function enterVR() {
  if (renderer.xr.isPresenting) { renderer.xr.getSession().end(); return; }
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
  await renderer.xr.setSession(session);
  camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  swimBtn.hidden = true; vrCorner.textContent = 'EXIT VR'; begin();
  session.addEventListener('end', () => {
    SND.stopVoice(); camera.position.set(0, 1.5, 0); updatePx(); vrCorner.textContent = 'ENTER VR'; intro.classList.remove('hide');
    S.running = false; SND.setMaster(0); credits.m.visible = again.m.visible = false; againHtml.hidden = true;
  });
}
let xrOK = false;
vrBtn.onclick = enterVR;
vrCorner.onclick = () => { if (xrOK) { enterVR(); return; } if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
vrCorner.title = 'No VR headset here: click for full screen. On the Meta Quest this button enters VR.';
if (window.isSecureContext && navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => {
  if (ok) { xrOK = true; vrCorner.textContent = 'ENTER VR'; vrCorner.title = 'Enter VR'; vrBtn.hidden = false; }
}).catch(() => {});

// the finale's palette: the water turns to the creature's own blood-red light as its body emerges
const HEMI_SKY = hemi.color.clone(), HEMI_GND = hemi.groundColor.clone(), SUN_C = sun.color.clone();
const RED_SKY = new THREE.Color(0xb02414), RED_GND = new THREE.Color(0x2a0402), RED_BG = new THREE.Color(0x1c0202);
// pre-compile every shader so nothing stutters on the Quest when a creature first appears
const LATE = [whale.grp, dolphin.grp, angler.grp, diver.grp, diver.grab.m, pred.grp, parasite.grp, coil.m, vhand.grp, lids, eye.grp, sandFall.p, debris.im, spines.im, jaw2.grp, jaw2.stalk.m, ...lipTeeth.ims, credits.m, again.m];
LATE.forEach(o => { o.visible = true; }); renderer.compile(scene, camera); LATE.forEach(o => { o.visible = false; });

// =====================================================================
// YOUR HANDS: where the dive card sits, where the parasite lands and the tentacle wraps
// =====================================================================
const mq = new THREE.Quaternion(), mp = V(), ms = V();
let handMode = '', cardMode = '';
function placeCard(mode, grip) {
  if (mode === cardMode && (mode !== 'ctrl' || gauge.m.parent === grip)) return; cardMode = mode;
  if (mode === 'ctrl') { grip.add(gauge.m); gauge.m.position.set(0, 0.035, 0.07); gauge.m.rotation.set(-1.15, 0, 0); }
  else { camera.add(gauge.m); gauge.m.position.set(-0.19, -0.14, -0.38); gauge.m.rotation.set(0, 0.35, 0); }   // the original corner card
}
function updateHands(xr, t, now, dt) {
  let mode = 'screen', hand = null, grip = null;
  if (xr) {
    hand = hands.find(h => h.userData.side === 'left' && h.joints && h.joints.wrist && h.joints.wrist.visible);
    grip = grips.find(g => g.userData.side === 'left' && !g.userData.hand && g.visible);
    mode = hand ? 'hand' : grip ? 'ctrl' : 'screen';
  }
  handMode = mode; placeCard(mode, grip);
  updateVHand(dt, t, now, mode === 'screen');
  if (mode === 'hand') {
    hand.joints.wrist.matrixWorld.decompose(mp, mq, ms);
    hand.joints['middle-finger-metacarpal'].getWorldPosition(HAND.mid.position); hand.joints['index-finger-tip'].getWorldPosition(HAND.tip.position);
  } else if (mode === 'ctrl') {
    grip.matrixWorld.decompose(mp, mq, ms);
    HAND.mid.position.copy(V().set(0, 0.0, -0.06).applyQuaternion(mq).add(mp)); HAND.tip.position.copy(V().set(0, 0, -0.13).applyQuaternion(mq).add(mp));
  } else {
    vhand.grp.updateWorldMatrix(true, true); vhand.wrist.matrixWorld.decompose(mp, mq, ms);
    vhand.mid.getWorldPosition(HAND.mid.position); vhand.tip.getWorldPosition(HAND.tip.position);
  }
  HAND.wrist.position.copy(mp); HAND.up.set(0, 1, 0).applyQuaternion(mq); HAND.along.set(0, 0, -1).applyQuaternion(mq);
  if (mode === 'screen') HAND.along.set(0, 0, 1).applyQuaternion(mq);
  // the torch: in your right controller on Quest, otherwise held at your chest
  const rc = controllers.find(c => c.userData.side === 'right' && !c.userData.hand);
  const want = rc || camera;
  if (torchRig.parent !== want) { want.add(torchRig); if (rc) { torchRig.position.set(0, 0, -0.05); torchRig.rotation.set(0, 0, 0); } else { torchRig.position.set(0.17, -0.26, -0.1); torchRig.rotation.set(-0.1, 0, 0); } }
}

// touch points for jellies: fingertips and palms, or controllers
const touch = { n: 0, p: Array.from({ length: 8 }, () => V()) };
function updateTouch(xr) {
  touch.n = 0; if (!xr || !S.running) return;
  hands.forEach(h => { if (!h.userData.side || !h.joints) return; ['index-finger-tip', 'middle-finger-metacarpal', 'thumb-tip'].forEach(n => { const j = h.joints[n]; if (j && j.visible && touch.n < 8) j.getWorldPosition(touch.p[touch.n++]); }); });
  controllers.forEach(c => { if (c.userData.side && !c.userData.hand && c.visible && touch.n < 8) c.getWorldPosition(touch.p[touch.n++]); });
}

// =====================================================================
// FRAME LOOP
// =====================================================================
const hud = document.getElementById('hud'), clock = new THREE.Clock();
let snapReady = true, dim = 1;
function say(line, dur = 3.4) { cardLine = line; cardLineUntil = S.t + dur; }
function frame() {
  const dt = QA_DT || Math.min(clock.getDelta(), 0.1), now = QA_DT ? QA_NOW : performance.now() / 1000;
  U.uTime.value = now;
  let t = S.running ? now - t0 : 0;
  if (S.running && HOLD !== null) t = HOLD;
  if (S.running && QA_HOLD !== null) t = QA_HOLD;
  if (S.running && t > T.LOOP) { restart(); t = 0; }
  const xr = renderer.xr.isPresenting;
  S.t = t; S.dt = dt; S.now = now; S.xr = xr;

  // ---- look (your head is always yours: nothing here ever turns or shakes the camera)
  if (!xr) { if (gyro) applyGyro(); else camera.rotation.set(pitch, -yaw, 0); }
  else { const c0 = renderer.xr.getCamera().cameras[0]; if (c0 && c0.viewport && c0.viewport.w) U.uPx.value = c0.viewport.w * 0.5 * c0.projectionMatrix.elements[5]; }
  camera.getWorldPosition(S.head); camera.getWorldDirection(S.fwd); camera.getWorldQuaternion(S.camQ);
  S.fwdFlat.set(S.fwd.x, 0, S.fwd.z); if (S.fwdFlat.lengthSq() < 1e-4) S.fwdFlat.set(0, 0, -1); S.fwdFlat.normalize();
  S.rightFlat.set(-S.fwdFlat.z, 0, S.fwdFlat.x);

  // ---- locomotion: only by your own hand (thumbstick, WASD, swim) or by walking; it stops when the ground wakes
  let mx = 0, mz = 0;
  if (xr) {
    for (const src of renderer.xr.getSession().inputSources) {
      const gp = src.gamepad; if (!gp || gp.axes.length < 4) continue;
      const ax = gp.axes[2], ay = gp.axes[3];
      if (src.handedness === 'left') { if (Math.abs(ax) > 0.15) mx += ax; if (Math.abs(ay) > 0.15) mz -= ay; }
      if (src.handedness === 'right') {
        if (Math.abs(ax) > 0.7 && snapReady) { const ang = -Math.sign(ax) * Math.PI / 4; rig.position.sub(S.head).applyAxisAngle(UP, ang).add(S.head); rig.rotation.y += ang; snapReady = false; }
        else if (Math.abs(ax) < 0.3) snapReady = true;
      }
    }
  } else {
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (swimming) mz += 1;
  }
  if (S.running && (mx || mz) && t < T.BREATHE - 1) rig.position.addScaledVector(S.fwdFlat, mz * 1.4 * dt).addScaledVector(S.rightFlat, mx * 1.4 * dt);
  const hd = Math.hypot(rig.position.x, rig.position.z); if (hd > AREA) { rig.position.x *= AREA / hd; rig.position.z *= AREA / hd; }
  snow.position.set(S.head.x, 0, S.head.z);
  updateHands(xr, t, now, dt); updateTouch(xr);

  // ---- mood: the deeper the story goes, the darker the water (never black: you always see what is there)
  let dimT = 1, dread = 0, reefMusic = 0;
  if (t < T.D_TURN) { dimT = 1; reefMusic = 0.5; }
  else if (t < T.DIVER_YANK) { dimT = 0.9; dread = 0.35 + 0.3 * smooth(T.D_TURN, T.D_SNAP, t); }
  else if (t < T.LURE) { dimT = 0.75; dread = 0.85; }
  else if (t < T.BREATHE) { dimT = 0.55; dread = 0.3; reefMusic = 0.6 * (1 - smooth(T.LURE_NEAR, T.ANG_REVEAL, t)); }   // the lie: hope, briefly
  else if (t < T.SWALLOW) {
    // the lights die as the sand pours off; then nothing but the red eye. Slowly a red glow traces the whole body.
    const black = smooth(T.SAND, T.EYE_OPEN - 0.3, t), emerge = smooth(T.ROCKS - 0.5, T.ROLL + 1.2, t);
    dimT = 0.42 * (1 - black) + 0.015 * black + 0.3 * emerge; dread = 1; }
  else if (t < T.INSIDE) { dimT = 0.42 * (1 - smooth(T.SWALLOW, T.INSIDE, t)) + 0.04; dread = 1; }
  else { dimT = 0.03; dread = t < T.BLACK ? 1 : 0; }
  if (!S.running) dimT = 1;
  dim += (dimT - dim) * Math.min(dt * (dimT < dim ? 1.2 : 0.7), 1);
  // red: how far the water has turned to the creature's own blood-red light (only during the emergence)
  const red = S.running ? smooth(T.ROCKS - 0.5, T.ROLL + 1.2, t) * (1 - smooth(T.SWALLOW, T.INSIDE, t)) : 0;
  S.black = S.running ? smooth(T.SAND, T.EYE_OPEN - 0.3, t) * (1 - smooth(T.SWALLOW, T.INSIDE, t)) * (1 - red * 0.7) : 0;
  S.dim = dim; U.uDim.value = dim; hemi.intensity = 1.25 * dim; sun.intensity = 1.6 * dim * (1 - red * 0.6); rayMat.uniforms.uO.value = 0.16 * dim * (1 - S.black);
  hemi.color.copy(HEMI_SKY).lerp(RED_SKY, red); hemi.groundColor.copy(HEMI_GND).lerp(RED_GND, red); sun.color.copy(SUN_C).lerp(RED_SKY, red);
  scene.background.copy(BG_DARK).lerp(BG, Math.min(dim, 1)).lerp(RED_BG, red * 0.85); scene.fog.color.copy(BG_DARK).lerp(FOG, Math.min(dim, 1)).lerp(RED_BG, red * 0.85);
  scene.fog.density = 0.019 + 0.012 * (1 - Math.min(dim, 1)) + 0.012 * S.black;
  if (SND.A.ac && S.running) {
    SND.setBus(SND.A.calmBus, (1 - Math.min(dread * 1.2, 1)) * (t < T.BREATHE ? 1 : 0));
    SND.setBus(SND.A.dreadBus, dread); SND.setBus(SND.A.reefBus, reefMusic * 0.9, 1.2);
    SND.setUnder(t > T.SWALLOW ? 650 : 5200);
  }
  if (t > T.BREATHE - 1.2) once('quiet', () => SND.silence(1.0, 0.25));

  // ---- your body: fear drives breathing, heartbeat, oxygen; you hold your breath while the shark circles
  const fearT = t < T.D_TURN ? 0.1 : t < T.DIVER_YANK ? 0.5 : t < T.LURE ? 0.92 : t < T.BREATHE ? 0.4 : 1;
  S.fear += (fearT - S.fear) * Math.min(dt * 0.8, 1);
  const holding = t > T.P_CIRCLE && t < T.P_BITE;
  if (S.running && SND.A.ac && t < T.SWALLOW) {
    if (holding) nextBreath = Math.max(nextBreath, t + 0.1);
    else if (t >= nextBreath) {
      const period = 4.6 - 2.9 * S.fear;
      if (breathIn) { SND.breath(true, period * 0.36, 0.08 + 0.12 * S.fear); nextBreath = t + period * 0.42; }
      else { SND.breath(false, period * 0.5, 0.07 + 0.1 * S.fear); nextBreath = t + period * 0.58; tA.copy(S.head).addScaledVector(S.fwd, 0.35).addScaledVector(UP, -0.18); spawnBurst(tA, 0xd8f4ff, 26, 0.12, 0.022, 2.4, 1.2); }
      breathIn = !breathIn;
    }
    if (S.fear > 0.55 && !holding && !(t > T.EYE_OPEN && t < T.TRACK) && t >= nextHB) { SND.heartbeat(0.28 * S.fear); nextHB = t + 1.05 - 0.5 * S.fear; }
    S.o2 -= dt * (0.35 + 0.9 * S.fear);
    if (S.o2 < 30 && t >= nextBeep) { SND.beep(); nextBeep = t + 1.3; }
    if (t < T.D_TURN && t >= nextPing) { SND.ping(0.08); nextPing = t + 4.5; }
  }

  // ---- torch: steady and warm; it stutters when the diver is taken, and dies inside
  let tl = 1;
  const blk = S.black || 0;
  if (t >= T.TORCH_FAIL && t < T.TORCH_BACK) tl = flick(0.35) * (0.5 + 0.5 * smooth(T.TORCH_BACK - 0.6, T.TORCH_BACK, t));
  if (t >= T.SAND - 0.4 && t < T.SWALLOW) { tl = t < T.EYE_OPEN - 0.3 ? flick(0.6) * (1 - smooth(T.SAND, T.EYE_OPEN - 0.3, t)) : 0; if (t > T.EYE_OPEN - 0.3) once('torchOut', SND.click); }   // it dies as the eye opens
  if (t >= T.SWALLOW) { tl = 0; if (t > T.INSIDE) once('torchDead', SND.click); }
  if (!S.running) tl = 0;
  torch.intensity = 16 * tl; beamMat.uniforms.uO.value = 0.035 * tl * (1.2 - 0.6 * Math.min(dim, 1));
  torchRig.userData.lens.material.color.setScalar(0.15 + 0.85 * tl);

  // ---- ambient world
  rays.forEach(r => { r.rotation.x = r.userData.rx + Math.sin(now * 0.2 + r.userData.ph) * 0.03; r.rotation.z = r.userData.rz + Math.cos(now * 0.17 + r.userData.ph) * 0.03; });
  S.shake = Math.max(0, S.shake - dt * 0.4);

  // ---- the story (one world, overlapping beats)
  updateJellies(dt, t, now, dim, touch, (j, ji, k) => { spawnBurst(j.group.position, j.col, 24, 0.5, 0.025, 1.0); SND.chime(ji + 2); buzz(0.25, 40); }, chimeFor);
  if (t > T.FISH_FLEE) once('fishFlee', () => { school.flee.copy(dolphin.grp.position).sub(S.head).setY(0).normalize().negate(); SND.noiseHit({ dur: 1.4, f: 600, f2: 2400, q: 0.6, vol: 0.4 }); });
  updateFish(dt, t, now); updateMantas(dt, t, now);
  updateWhale(dt, t, now); updateDolphin(dt, t, now);
  updateDiver(dt, t, now);
  updateParasite(dt, t, now); updateCoil(dt, t, now);
  updatePred(dt, t, now);
  updateAngler(dt, t, now); if (!(t > T.LURE && t < T.ANG_FLEE + 3.5)) lureLight.intensity = 0;
  if (t > T.PARASITE + 3 && !(t > T.PARASITE && t < T.RELEASE + 2.5)) fillLight.intensity = 0;
  updateLeviathan(dt, t, now);
  updateBursts(dt);

  // ---- the radio: the surface talks to you (and later, something that sounds like it)
  if (t > T.DIVER_YANK + 2.4) once('radio1', () => { SND.radioVoice('Diver two, do you copy? Diver two?'); say('RADIO: "Diver two, do you copy?"', 3.2); });
  if (t > T.RADIO) once('radio2', () => { SND.radioVoice('We see your light. Swim up to it. Swim up!'); say('RADIO: "We see you. Swim up!"', 3.4); });
  if (t > T.ANG_REVEAL) once('voiceCut', () => { SND.stopVoice(); SND.radioStatic(0.6, 0.5); });

  // ---- the dive card
  const depth = 812 + t * 0.3 + Math.sin(now * 0.3) * 1.2 - (S.head.y - 1.5) + 30 * smooth(T.MOUTH, T.INSIDE, t);
  const line = t < cardLineUntil ? cardLine : '';
  if (S.running && now > gauge.next) { gauge.next = now + 0.15; drawGauge(depth, S.o2, 70 + S.fear * 95 + Math.sin(now * 3) * 3, S.o2 < 30, line); }
  gauge.m.visible = S.running && t < T.INSIDE && !CLEAN;

  // ---- fade in, red flash on impacts (single pulses, never a strobe), blackout at the end
  const vis = S.running ? smooth(0, 1.6, t) : 0;
  S.flash = Math.max(0, S.flash - dt * 2.2);
  S.blackout = S.running && t >= T.BLACK;
  fader.material.color.setRGB(S.flash * 0.6, 0, 0);
  fader.material.opacity = S.blackout ? 1 : Math.max(1 - vis, S.flash * 0.5, smooth(T.BLACK - 0.4, T.BLACK, t));
  fader.visible = fader.material.opacity > 0.001;
  if (SND.A.ac && S.running) SND.setMaster(0.9 * vis);

  // ---- gaze: light jellies by looking (the calm part only)
  if (S.running && t < T.D_TURN) {
    const j = hitFrom(S.head, S.fwd);
    if (j >= 0 && !jellies[j].lit) { if (j !== dwellTarget) { dwellTarget = j; dwell = 0; } dwell += dt; if (dwell > 0.6) { ignite(j, chimeFor); dwell = 0; } }
    else { dwellTarget = -1; dwell = Math.max(0, dwell - dt * 2); }
  } else dwell = 0;
  const arc = Math.round(Math.min(again.m.visible ? againDwell / 2 : dwell / 0.6, 1) * 24);
  if (arc !== ringB.userData.arc) { ringB.userData.arc = arc; ringB.geometry.dispose(); ringB.geometry = new THREE.RingGeometry(0.016, 0.022, 40, 1, Math.PI / 2, Math.max(0.001, (arc / 24) * Math.PI * 2)); }
  reticle.visible = S.running && !CLEAN && (t < T.D_TURN || again.m.visible);

  // ---- credits in the dark, then WATCH AGAIN (60 s)
  credits.m.visible = S.running && t > T.CREDITS;
  if (credits.m.visible) {
    once('credits', () => { credits.m.position.copy(S.head).addScaledVector(S.fwdFlat, 5.5); credits.m.position.y = S.head.y + 0.25; credits.m.lookAt(S.head); SND.creditsMusic(); });
    credits.m.material.opacity = smooth(T.CREDITS + 0.1, T.CREDITS + 0.9, t);
  }
  const showAgain = S.running && t > T.AGAIN;
  if (showAgain && !again.m.visible && !S.fired.againPlaced) { S.fired.againPlaced = 1; again.m.position.copy(S.head).addScaledVector(S.fwdFlat, 2.6); again.m.position.y = S.head.y - 1.0; again.m.lookAt(S.head); if (!xr) againHtml.hidden = false; }
  again.m.visible = showAgain && xr;
  if (again.m.visible) {
    raycaster.set(S.head, S.fwd); const onIt = !!raycaster.intersectObject(again.m)[0];
    againDwell = onIt ? againDwell + dt : Math.max(0, againDwell - dt * 2); again.m.scale.setScalar(onIt ? 1.08 : 1);
    if (againDwell > 2) watchAgain();
  }

  // ---- the opening cue (the only instruction text; nothing appears during the horror)
  cues.forEach(c => {
    const o = S.running && !CLEAN && !(c.xrOnly && !xr) ? win(t, c.a, c.b, c.f || 0.8) : 0;
    if (o > 0 && !c.placed) { c.placed = true; c.m.position.copy(S.head).addScaledVector(S.fwdFlat, c.d); c.m.position.y = S.head.y + c.dy; c.m.lookAt(S.head.x, c.m.position.y, S.head.z); }
    c.m.material.opacity = o; c.m.visible = o > 0.001;
  });

  SND.updateListener();
  if (!xr) {
    const sc = SCENES.filter(s => t >= s[1]).pop();
    hud.textContent = S.running ? `${t.toFixed(1)}s · ${sc ? sc[0] : ''} · lit ${LIFE.litCount}/${jellies.length} · 1–9 jump to scene · R restart · F fullscreen` : '';
  }
  if (VIEW && !xr) {
    const o = window.__DL[VIEW[0]], g = o && (o.grp || o.m || o); if (g && g.getWorldPosition) g.getWorldPosition(tA); else tA.set(0, 1, -5);
    const ang = THREE.MathUtils.degToRad(+VIEW[1] || 0) + (VIEW[4] ? now * 0.3 : 0), dist = +VIEW[2] || 3;
    viewCam.aspect = innerWidth / innerHeight; viewCam.updateProjectionMatrix();
    viewCam.position.set(tA.x + Math.sin(ang) * dist, tA.y + (+VIEW[3] || 0), tA.z + Math.cos(ang) * dist); viewCam.lookAt(tA);
    renderer.render(scene, viewCam); return;
  }
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
// QA: fast-forward the story with a fixed timestep (so stateful creatures arrive where they would in a real run)
let QA_DT = 0, QA_NOW = 0, QA_HOLD = null;
function simTo(a, b, step = 1 / 30) { for (let tt = a; tt <= b + 1e-6; tt += step) { QA_DT = step; QA_NOW = 1000 + tt; QA_HOLD = tt; frame(); } QA_DT = 0; QA_HOLD = b; } // then frozen at b
window.__DL = { stepTo: tt => { t0 = performance.now() / 1000 - tt; frame(); }, simTo, S, T, restart, camera, scene, rig, whale, dolphin, angler, diver, pred, parasite, coil, lids, eye, jaw2, renderer,
  setLook: (y, p) => { yaw = y; pitch = p; } };   // rehearsal/testing hook
