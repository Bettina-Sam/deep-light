// Deep Light · the director: timeline, input, devices, comfort, the frame loop.
import { THREE, T, SCENES, renderer, scene, camera, rig, hemi, sun, lureLight, levLight, fillLight, U, updatePx, S, once, UP, tA, tB, tC, tD, V,
  smooth, win, rand, clamp, steer, flick, buzz, spawnBurst, updateBursts, clearBursts, BG, BG_DARK, FOG } from './core.js';
import * as SND from './audio.js';
import { ground, groundYaw, W, kelp, rays, rayMat, snow, shadowShape, reef } from './world.js';
import { jellies, hitMeshes, resetJellies, ignite, updateJellies, school, updateFish, updateMantas, mantas, whale, dolphin } from './life.js';
import * as LIFE from './life.js';
import { angler, updateAngler, diver, updateDiver, resetDiver, shark, updateShark } from './predators.js';
import { HAND, kraken, kBody, updateKraken, updateInk, updateCoil, parasite, updateParasite } from './kraken.js';
import { lure, updateLure, maw, resetLeviathan, updateLeviathan } from './leviathan.js';
import { cues, reticle, ringB, fader, torch, torchRig, beamMat, arm, gauge, drawGauge, credits, again } from './hud.js';

const params = new URLSearchParams(location.search);
let skip = parseFloat(params.get('t')) || 0;                 // ?t=46 jumps ahead (rehearsal)
const HOLD = params.has('hold') ? skip : null;               // ?t=48&hold freezes time (testing)
const CLEAN = params.has('clean');                           // &clean hides gauge, arm and HUD (screenshots for slides)
if (CLEAN) document.body.classList.add('clean');

