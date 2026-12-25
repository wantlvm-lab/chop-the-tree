#!/usr/bin/env node
/**
 * Sample-accurate 48kHz Stereo Master Audio Synthesizer for the 9:16 Chop the Tree Promo.
 * Reads promo/output/events.json and synthesizes:
 *  - Calm sunlit woodland breeze ambience + warm woody marimba/pulse undertone
 *  - Stereo-panned axe swing whooshes
 *  - Size-responsive hollow wood THUNK + crisp steel-biting-fiber CRACK + flying chip clicks
 *  - Strained timber groans/creaks before severing
 *  - Explosive multi-fiber SNAP + accelerating canopy rush + seismic earth-shaking ground crash BOOM
 *  - Soft forest-leaf footsteps
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(HERE, 'output');
const EVENTS_JSON = path.join(OUT_DIR, 'events.json');
const MASTER_WAV = path.join(OUT_DIR, 'master.wav');

const SR = 48000;
const meta = JSON.parse(fs.readFileSync(EVENTS_JSON, 'utf8'));
const durationSec = meta.durationSec;
const totalSamples = Math.ceil(durationSec * SR);

const L = new Float32Array(totalSamples);
const R = new Float32Array(totalSamples);

let seed = 902107;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function noise() {
  return rand() * 2 - 1;
}

function addMono(startSec, samples, gain = 1.0, pan = 0) {
  const s0 = Math.floor(startSec * SR);
  const gL = gain * Math.cos((pan + 1) * Math.PI * 0.25);
  const gR = gain * Math.sin((pan + 1) * Math.PI * 0.25);
  for (let i = 0; i < samples.length; i++) {
    const idx = s0 + i;
    if (idx >= 0 && idx < totalSamples) {
      L[idx] += samples[i] * gL;
      R[idx] += samples[i] * gR;
    }
  }
}

function makeBandpassNoise(durSec, freqStart, freqEnd, q, envFn) {
  const n = Math.floor(durSec * SR);
  const out = new Float32Array(n);
  let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / Math.max(0.001, durSec);
    const freq = Math.min(SR * 0.42, Math.max(40, freqStart * Math.pow(freqEnd / freqStart, p)));
    const w0 = (2 * Math.PI * freq) / SR;
    const alpha = Math.sin(w0) / (2 * q);
    const b0 = alpha;
    const b2 = -alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * Math.cos(w0);
    const a2 = 1 - alpha;
    const x0 = noise();
    const y0 = (b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
    out[i] = y0 * envFn(t, p);
  }
  return out;
}

function renderForestAmbience() {
  // Soft sunlit pine breeze bed throughout entire promo
  let lpL = 0, lpR = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / SR;
    const fadeIn = Math.min(1, t / 0.5);
    const fadeOut = Math.min(1, (durationSec - t) / 0.7);
    const swell = 0.7 + 0.3 * Math.sin(t * 0.65);
    const a = 0.03 + 0.015 * Math.sin(t * 0.4);
    lpL += a * (noise() - lpL);
    lpR += a * (noise() - lpR);
    const g = 0.048 * fadeIn * fadeOut * swell;
    L[i] += lpL * g;
    R[i] += lpR * g;
  }

  // Gentle warm acoustic wood-marimba / forest pulse accent on opening & end-card
  const chordTimes = [0.06, 0.32, 0.58];
  const notes = [293.66, 369.99, 440.0]; // D major warm morning triad
  chordTimes.forEach((ts, idx) => {
    const f = notes[idx];
    const n = Math.floor(1.4 * SR);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 3.1);
      buf[i] = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t)) * env;
    }
    addMono(ts, buf, 0.11, (idx - 1) * 0.28);
  });
}

function renderWhoosh(ev) {
  const pan0 = ev.side === 'left' ? -0.5 : 0.5;
  const buf = makeBandpassNoise(0.17, 260, 1150, 1.4, (t, p) => Math.sin(p * Math.PI) * Math.exp(-t * 4));
  addMono(ev.t, buf, 0.34, pan0 * 0.5);
}

function renderChop(ev) {
  const r = ev.radius || 0.28;
  const size = Math.max(0.55, Math.min(2.2, r / 0.28));
  const baseF = (182 / Math.pow(size, 0.65)) * (0.95 + rand() * 0.1);
  const pan = ev.side === 'left' ? -0.28 : 0.28;
  const hollow = 1 + (1 - (ev.remainingRatio ?? 0.5)) * 0.22;

  // 1. Deep resonant wood cavity THUNK
  const nBody = Math.floor(0.2 * SR);
  const body = new Float32Array(nBody);
  let ph = 0;
  for (let i = 0; i < nBody; i++) {
    const t = i / SR;
    const f = baseF * 1.55 * hollow * Math.pow(0.36, Math.min(1, t / 0.12));
    ph += (2 * Math.PI * f) / SR;
    const env = Math.min(1, t / 0.0025) * Math.exp(-t * 24);
    body[i] = Math.tanh((Math.sin(ph) + 0.38 * Math.sin(ph * 1.92)) * 2.1) * env;
  }
  addMono(ev.t, body, 0.68 * Math.min(1.25, 0.8 + size * 0.22), pan);

  // 2. Heavy sub-bass thump for large trunks
  const nSub = Math.floor(0.22 * SR);
  const sub = new Float32Array(nSub);
  let sph = 0;
  for (let i = 0; i < nSub; i++) {
    const t = i / SR;
    const f = (105 / Math.pow(size, 0.35)) * Math.pow(0.38, Math.min(1, t / 0.14));
    sph += (2 * Math.PI * f) / SR;
    sub[i] = Math.sin(sph) * Math.exp(-t * 19);
  }
  addMono(ev.t, sub, 0.52 * Math.min(1.3, size * 0.85), 0);

  // 3. Crisp steel-biting-wood CRACK transient
  const crack = makeBandpassNoise(0.068, 1750 / Math.pow(size, 0.2), 950, 1.5, (t) => Math.exp(-t * 62));
  addMono(ev.t, crack, 0.88, pan * 1.1);

  // 4. Flying wood chip clicks
  for (let k = 0; k < 3; k++) {
    const d = 0.022 + k * 0.028 + rand() * 0.018;
    const tick = makeBandpassNoise(0.026, 2600 + k * 450, 1800, 2.2, (t) => Math.exp(-t * 110));
    addMono(ev.t + d, tick, 0.22, pan + (rand() - 0.5) * 0.5);
  }

  // 5. Timber creak if almost severed
  if (ev.creaking) {
    renderCreak(ev.t + 0.055, 0.34, size);
  }

  // 6. Explosive fibrous SNAP + falling rush if severed!
  if (ev.severed) {
    for (let k = 0; k < 5; k++) {
      const d = 0.01 + k * 0.05 + rand() * 0.018;
      const rip = makeBandpassNoise(0.095, 2100 - k * 240, 750, 1.8, (t) => Math.exp(-t * 36));
      addMono(ev.t + d, rip, 0.68 - k * 0.08, (rand() - 0.5) * 0.4);
    }
    renderCreak(ev.t + 0.04, 0.54, size);
    const rush = makeBandpassNoise(1.25, 260, 1250, 0.9, (t, p) => Math.pow(Math.sin(p * Math.PI), 1.4));
    addMono(ev.t + 0.18, rush, 0.3, (rand() - 0.5) * 0.35);
  }
}

function renderCreak(startSec, durSec, size) {
  const n = Math.floor(durSec * SR);
  const buf = new Float32Array(n);
  const f0 = 155 / Math.pow(size, 0.3);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = t / durSec;
    const f = f0 * (1.0 - 0.26 * Math.sin(p * Math.PI) + 0.18 * p);
    ph += (2 * Math.PI * f) / SR;
    // Sawtooth + woody harmonic formant
    const saw = 2 * ((ph / (2 * Math.PI)) % 1) - 1;
    const env = Math.min(1, t / 0.05) * Math.exp(-p * 2.2);
    buf[i] = saw * Math.sin(ph * 3.1) * env;
  }
  addMono(startSec, buf, 0.24, 0);
}

function renderCrash(ev) {
  const mass = Math.max(0.6, Math.min(2.5, ev.mass || 1.0));
  const power = Math.min(1.55, 0.72 + mass * 0.38);

  // Seismic earth-shaking bass impact
  const nBoom = Math.floor(0.62 * SR);
  const boom = new Float32Array(nBoom);
  let ph = 0;
  for (let i = 0; i < nBoom; i++) {
    const t = i / SR;
    const f = (88 / Math.pow(power, 0.25)) * Math.pow(0.28, Math.min(1, t / 0.45));
    ph += (2 * Math.PI * f) / SR;
    boom[i] = Math.tanh(Math.sin(ph) * 2.6) * Math.min(1, t / 0.005) * Math.exp(-t * 6.5);
  }
  addMono(ev.t, boom, 0.92 * power, 0);

  // Forest canopy crash roar
  const roar = makeBandpassNoise(0.75, 1100, 180, 0.7, (t) => Math.min(1, t / 0.012) * Math.exp(-t * 5.2));
  addMono(ev.t, roar, 0.72 * power, 0);

  // Branch snapping crackles
  for (let k = 0; k < 7; k++) {
    const d = 0.025 + k * 0.055 + rand() * 0.035;
    const snap = makeBandpassNoise(0.065, 1200 + rand() * 1700, 650, 2.0, (t) => Math.exp(-t * 48));
    addMono(ev.t + d, snap, 0.34 * power, (rand() - 0.5) * 0.7);
  }
}

function renderStep(ev) {
  const crunch = makeBandpassNoise(0.085, 880 + rand() * 260, 420, 1.1, (t) => Math.min(1, t / 0.008) * Math.exp(-t * 34));
  addMono(ev.t, crunch, 0.16, (rand() - 0.5) * 0.25);
}

function renderEndCardChime(ev) {
  const freqs = [293.66, 369.99, 440.0, 587.33];
  freqs.forEach((f, idx) => {
    const n = Math.floor(1.9 * SR);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 1.9);
      buf[i] = (Math.sin(2 * Math.PI * f * t) + 0.18 * Math.sin(2 * Math.PI * f * 2 * t)) * env;
    }
    addMono(ev.t + idx * 0.08, buf, 0.09, (idx - 1.5) * 0.22);
  });
}

// Render all audio layers
renderForestAmbience();
for (const ev of meta.events) {
  if (ev.type === 'whoosh') renderWhoosh(ev);
  else if (ev.type === 'chop') renderChop(ev);
  else if (ev.type === 'crash') renderCrash(ev);
  else if (ev.type === 'step') renderStep(ev);
  else if (ev.type === 'endCard') renderEndCardChime(ev);
}

// Soft master limiter & normalize cleanly to -1.2 dBFS peak
let peak = 0;
for (let i = 0; i < totalSamples; i++) {
  L[i] = Math.tanh(L[i] * 1.15);
  R[i] = Math.tanh(R[i] * 1.15);
  const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
  if (a > peak) peak = a;
}
const norm = peak > 0.001 ? 0.87 / peak : 1.0;

// Write 16-bit PCM Stereo WAV
const dataBytes = totalSamples * 4;
const wav = Buffer.alloc(44 + dataBytes);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + dataBytes, 4);
wav.write('WAVE', 8);
wav.write('fmt ', 12);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); // PCM
wav.writeUInt16LE(2, 22); // Stereo
wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(dataBytes, 40);

let off = 44;
for (let i = 0; i < totalSamples; i++) {
  const sL = Math.max(-1, Math.min(1, L[i] * norm));
  const sR = Math.max(-1, Math.min(1, R[i] * norm));
  wav.writeInt16LE(Math.round(sL * 32767), off);
  wav.writeInt16LE(Math.round(sR * 32767), off + 2);
  off += 4;
}

fs.writeFileSync(MASTER_WAV, wav);
console.log(`[audio] Synthesized ${(durationSec).toFixed(2)}s 48kHz stereo WAV -> ${MASTER_WAV}`);
