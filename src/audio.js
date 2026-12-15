// Deep Light · audio. Everything is synthesized live with Web Audio and placed in 3D (HRTF).
import { THREE, S, rand, tA } from './core.js';

export const A = { ac: null, master: null, revIn: null, NB: null, calmBus: null, dreadBus: null, reefBus: null, under: null, duck: null };
const tracked = [];

export function initAudio() {
  if (A.ac) { A.ac.resume(); return; }
  const ac = A.ac = new (window.AudioContext || window.webkitAudioContext)();
  // master → duck (for the silences before attacks) → soft limiter → speakers
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 4; comp.connect(ac.destination);
  A.duck = ac.createGain(); A.duck.gain.value = 1; A.duck.connect(comp);
  // everything is heard through water: a gentle low-pass on the master
  A.under = ac.createBiquadFilter(); A.under.type = 'lowpass'; A.under.frequency.value = 5200; A.under.Q.value = 0.5; A.under.connect(A.duck);
  A.master = ac.createGain(); A.master.gain.value = 0; A.master.connect(A.under);
  const conv = ac.createConvolver(), len = ac.sampleRate * 4, b = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  conv.buffer = b; A.revIn = ac.createGain(); const wet = ac.createGain(); wet.gain.value = 0.55; A.revIn.connect(conv); conv.connect(wet); wet.connect(A.master);
  A.NB = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const nd = A.NB.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // calm pad
  A.calmBus = ac.createGain(); A.calmBus.gain.value = 1; A.calmBus.connect(A.master); A.calmBus.connect(A.revIn);
  [55, 82.41, 110.6, 164.8, 246.9].forEach((f, i) => {
    const o = ac.createOscillator(); o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0.05 / (1 + i * 0.5);
    const l = ac.createOscillator(); l.frequency.value = 0.05 + i * 0.03; const lg = ac.createGain(); lg.gain.value = 0.035 / (1 + i * 0.5);
    l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(A.calmBus); o.start(); l.start();
  });
  // reef music: soft glassy arpeggio bed (gated by the timeline)
  A.reefBus = ac.createGain(); A.reefBus.gain.value = 0; A.reefBus.connect(A.master); A.reefBus.connect(A.revIn);
  [261.6, 329.6, 392, 493.9, 587.3].forEach((f, i) => {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0;
    const l = ac.createOscillator(); l.frequency.value = 0.22 + i * 0.07; const lg = ac.createGain(); lg.gain.value = 0.018;
    l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(A.reefBus); o.start(); l.start();
  });
  // dread: detuned tritone cluster + sub rumble
  A.dreadBus = ac.createGain(); A.dreadBus.gain.value = 0; const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 600;
  A.dreadBus.connect(dl); dl.connect(A.master); dl.connect(A.revIn);
  [[41.2, 'sawtooth', .05], [58.3, 'sawtooth', .04], [61.7, 'sawtooth', .03], [87.3, 'triangle', .03], [123.5, 'sine', .02]].forEach(([f, type, v]) => {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = rand(-12, 12); const g = ac.createGain(); g.gain.value = v;
    o.connect(g); g.connect(A.dreadBus); o.start();
  });
  // the ocean itself: filtered noise bed
  const ns = ac.createBufferSource(); ns.buffer = A.NB; ns.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
  const ng = ac.createGain(); ng.gain.value = 0.06; ns.connect(lp); lp.connect(ng); ng.connect(A.master); ns.start();
}
export function resetAudio() { if (!A.ac) return; tracked.length = 0; setBus(A.reefBus, 0); setBus(A.dreadBus, 0); setBus(A.calmBus, 1); A.duck.gain.cancelScheduledValues(A.ac.currentTime); A.duck.gain.setValueAtTime(1, A.ac.currentTime); }