// =====================================================================
// THE WARNING AND THE DOLPHIN (the two that are not in a module of their own)
// =====================================================================
function updateWhale(dt, t, now) {
  const wt = t - T.WHALE, vis = S.running && wt > 0 && t < T.WHALE_OUT + 2.6;
  whale.grp.visible = vis; if (!vis) return;
  once('whaleIn', () => {
    whale.dir.copy(S.rightFlat); whale.pos.copy(S.head).addScaledVector(S.fwdFlat, 17).addScaledVector(S.rightFlat, -14); whale.pos.y = S.head.y + 4.2;
    SND.whaleCall(whale.grp, 0.45);
  });
  const look = smooth(T.WHALE_LOOK - 0.8, T.WHALE_LOOK + 0.6, t) * (1 - smooth(T.WHALE_OUT - 0.9, T.WHALE_OUT, t));
  const out = smooth(T.WHALE_OUT - 0.9, T.WHALE_OUT + 1.4, t);
  if (t > T.WHALE_OUT - 0.9) once('whaleTurn', () => { whale.away = whale.pos.clone().sub(S.head).setY(0).normalize(); });
  if (whale.away) whale.dir.lerp(tA.copy(whale.away).add(tB.set(0, 0.25, 0)).normalize(), Math.min(dt * 1.5, 1)).normalize();
  whale.pos.addScaledVector(whale.dir, (4.2 * (1 - look * 0.8) + out * 11) * dt);
  whale.grp.position.copy(whale.pos);
  tA.copy(S.head).sub(whale.pos).normalize(); tB.copy(whale.dir).lerp(tA, look * 0.55).normalize();   // its head turns to you
  whale.grp.lookAt(tC.copy(whale.pos).add(tB));
  whale.uSwim.value += dt * (1.3 + out * 3.5);
  whale.uAlpha.value = smooth(0, 1.6, wt) * (1 - smooth(T.WHALE_OUT + 0.9, T.WHALE_OUT + 2.5, t));
  if (t > T.WHALE_LOOK) once('whaleLook', () => SND.whaleCall(whale.grp, 0.8));
  if (t > T.WHALE_OUT - 0.7) once('whaleWarn', () => { SND.whaleWarn(whale.grp, 0.9); SND.whaleWarn(whale.grp, 0.4); });
}
function updateDolphin(dt, t, now) {
  const d0 = t - T.DOLPHIN, vis = S.running && d0 > 0 && t < T.D_FLEE + 2.2;
  dolphin.grp.visible = vis; if (!vis) return;
  once('dolIn', () => {
    dolphin.dir.copy(S.fwdFlat); dolphin.pos.copy(S.head).addScaledVector(S.fwdFlat, 13).addScaledVector(S.rightFlat, 5); dolphin.pos.y = S.head.y - 1;
    SND.dolphinClicks(dolphin.grp, 0);
  });
  if (t < T.D_FLEE) steer(dolphin.dir, 1.0, dt);
  const morph = smooth(T.D_TURN, T.D_TURN + 0.9, t), flee = smooth(T.D_FLEE, T.D_FLEE + 1.9, t);
  const ap = smooth(0, T.D_TURN - T.DOLPHIN - 0.3, d0);
  // a playful arc up to you...
  tA.copy(S.head).addScaledVector(dolphin.dir, 2.5 + (1 - ap) * 10).addScaledVector(S.rightFlat, (1 - ap) * 5 * Math.cos(ap * 2.2));
  tA.y = S.head.y - 0.25 + Math.sin(ap * Math.PI) * 0.9 - (1 - ap) * 0.8;
  // ...then it backs away without turning, far too fast, and drops into the dark
  if (flee > 0) tA.addScaledVector(dolphin.dir, flee * flee * 15).add(tB.set(0, -flee * flee * 7, 0));
  dolphin.pos.lerp(tA, Math.min(dt * (morph > 0 ? 7 : 2.6), 1));
  dolphin.grp.position.copy(dolphin.pos);
  // three-quarter profile while friendly; once it turns, its head swings round to point straight at you
  dolphin.grp.lookAt(tC.copy(S.head).addScaledVector(S.rightFlat, 2.2 * (1 - morph)).addScaledVector(S.fwdFlat, 0.8 * (1 - morph)));
  const twitch = morph > 0.15 && Math.sin(now * 23) > 0.6 ? 1 : 0;
  dolphin.body.rotation.set(twitch * rand(-0.08, 0.08) * morph, twitch * rand(-0.15, 0.15) * morph, (1 - morph) * Math.sin(now * 1.4) * 0.55 + morph * 0.3 * Math.sin(now * 9));
  dolphin.u.uSwim.value += dt * (6 + 4 * morph * (1 - flee)); dolphin.u.uMorph.value = morph;
  dolphin.jaw.scale.set(1 + morph * 0.25, 1 + morph * 0.4, 1 + morph * 0.7); dolphin.jaw.rotation.x = morph * 0.55 * (0.75 + 0.25 * Math.sin(now * 13));
  const tooth = Math.max(morph, 0.0001); dolphin.teeth.scale.setScalar(tooth); dolphin.jawTeeth.scale.setScalar(tooth);
  dolphin.eyes.forEach(e => e.scale.setScalar(1 + morph * 0.8)); dolphin.eyeM.color.setHex(0x1a1008).lerp(tD.set(0, 0, 0), morph);
  dolphin.eyeM.emissive.setRGB(0.15 * morph, 0, 0);
  if (d0 > 1.2) once('dolClick2', () => SND.dolphinClicks(dolphin.grp, 0));
  if (t > T.D_TURN) once('dolTurn', () => { SND.dolphinClicks(dolphin.grp, 1); SND.noiseHit({ dur: 0.25, f: 900, q: 3, vol: 0.6, at: dolphin.grp }); SND.thump(60, 0.7, 0.4); SND.creak(dolphin.grp); buzz(0.5, 200); });
  if (t > T.D_TURN + 0.6) once('dolHiss', () => SND.noiseHit({ dur: 1.0, f: 2800, f2: 900, q: 1.5, vol: 0.4, at: dolphin.grp }));
  if (t > T.D_FLEE) once('dolFlee', () => SND.whoosh(dolphin.grp, 0.6, 1));
}
function updateReef(t) {
  reef.grp.visible = S.running && t > T.REEF - 0.3 && t < T.LIGHTOUT + 0.45;   // dies with the light
  if (!reef.grp.visible || (t > T.REEF + 5 && reef.set)) return;
  const ims = new Set();
  reef.items.forEach(it => {
    const k = smooth(T.REEF + it.d * 0.35, T.REEF + it.d * 0.35 + 1.4, t);
    reef.dummy.position.set(it.x, 0, it.z); reef.dummy.rotation.set(it.tx * 0.15, it.ry, it.tz * 0.15); reef.dummy.scale.setScalar(it.s * Math.max(k, 1e-4));
    reef.dummy.updateMatrix(); it.im.setMatrixAt(it.i, reef.dummy.matrix); ims.add(it.im);
  });
  ims.forEach(im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  if (t > T.REEF + 5) reef.set = true;
}
function updateShadow(t) { // at the edge of sight: what the fish are fleeing from
  const st = t - T.FISH_FLEE, vis = S.running && st > 0 && st < 6;
  shadowShape.visible = vis; if (!vis) return;
  once('shadowIn', () => { shadowShape.userData.p = V().copy(S.head).addScaledVector(S.fwdFlat, 46).addScaledVector(S.rightFlat, -40); shadowShape.userData.p.y = -1; shadowShape.userData.d = S.rightFlat.clone(); });
  shadowShape.position.copy(shadowShape.userData.p).addScaledVector(shadowShape.userData.d, st * 13);
  shadowShape.lookAt(tA.copy(shadowShape.position).add(shadowShape.userData.d));
  shadowShape.material.opacity = 0.75 * smooth(0, 1.5, st) * (1 - smooth(4.5, 6, st));
}

// =====================================================================
// RESTART (replay resets everything)
// =====================================================================
let t0 = 0, againDwell = 0, dwell = 0, dwellTarget = -1;
let nextBreath = 1, breathIn = true, nextHB = 0, nextBeep = 0, nextPing = 2.5, warnT = 0, lastWarn = '';
const againHtml = document.getElementById('again');
function restart(at = 0) {
  t0 = performance.now() / 1000 - (skip || at); const t = skip || at; skip = 0;
  Object.assign(S, { fired: {}, fear: 0.1, o2: 100, battery: 100, torch: 1, flash: 0, blackout: false, shake: 0, sonar: 0, signal: 1, warn: '' });
  resetJellies(); resetDiver(); resetLeviathan(); clearBursts(); SND.resetAudio(); SND.stopVoice();
  cues.forEach(c => { c.placed = false; });
  reef.set = false; school.fleeK = 0; whale.away = null; whale.uAlpha.value = 0;
  [whale.grp, dolphin.grp, angler.grp, shark.grp, kraken.grp, kBody.grp, parasite.grp, reef.grp, lure.grp, maw.grp, shadowShape].forEach(o => { o.visible = false; });
  lureLight.intensity = levLight.intensity = fillLight.intensity = 0;
  credits.m.visible = again.m.visible = false; credits.m.material.opacity = 0; againHtml.hidden = true; againDwell = 0;
  nextBreath = t + 1; breathIn = true; nextHB = 0; nextBeep = 0; nextPing = t + 2.5; warnT = 0; lastWarn = '';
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
  const h = raycaster.intersectObjects(hitMeshes, false)[0]; if (h && S.t < T.LIGHTOUT) ignite(h.object.userData.jelly, chimeFor);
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

// pre-compile every shader so nothing stutters on the Quest when a creature first appears
const LATE = [whale.grp, dolphin.grp, angler.grp, diver.grp, shark.grp, kraken.grp, kBody.grp, parasite.grp, reef.grp, lure.grp, maw.grp, shadowShape, credits.m, again.m];
LATE.forEach(o => { o.visible = true; }); renderer.compile(scene, camera); LATE.forEach(o => { o.visible = false; });

// =====================================================================
// YOUR HANDS: where the gauge sits, where the coil and the parasite go
// =====================================================================
const wristMount = new THREE.Group(); scene.add(wristMount); wristMount.add(gauge.m);
const mq = new THREE.Quaternion(), mp = V(), ms = V();
camera.add(arm.grp); arm.grp.position.set(-0.11, -0.16, -0.34); arm.grp.rotation.set(0.85, 0.35, 0.1);
let handMode = 'screen';
function updateHands(xr) {
  let mode = 'screen', hand = null, grip = null;
  if (xr) {
    hand = hands.find(h => h.userData.side === 'left' && h.joints && h.joints.wrist && h.joints.wrist.visible);
    grip = grips.find(g => g.userData.side === 'left' && !g.userData.hand && g.visible);
    mode = hand ? 'hand' : grip ? 'ctrl' : 'screen';
  }
  handMode = mode;
  arm.grp.visible = mode === 'screen' && S.running;
  if (mode === 'hand') {
    hand.joints.wrist.matrixWorld.decompose(mp, mq, ms);
    hand.joints['middle-finger-metacarpal'].getWorldPosition(HAND.mid.position); hand.joints['index-finger-tip'].getWorldPosition(HAND.tip.position);
    gauge.m.position.set(0, 0.035, 0.03); gauge.m.rotation.set(-Math.PI / 2, 0, Math.PI);
  } else if (mode === 'ctrl') {
    grip.matrixWorld.decompose(mp, mq, ms);
    HAND.mid.position.copy(V().set(0, 0.0, -0.06).applyQuaternion(mq).add(mp)); HAND.tip.position.copy(V().set(0, 0, -0.13).applyQuaternion(mq).add(mp));
    gauge.m.position.set(0, 0.035, 0.07); gauge.m.rotation.set(-1.15, 0, 0);
  } else {
    arm.grp.updateWorldMatrix(true, true); arm.wrist.matrixWorld.decompose(mp, mq, ms);
    arm.mid.getWorldPosition(HAND.mid.position); arm.tip.getWorldPosition(HAND.tip.position);
    gauge.m.position.set(0, 0.048, 0.035); gauge.m.rotation.set(-Math.PI / 2, 0, 0);
  }
  wristMount.position.copy(mp); wristMount.quaternion.copy(mq);
  HAND.wrist.position.copy(mp); HAND.up.set(0, 1, 0).applyQuaternion(mq); HAND.along.set(0, 0, -1).applyQuaternion(mq);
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
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1), now = performance.now() / 1000;
  U.uTime.value = now;
  let t = S.running ? now - t0 : 0;
  if (S.running && HOLD !== null) t = HOLD;
  if (S.running && t > T.LOOP) { restart(); t = 0; }
  const xr = renderer.xr.isPresenting;
  S.t = t; S.dt = dt; S.now = now; S.xr = xr;

  // ---- look (your head is always yours: nothing here ever turns or shakes the camera)
  if (!xr) { if (gyro) applyGyro(); else camera.rotation.set(pitch, -yaw, 0); }
  else { const c0 = renderer.xr.getCamera().cameras[0]; if (c0 && c0.viewport && c0.viewport.w) U.uPx.value = c0.viewport.w * 0.5 * c0.projectionMatrix.elements[5]; }
  camera.getWorldPosition(S.head); camera.getWorldDirection(S.fwd); camera.getWorldQuaternion(S.camQ);
  S.fwdFlat.set(S.fwd.x, 0, S.fwd.z); if (S.fwdFlat.lengthSq() < 1e-4) S.fwdFlat.set(0, 0, -1); S.fwdFlat.normalize();
  S.rightFlat.set(-S.fwdFlat.z, 0, S.fwdFlat.x);

  // ---- locomotion: only ever by your own hand (thumbstick, WASD, swim button) or by walking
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
  if (S.running && (mx || mz) && t < T.LIGHTOUT) rig.position.addScaledVector(S.fwdFlat, mz * 1.6 * dt).addScaledVector(S.rightFlat, mx * 1.6 * dt);
  const hd = Math.hypot(S.head.x, S.head.z); if (hd > 12) { rig.position.x -= S.head.x * (1 - 12 / hd); rig.position.z -= S.head.z * (1 - 12 / hd); }
  snow.position.set(S.head.x, 0, S.head.z);
  updateHands(xr); updateTouch(xr);

  // ---- mood: light and music follow the story
  let dimT = 1, dread = 0, reefMusic = 0;
  if (t < T.TORCH_FAIL) { dimT = 1; dread = t > T.D_TURN ? 0.6 : 0; }
  else if (t < T.SHARK) { dimT = t < T.DARK ? 0.45 : 0.05; dread = 0.8; }
  else if (t < T.KRAKEN) { dimT = 0.4; dread = 0.9; }
  else if (t < T.KRAKEN_END - 1.2) { dimT = 0.3; dread = 1; }
  else if (t < T.REEF) { dimT = 0.35; dread = 0; }                       // the silence after
  else if (t < T.LIGHTOUT) { dimT = 0.8 + 0.2 * smooth(T.LURE, T.LURE + 1.5, t); reefMusic = 1 - smooth(T.LURE_MOVE, T.LIGHTOUT, t) * 0.7; }
  else if (t < T.SWALLOW) { dimT = 0.15; dread = 1; }
  else { dimT = 0; dread = t < T.BLACK ? 1 : 0; }
  if (!S.running) dimT = 1;
  dim += (dimT - dim) * Math.min(dt * (dimT < dim ? 1.4 : 0.7), 1);
  if (S.running && t >= T.LIGHTOUT && t < T.LIGHTOUT + 0.5) dim = Math.min(dim, 0.02);   // the light just... goes
  S.dim = dim; U.uDim.value = dim; hemi.intensity = 1.1 * dim; sun.intensity = 1.4 * dim; rayMat.uniforms.uO.value = 0.11 * dim;
  scene.background.copy(BG_DARK).lerp(BG, Math.min(dim, 1)); scene.fog.color.copy(BG_DARK).lerp(FOG, Math.min(dim, 1));
  if (SND.A.ac && S.running) {
    SND.setBus(SND.A.calmBus, (1 - Math.min(dread * 1.2, 1)) * (t > T.KRAKEN_END - 1.2 && t < T.REEF ? 0.15 : 1) * (t < T.LIGHTOUT ? 1 : 0));
    SND.setBus(SND.A.dreadBus, dread * (t > T.KRAKEN_END - 1.2 && t < T.REEF ? 0 : 1)); SND.setBus(SND.A.reefBus, reefMusic * 0.9, 1.2);
    SND.setUnder(t > T.SWALLOW ? 700 : 5200);
  }
  if (t > T.KRAKEN_END - 1.2) once('quiet', () => SND.silence(1.4, 0.3));

  // ---- your body: fear drives breathing, heartbeat, oxygen; you hold your breath while the shark circles
  const fearT = t < T.D_TURN ? 0.1 : t < T.TORCH_FAIL ? 0.45 : t < T.KRAKEN_END ? 0.9 + 0.1 * smooth(T.SHARK, T.KRAKEN, t) : t < T.LIGHTOUT ? 0.3 : 1;
  S.fear += (fearT - S.fear) * Math.min(dt * 0.8, 1);
  const holding = t > T.SHARK + 1.2 && t < T.S_BITE;
  if (S.running && SND.A.ac && t < T.SWALLOW) {
    if (holding) nextBreath = Math.max(nextBreath, t + 0.1);
    else if (t >= nextBreath) {
      const period = 4.6 - 2.9 * S.fear;
      if (breathIn) { SND.breath(true, period * 0.36, 0.08 + 0.12 * S.fear); nextBreath = t + period * 0.42; }
      else { SND.breath(false, period * 0.5, 0.07 + 0.1 * S.fear); nextBreath = t + period * 0.58; tA.copy(S.head).addScaledVector(S.fwd, 0.35).addScaledVector(UP, -0.18); spawnBurst(tA, 0xd8f4ff, 26, 0.12, 0.022, 2.4, 1.2); }
      breathIn = !breathIn;
    }
    if (S.fear > 0.55 && !(t > T.SHARK && t < T.S_BITE) && !(t > T.HEAVE && t < T.TURN) && t >= nextHB) { SND.heartbeat(0.28 * S.fear); nextHB = t + 1.05 - 0.5 * S.fear; }
    S.o2 -= dt * (0.45 + 1.1 * S.fear);
    if (S.o2 < 30 && t >= nextBeep) { SND.beep(); nextBeep = t + 1.3; }
    if (t < T.TORCH_FAIL && t >= nextPing) { SND.ping(0.08); nextPing = t + 4.5; }
  }

  // ---- torch: fails gradually in the dark, stutters back for the shark, dies for good before the end
  let tl = 1;
  if (t >= T.TORCH_FAIL && t < T.DARK) tl = flick(0.25 + 0.5 * smooth(T.TORCH_FAIL, T.DARK, t)) * (1 - 0.6 * smooth(T.TORCH_FAIL, T.DARK, t));
  else if (t >= T.DARK && t < T.SHARK) { tl = 0; once('torchDead', SND.click); }
  else if (t >= T.SHARK && t < T.REEF) { tl = 0.55 * flick(0.12); once('torchBack', SND.click); }
  else if (t >= T.REEF && t < T.LIGHTOUT) tl = 0.4 * flick(0.05);
  else if (t >= T.LIGHTOUT) { tl = 0; once('torchDead2', SND.click); }
  if (!S.running) tl = 0;
  S.battery = S.running ? Math.max(1, 100 - t * 1.4 - 55 * smooth(T.TORCH_FAIL, T.DARK, t) - 30 * smooth(T.REEF, T.LIGHTOUT, t)) : 100;
  torch.intensity = 26 * tl; beamMat.uniforms.uO.value = 0.05 * tl * (1.2 - 0.6 * Math.min(dim, 1));
  torchRig.userData.lens.material.color.setScalar(0.15 + 0.85 * tl);

  // ---- ambient world
  rays.forEach(r => { r.rotation.x = r.userData.rx + Math.sin(now * 0.2 + r.userData.ph) * 0.04; r.rotation.z = r.userData.rz + Math.cos(now * 0.17 + r.userData.ph) * 0.04; });
  kelp.forEach(k => { k.material.opacity = 0.2 + 0.65 * Math.min(dim, 1); });
  S.shake = Math.max(0, S.shake - dt * 0.4);
  if (t < T.LIGHTOUT) W.uHeave.value = S.shake * 0.4;

  // ---- the story
  updateJellies(dt, t, now, dim, touch, (j, ji, k) => { spawnBurst(j.group.position, j.col, 24, 0.5, 0.025, 1.0); SND.chime(ji + 2); buzz(0.25, 40); }, chimeFor);
  if (t > T.FISH_FLEE) once('fishFlee', () => { school.flee.copy(S.fwdFlat).negate(); SND.noiseHit({ dur: 1.4, f: 600, f2: 2400, q: 0.6, vol: 0.4 }); });
  updateFish(dt, t, now); updateMantas(dt, t, now); updateShadow(t);
  updateWhale(dt, t, now); updateDolphin(dt, t, now);
  updateAngler(dt, t, now);
  updateDiver(dt, t, now);
  updateShark(dt, t, now);
  updateKraken(dt, t, now); updateInk(dt); updateCoil(dt, t, now); updateParasite(dt, t, now);
  if (!(t > T.ANG && t < T.ANG + 6.4) && !(t > T.LURE && t < T.LIGHTOUT + 0.6)) lureLight.intensity = 0;
  updateReef(t); updateLure(dt, t, now);
  updateLeviathan(dt, t, now);
  groundYaw.updateMatrixWorld(true); W.uG.value.copy(ground.matrixWorld); W.uGInv.value.copy(ground.matrixWorld).invert();
  updateBursts(dt);

  // ---- radio (it is the surface; and later, it is not)
  if (t > T.TORCH_FAIL - 0.2) once('sig1', () => { S.signal = 0.5; S.sonar = 1; S.warn = 'UNKNOWN LIFEFORM'; });
  if (t > T.RADIO1) once('radio1', () => SND.radioVoice('Stay quiet. It can hear you.'));
  if (t > T.KRAKEN) once('sig2', () => { S.sonar = 2; S.warn = 'MULTIPLE SIGNALS DETECTED'; S.signal = 0.25; });
  if (t > T.REEF) once('sig3', () => { S.sonar = 0; S.signal = 0.5; });
  if (t > T.LURE) once('sig4', () => { S.signal = 1; });
  if (t > T.RADIO2) once('radio2', () => SND.radioVoice('Swim up! We\'ve found you!'));
  if (t > T.MOUTH) once('sig5', () => { S.warn = 'EXTREME DEPTH'; });
  if (t > T.LIGHTOUT) once('voiceCut', () => SND.stopVoice());

  // ---- wrist gauge (warnings hold for a few seconds; SIGNAL LOST stays)
  if (S.warn !== lastWarn) { lastWarn = S.warn; warnT = t; if (S.warn) SND.beep(1760); }
  if (S.warn && S.warn !== 'SIGNAL LOST' && t - warnT > 3.6) S.warn = '';
  const depth = 812 + t * 0.35 + Math.sin(now * 0.3) * 1.2 + 40 * smooth(T.TURN, T.SWALLOW, t);
  if (S.running && now > gauge.next) { gauge.next = now + 0.1; drawGauge({ depth, o2: S.o2, bpm: 70 + S.fear * 95 + Math.sin(now * 3) * 3, battery: S.battery, sonar: S.sonar, signal: S.signal, warn: S.warn || (S.o2 < 30 ? 'LOW OXYGEN' : ''), now }); }
  gauge.m.visible = S.running && t < T.BLACK && !CLEAN; if (CLEAN) arm.grp.visible = false;

  // ---- fade in, red flash on impacts (single pulses, never a strobe), blackout at the end
  const vis = S.running ? smooth(0, 2.0, t) : 0;
  S.flash = Math.max(0, S.flash - dt * 2.2);
  S.blackout = S.running && t >= T.BLACK - 0.15;
  fader.material.color.setRGB(S.flash * 0.6, 0, 0);
  fader.material.opacity = S.blackout ? 1 : Math.max(1 - vis, S.flash * 0.55, smooth(T.SWALLOW + 0.2, T.INSIDE, t) * 0.55 * (1 - smooth(T.INSIDE, T.INSIDE + 0.2, t)));
  fader.visible = fader.material.opacity > 0.001;
  if (SND.A.ac && S.running) SND.setMaster(0.9 * vis);

  // ---- gaze: light jellies by looking (the calm part)
  if (S.running && t < T.TORCH_FAIL) {
    const j = hitFrom(S.head, S.fwd);
    if (j >= 0 && !jellies[j].lit) { if (j !== dwellTarget) { dwellTarget = j; dwell = 0; } dwell += dt; if (dwell > 0.6) { ignite(j, chimeFor); dwell = 0; } }
    else { dwellTarget = -1; dwell = Math.max(0, dwell - dt * 2); }
  } else dwell = 0;
  const arc = Math.round(Math.min(again.m.visible ? againDwell / 2 : dwell / 0.6, 1) * 24);
  if (arc !== ringB.userData.arc) { ringB.userData.arc = arc; ringB.geometry.dispose(); ringB.geometry = new THREE.RingGeometry(0.016, 0.022, 40, 1, Math.PI / 2, Math.max(0.001, (arc / 24) * Math.PI * 2)); }
  reticle.visible = S.running && (t < T.TORCH_FAIL || again.m.visible);

  // ---- credits in the dark, then WATCH AGAIN
  credits.m.visible = S.running && t > T.CREDITS;
  if (credits.m.visible) {
    once('credits', () => { credits.m.position.copy(S.head).addScaledVector(S.fwdFlat, 5.5); credits.m.position.y = S.head.y + 0.25; credits.m.lookAt(S.head); SND.creditsMusic(); });
    credits.m.material.opacity = smooth(T.CREDITS + 0.2, T.CREDITS + 1.2, t);
  }
  const showAgain = S.running && t > T.AGAIN;
  if (showAgain && !again.m.visible && !S.fired.againPlaced) { S.fired.againPlaced = 1; again.m.position.copy(S.head).addScaledVector(S.fwdFlat, 2.6); again.m.position.y = S.head.y - 1.0; again.m.lookAt(S.head); if (!xr) againHtml.hidden = false; }
  again.m.visible = showAgain && xr;
  if (again.m.visible) {
    raycaster.set(S.head, S.fwd); const onIt = !!raycaster.intersectObject(again.m)[0];
    againDwell = onIt ? againDwell + dt : Math.max(0, againDwell - dt * 2); again.m.scale.setScalar(onIt ? 1.08 : 1);
    if (againDwell > 2) watchAgain();
  }

  // ---- text cues
  cues.forEach(c => {
    const o = S.running && !(c.xrOnly && !xr) ? win(t, c.a, c.b, c.f || 0.8) : 0;
    if (o > 0 && c.placed && c.follow) { c.m.position.copy(S.head).addScaledVector(S.fwdFlat, c.d); c.m.position.y = S.head.y + c.dy; c.m.lookAt(S.head.x, c.m.position.y, S.head.z); }
    if (o > 0 && !c.placed) { c.placed = true; c.m.position.copy(S.head).addScaledVector(S.fwdFlat, c.d); c.m.position.y = S.head.y + c.dy; c.m.lookAt(S.head.x, c.m.position.y, S.head.z); }
    c.m.material.opacity = o; c.m.visible = o > 0.001;
  });

  SND.updateListener();
  if (!xr) {
    const sc = SCENES.filter(s => t >= s[1]).pop();
    hud.textContent = S.running ? `${t.toFixed(1)}s · ${sc ? sc[0] : ''} · lit ${LIFE.litCount}/${jellies.length} · 1–9 jump to scene · R restart · F fullscreen` : '';
  }
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
window.__DL = { stepTo: tt => { t0 = performance.now() / 1000 - tt; frame(); }, S, T, restart, camera, scene, whale, dolphin, angler, diver, shark, kraken, kBody, parasite, lure, maw, setLook: (y, p) => { yaw = y; pitch = p; } };   // rehearsal/testing hook