function setPannerPos(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
export function spatial(obj, ttl = 6) {
  const { ac } = A, p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.maxDistance = 140; p.rolloffFactor = 0.7;
  p.connect(A.master); p.connect(A.revIn); obj.getWorldPosition(tA); setPannerPos(p, tA); tracked.push({ p, obj, until: ac.currentTime + ttl }); return p;
}
export function updateListener() {
  const { ac } = A; if (!ac) return;
  const L = ac.listener, h = S.head, f = S.fwd, up = tA.set(0, 1, 0).applyQuaternion(S.camQ);
  if (L.positionX) { L.positionX.value = h.x; L.positionY.value = h.y; L.positionZ.value = h.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = up.x; L.upY.value = up.y; L.upZ.value = up.z; }
  else { L.setPosition(h.x, h.y, h.z); L.setOrientation(f.x, f.y, f.z, up.x, up.y, up.z); }
  for (let i = tracked.length - 1; i >= 0; i--) { const s = tracked[i]; if (ac.currentTime > s.until) { tracked.splice(i, 1); continue; } s.obj.getWorldPosition(tA); setPannerPos(s.p, tA); }
}
export function setBus(bus, v, tc = 0.6) { if (bus && A.ac) bus.gain.setTargetAtTime(v, A.ac.currentTime, tc); }
// a held breath of silence before an attack
export function silence(dur, depth = 0.08) {
  const { ac } = A; if (!ac) return; const t = ac.currentTime, g = A.duck.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(depth, t + 0.25); g.setValueAtTime(depth, t + dur); g.linearRampToValueAtTime(1, t + dur + 0.05);
}
export function setMaster(v) { if (A.ac) A.master.gain.setTargetAtTime(v, A.ac.currentTime, 0.3); }
export function setUnder(freq) { if (A.ac) A.under.frequency.setTargetAtTime(freq, A.ac.currentTime, 0.4); }

const env = (g, t, peak, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
const osc = (type, f, t, stop) => { const o = A.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(stop); return o; };

export function chime(i, vol = 0.16) {
  const { ac } = A; if (!ac) return; const f = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5][((i % 8) + 8) % 8], t = ac.currentTime;
  [[f, 'sine', vol], [f * 2.01, 'triangle', vol / 4]].forEach(([fr, type, v]) => { const o = osc(type, fr, t, t + 3); const g = ac.createGain(); env(g, t, v, 0.01, 2.8); o.connect(g); g.connect(A.master); g.connect(A.revIn); });
}
export function noiseHit({ dur = 0.4, f = 800, f2 = 0, q = 1, type = 'bandpass', vol = 0.5, at = null, delay = 0, attack = 0.02 }) {
  const { ac } = A; if (!ac) return; const t = ac.currentTime + delay, s = ac.createBufferSource(); s.buffer = A.NB;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain(); env(g, t, vol, Math.min(attack, dur / 4), dur);
  s.connect(fl); fl.connect(g); g.connect(at ? spatial(at, dur + delay + 3) : A.master); if (!at) g.connect(A.revIn);
  s.start(t, rand(0, 2)); s.stop(t + dur + 0.1);
}
export function thump(freq = 55, vol = 0.6, dur = 0.25, delay = 0) {
  const { ac } = A; if (!ac) return; const t = ac.currentTime + delay, o = osc('sine', freq, t, t + dur + 0.1); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + dur);
  const g = ac.createGain(); env(g, t, vol, 0.008, dur); o.connect(g); g.connect(A.master);
}
export function heartbeat(vol, deep = 0) { thump(52 - deep * 20, vol, 0.2 + deep * 0.15); thump(46 - deep * 18, vol * 0.75, 0.22 + deep * 0.15, 0.2 + deep * 0.12); }
export function whaleCall(obj, vol) {
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, 6);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.7); g.gain.linearRampToValueAtTime(vol * 0.8, t + 2.6); g.gain.linearRampToValueAtTime(0, t + 4.2);
  lp.connect(g); g.connect(out);
  [1, 1.5, 2.02].forEach((h, k) => {
    const o = osc(k ? 'sine' : 'triangle', 130 * h, t, t + 4.4); o.frequency.linearRampToValueAtTime(250 * h, t + 1.3); o.frequency.linearRampToValueAtTime(95 * h, t + 4);
    const v = osc('sine', 5.5, t, t + 4.4); const vg = ac.createGain(); vg.gain.value = 5 * h; v.connect(vg); vg.connect(o.frequency);
    const og = ac.createGain(); og.gain.value = [0.5, 0.25, 0.12][k]; o.connect(og); og.connect(lp);
  });
}
export function whaleWarn(obj, vol) { // short, urgent, falling cry
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, 4);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.15); g.gain.linearRampToValueAtTime(0, t + 1.6); g.connect(out);
  [1, 2.01].forEach((h, k) => { const o = osc('triangle', 420 * h, t, t + 1.7); o.frequency.exponentialRampToValueAtTime(140 * h, t + 1.5); const og = ac.createGain(); og.gain.value = k ? 0.2 : 0.5; o.connect(og); og.connect(g); });
}
export function eerie(dur) {
  const { ac } = A; if (!ac) return; const t = ac.currentTime;
  [1046.5, 1053.2, 1480].forEach((f, i) => {
    const o = osc('sine', f, t, t + dur + .1); const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.02 - i * 0.004, t + 2.5); g.gain.linearRampToValueAtTime(0, t + dur);
    const l = osc('sine', 0.3 + i * 0.21, t, t + dur + .1); const lg = ac.createGain(); lg.gain.value = 18; l.connect(lg); lg.connect(o.frequency);
    o.connect(g); g.connect(A.master); g.connect(A.revIn);
  });
}
export function groan(obj, vol, pitch = 1) {
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, 8);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(140, t); lp.frequency.linearRampToValueAtTime(520 * pitch, t + 2); lp.frequency.linearRampToValueAtTime(110, t + 5);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.8); g.gain.linearRampToValueAtTime(0, t + 5.2);
  lp.connect(g); g.connect(out);
  [38, 57.5, 39.2].forEach(f => { const o = osc('sawtooth', f * pitch, t, t + 5.4); o.frequency.linearRampToValueAtTime(f * pitch * 0.8, t + 5); o.connect(lp); });
  noiseHit({ dur: 3, f: 120, type: 'lowpass', vol: vol * 0.8, at: obj });
}
export function breath(inhale, dur, vol) { // scuba regulator: hiss in, rumble + bubbles out
  const { ac } = A; if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = A.NB;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = inhale ? 2100 : 600; bp.Q.value = inhale ? 1.1 : 0.7;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(vol * 0.75, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  s.connect(bp); bp.connect(g); g.connect(A.master); s.start(t, rand(0, 2)); s.stop(t + dur + 0.05);
  if (!inhale) for (let i = 0; i < Math.round(dur * 10); i++) {
    const bt = t + rand(0.05, dur), o = osc('sine', rand(250, 650), bt, bt + 0.1); o.frequency.exponentialRampToValueAtTime(rand(900, 1500), bt + 0.05);
    const bg = ac.createGain(); env(bg, bt, 0.03, 0.004, 0.06); o.connect(bg); bg.connect(A.master);
  }
}
export function creak(obj) {
  const { ac } = A; if (!ac) return;
  const out = spatial(obj, 3), t = ac.currentTime, o = osc('sawtooth', rand(55, 105), t, t + 1.7); const f = o.frequency.value;
  for (let k = 1; k < 11; k++) o.frequency.linearRampToValueAtTime(f * rand(0.8, 1.3), t + 0.14 * k);
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rand(220, 480); bp.Q.value = 7;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.3); g.gain.linearRampToValueAtTime(0, t + 1.6);
  o.connect(bp); bp.connect(g); g.connect(out);
}
export function slither(obj, vol = 0.9) { noiseHit({ dur: 1.3, f: 500, f2: 140, q: 1.4, vol, at: obj }); noiseHit({ dur: 0.6, f: 1800, f2: 600, q: 2, vol: vol * 0.45, at: obj, delay: 0.3 }); }
export function squeeze(obj) { // wet coil tightening
  noiseHit({ dur: 0.9, f: 260, f2: 700, q: 3, vol: 0.55, at: obj }); noiseHit({ dur: 0.5, f: 1400, f2: 500, q: 4, vol: 0.25, at: obj, delay: 0.35 });
  for (let i = 0; i < 6; i++) noiseHit({ dur: 0.05, f: rand(700, 1600), q: 4, vol: 0.25, at: obj, delay: rand(0.1, 1.2) });
}
export function skitter(obj, n = 10, spread = 1.2) { for (let i = 0; i < n; i++) noiseHit({ dur: 0.025, f: rand(3000, 6000), q: 5, vol: 0.18, at: obj, delay: rand(0, spread) }); }
export function beep(hi = 1320) { const { ac } = A; if (!ac) return; const t = ac.currentTime; [0, 0.16].forEach(d => { const o = osc('sine', hi, t + d, t + d + 0.15); const g = ac.createGain(); env(g, t + d, 0.05, 0.005, 0.1); o.connect(g); g.connect(A.master); }); }
export function click() { noiseHit({ dur: 0.05, f: 3500, type: 'highpass', vol: 0.5 }); }
export function braam(vol = 0.7, base = 36.7) { // the huge cinematic horn hit
  const { ac } = A; if (!ac) return; const t = ac.currentTime, lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4;
  lp.frequency.setValueAtTime(150, t); lp.frequency.exponentialRampToValueAtTime(1900, t + 0.5); lp.frequency.exponentialRampToValueAtTime(220, t + 3);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
  lp.connect(g); g.connect(A.master); g.connect(A.revIn);
  [1, 1.5, 2, 3, 4].forEach(m => [-9, 9].forEach(d => { const o = osc('sawtooth', base * m, t, t + 3.3); o.detune.value = d; const og = ac.createGain(); og.gain.value = 0.12; o.connect(og); og.connect(lp); }));
  thump(32, vol, 1.2);
}
export function reverseSwell(dur, vol = 0.5) { // sucks the air in... then cuts dead
  const { ac } = A; if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = A.NB;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.6; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(3500, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
  s.connect(bp); bp.connect(g); g.connect(A.master); s.start(t); s.stop(t + dur + 0.1);
  const o = osc('sawtooth', 80, t, t + dur + 0.1); o.frequency.exponentialRampToValueAtTime(640, t + dur);
  const og = ac.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(vol * 0.25, t + dur); og.gain.linearRampToValueAtTime(0, t + dur + 0.03);
  o.connect(og); og.connect(A.master);
}
export function ping(vol = 0.12) { // sonar, echoing into nothing
  const { ac } = A; if (!ac) return; const t = ac.currentTime;
  [[0, vol], [1.15, vol * 0.4], [2.3, vol * 0.16]].forEach(([d, v]) => { const o = osc('sine', 1480, t + d, t + d + 1.8); const g = ac.createGain(); env(g, t + d, v, 0.003, 1.6); o.connect(g); g.connect(A.master); g.connect(A.revIn); });
}
export function roar(obj, vol, pitch = 1, dur = 2.6) { // growl + scream
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, dur + 4);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.25); g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur); g.connect(out);
  const trem = ac.createGain(); trem.gain.value = 0.5; const lfo = osc('sine', 27 * pitch, t, t + dur + 0.1); const lg = ac.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(trem.gain); trem.connect(g);
  [68, 71.5, 102].forEach(f => { const o = osc('sawtooth', f * pitch, t, t + dur + 0.1); o.frequency.linearRampToValueAtTime(f * pitch * 0.62, t + dur); o.connect(trem); });
  const sc = osc('triangle', 700 * pitch, t, t + dur); sc.frequency.linearRampToValueAtTime(1700 * pitch, t + 0.5); sc.frequency.linearRampToValueAtTime(520 * pitch, t + dur * 0.9);
  const sv = osc('sine', 7, t, t + dur); const svg = ac.createGain(); svg.gain.value = 40; sv.connect(svg); svg.connect(sc.frequency);
  const sg = ac.createGain(); sg.gain.value = 0.07; sc.connect(sg); sg.connect(g);
  noiseHit({ dur: dur * 0.85, f: 350 * pitch, f2: 120, q: 0.7, vol: vol * 0.7, at: obj });
}
export function pops(obj) { for (let i = 0; i < 9; i++) noiseHit({ dur: 0.06, f: rand(900, 2200), q: 3, vol: 0.35, at: obj, delay: rand(0, 1.6) }); }
export function whoosh(obj, vol = 0.7, dur = 1.2) { noiseHit({ dur, f: 250, f2: 1800, q: 0.8, vol, at: obj }); }

// ---- the Leviathan: you hear it long before you understand it
export function subBoom(vol = 1) { // something enormous shifts beneath the seabed
  thump(24, vol, 3.2); thump(31, vol * 0.7, 2.4, 0.15);
  noiseHit({ dur: 3.5, f: 70, type: 'lowpass', vol: vol * 0.9, attack: 0.3 });
  noiseHit({ dur: 2.2, f: 180, f2: 60, q: 0.5, vol: vol * 0.35, delay: 0.4 });
}
export function levBreath(vol = 0.6, inhale = true) { // a cave-sized exhale through water
  const { ac } = A; if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = A.NB;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(inhale ? 60 : 160, t); lp.frequency.linearRampToValueAtTime(inhale ? 170 : 55, t + 3.2);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 1.4); g.gain.linearRampToValueAtTime(0.0001, t + 3.4);
  s.connect(lp); lp.connect(g); g.connect(A.master); s.start(t, rand(0, 1)); s.stop(t + 3.5);
  const o = osc('sine', inhale ? 26 : 30, t, t + 3.5); o.frequency.linearRampToValueAtTime(inhale ? 33 : 24, t + 3.2); const og = ac.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(vol * 0.7, t + 1.6); og.gain.linearRampToValueAtTime(0.0001, t + 3.4); o.connect(og); og.connect(A.master);
}
export function rockGrind(obj, vol = 0.6, dur = 3) { // stone that turns out to be skin, moving
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = obj ? spatial(obj, dur + 2) : A.master;
  const s = ac.createBufferSource(); s.buffer = A.NB; s.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 160; bp.Q.value = 1.4;
  const am = ac.createGain(); am.gain.value = 0.5; const lfo = osc('square', 13, t, t + dur + 0.1); const lg = ac.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  s.connect(bp); bp.connect(am); am.connect(g); g.connect(out); if (!obj) g.connect(A.revIn); s.start(t, rand(0, 2)); s.stop(t + dur + 0.1);
  for (let i = 0; i < 8; i++) noiseHit({ dur: rand(0.05, 0.15), f: rand(300, 900), q: 2, vol: vol * 0.4, at: obj, delay: rand(0, dur * 0.8) });
}
export function jawCreak(obj, vol = 0.7) { // an enormous hinge opening underwater
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, 5);
  const o = osc('sawtooth', 34, t, t + 2.6); o.frequency.linearRampToValueAtTime(22, t + 2.4);
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(220, t); bp.frequency.linearRampToValueAtTime(90, t + 2.4); bp.Q.value = 9;
  const am = ac.createGain(); am.gain.value = 0.6; const lfo = osc('sine', 19, t, t + 2.6); const lg = ac.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.4); g.gain.linearRampToValueAtTime(0, t + 2.5);
  o.connect(bp); bp.connect(am); am.connect(g); g.connect(out);
}
export function swallow(vol = 1) { // the world rushes in, then the jaws close
  noiseHit({ dur: 1.4, f: 120, f2: 1400, q: 0.7, vol: vol * 0.8, attack: 0.9 });
  noiseHit({ dur: 2.5, f: 600, f2: 60, q: 1.2, vol: vol * 0.6, delay: 1.3 });
  thump(40, vol, 0.9, 1.35); thump(28, vol * 0.8, 2.4, 1.4);
  for (let i = 0; i < 10; i++) noiseHit({ dur: 0.12, f: rand(200, 500), q: 6, vol: 0.3, delay: 1.5 + rand(0, 1.2) }); // wet gurgles
}
export function radioStatic(dur = 0.4, vol = 0.4) {
  noiseHit({ dur, f: 1900, q: 0.7, vol }); noiseHit({ dur: 0.08, f: 3200, type: 'highpass', vol: vol * 0.9, delay: dur * 0.8 });
}
let voice = null;
export function radioVoice(text, after = 0.3) { // the surface talks to you (or something that sounds like it)
  radioStatic(0.35, 0.45);
  if (!('speechSynthesis' in window)) return;
  setTimeout(() => {
    if (!S.running) return;
    const u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices();
    voice = voice || vs.find(v => /en[-_](GB|US)/i.test(v.lang) && /male|daniel|david|guy|george|ryan/i.test(v.name) && !/female/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || null;
    if (voice) u.voice = voice; u.rate = 1.0; u.pitch = 0.7; u.volume = 1;
    u.onend = () => { if (A.ac && S.running) noiseHit({ dur: 0.12, f: 2600, q: 0.8, vol: 0.35 }); };
    speechSynthesis.speak(u);
  }, after * 1000);
}
export function stopVoice() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }
export function dolphinClicks(obj, warped = 0) { // friendly click train + whistle; warped bends it into something wrong
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, 3);
  for (let i = 0; i < 16; i++) { const d = i * (0.045 + warped * 0.03); const o = osc('square', (2600 - warped * 1800) * rand(0.9, 1.1), t + d, t + d + 0.02); const g = ac.createGain(); env(g, t + d, 0.09, 0.001, 0.012); o.connect(g); g.connect(out); }
  const w = osc('sine', 9000 * (1 - warped * 0.75), t + 0.6, t + 1.5); w.frequency.linearRampToValueAtTime(14000 * (1 - warped * 0.85), t + 1.0); w.frequency.linearRampToValueAtTime(7000 * (1 - warped * 0.88), t + 1.4);
  const wg = ac.createGain(); wg.gain.setValueAtTime(0, t + 0.6); wg.gain.linearRampToValueAtTime(0.06, t + 0.7); wg.gain.linearRampToValueAtTime(0, t + 1.45); w.connect(wg); wg.connect(out);
}
export function diverScream(obj) { // a muffled shout through a regulator, then bubbles
  const { ac } = A; if (!ac) return; const t = ac.currentTime, out = spatial(obj, 4);
  const o = osc('sawtooth', 190, t, t + 1.4); o.frequency.linearRampToValueAtTime(320, t + 0.3); o.frequency.linearRampToValueAtTime(140, t + 1.3);
  const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 600; f1.Q.value = 5;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.1); g.gain.linearRampToValueAtTime(0, t + 1.3);
  o.connect(f1); f1.connect(lp); lp.connect(g); g.connect(out);
  for (let i = 0; i < 24; i++) { const bt = t + rand(0, 1.5), b = osc('sine', rand(200, 500), bt, bt + 0.1); b.frequency.exponentialRampToValueAtTime(rand(800, 1400), bt + 0.06); const bg = ac.createGain(); env(bg, bt, 0.07, 0.004, 0.07); b.connect(bg); bg.connect(out); }
}
export function creditsMusic() {
  const { ac } = A; if (!ac) return; const t = ac.currentTime;
  [55, 82.4, 110, 130.8, 164.8].forEach((f, i) => { const o = osc(i % 2 ? 'sine' : 'triangle', f, t, t + 9.5); const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.04, t + 1.5 + i * 0.3); g.gain.linearRampToValueAtTime(0, t + 9);
    o.connect(g); g.connect(A.master); g.connect(A.revIn); });
}
