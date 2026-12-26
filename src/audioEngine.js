/**
 * Procedural Web Audio woodland foley engine + mobile haptic feedback.
 * Engineered specifically for bulletproof playback on iOS Safari (even with silent switch on),
 * WeChat/WKWebView, Android Chrome, and Desktop browsers.
 */
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export class ChopAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.panLeft = null;
    this.panRight = null;
    this.muted = false;
    this.ambienceStarted = false;
    this.htmlAudioUnlocked = false;
    this.silentHtmlAudio = null;
    this.chainsawLoop = null;

    this._bindMobileUnlockListeners();
  }

  _bindMobileUnlockListeners() {
    if (typeof window === 'undefined') return;
    const onGesture = () => {
      this.unlock();
    };
    // iOS Safari reliably unlocks Web Audio inside touchstart / touchend / click
    for (const evt of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown']) {
      window.addEventListener(evt, onGesture, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopChainsawLoop();
      } else if (this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  unlock() {
    // 1. iOS Safari 17+: switch audio session to 'playback' so Web Audio works even with physical mute switch ON
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        if (navigator.audioSession.type !== 'playback') {
          navigator.audioSession.type = 'playback';
        }
      }
    } catch {
      // ignore if unsupported
    }

    // 2. HTML5 <audio> silent clip unlock (promotes iOS <17 & WKWebView audio session to media playback)
    if (!this.htmlAudioUnlocked && typeof Audio !== 'undefined') {
      try {
        if (!this.silentHtmlAudio) {
          this.silentHtmlAudio = new Audio(SILENT_WAV_DATA_URI);
          this.silentHtmlAudio.setAttribute('playsinline', '');
          this.silentHtmlAudio.playsInline = true;
          this.silentHtmlAudio.volume = 0.01;
        }
        const p = this.silentHtmlAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.htmlAudioUnlocked = true;
          }).catch(() => {});
        } else {
          this.htmlAudioUnlocked = true;
        }
      } catch {
        // ignore
      }
    }

    // 3. Create / resume Web Audio context synchronously inside gesture
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.95;

      this.master.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(2.0);

      // Reusable static left/right panners (zero per-chop StereoPannerNode leaks on iOS WebKit!)
      if (typeof this.ctx.createStereoPanner === 'function') {
        this.panLeft = this.ctx.createStereoPanner();
        this.panLeft.pan.value = -0.3;
        this.panLeft.connect(this.master);
        this.panRight = this.ctx.createStereoPanner();
        this.panRight.pan.value = 0.3;
        this.panRight.connect(this.master);
      }
    }

    // 4. Synchronous 1-sample silent buffer kick wakes iOS WebKit audio hardware immediately
    if (this.ctx.state !== 'running') {
      try {
        const tiny = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const src = this.ctx.createBufferSource();
        src.buffer = tiny;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }

      const res = this.ctx.resume();
      if (res && typeof res.then === 'function') {
        res
          .then(() => {
            if (!this.ambienceStarted && this.ctx && this.ctx.state === 'running') {
              this.ambienceStarted = true;
              this._startForestAmbience();
            }
          })
          .catch(() => {});
      }
    } else if (!this.ambienceStarted) {
      this.ambienceStarted = true;
      this._startForestAmbience();
    }
  }

  _ensureRunning() {
    if (this.muted) return false;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return false;
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.95, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  vibrate(pattern) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  _createNoiseBuffer(seconds) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _getPanDest(side) {
    if (side === 'left' && this.panLeft) return this.panLeft;
    if (side === 'right' && this.panRight) return this.panRight;
    return this.master;
  }

  _startForestAmbience() {
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      const gain = this.ctx.createGain();
      gain.gain.value = 0.035;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
    } catch {
      // ignore
    }
  }

  /**
   * Explicitly disconnects transient Web Audio nodes on ended to prevent iOS WebKit audio-thread buildup.
   */
  _autoCleanup(sourceNode, nodesToDisconnect) {
    sourceNode.onended = () => {
      for (const n of nodesToDisconnect) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    };
  }

  /**
   * Stereo-swept axe air whoosh matching left->right or right->left swing direction.
   */
  playWhoosh(side) {
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.003;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, t);
    filter.frequency.exponentialRampToValueAtTime(1150, t + 0.085);
    filter.frequency.exponentialRampToValueAtTime(340, t + 0.16);
    filter.Q.value = 1.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.065);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.165);

    const dest = this._getPanDest(side);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    this._autoCleanup(src, [src, filter, gain]);
    src.start(t);
    src.stop(t + 0.18);
  }

  /**
   * Visceral multi-layer impact tuned to Wood / Petrified Stone / Forged Iron!
   * Explicitly disconnects every transient node on completion for zero mobile audio slowdown!
   */
  playChopImpact({ side, radius, severed, creaking, remainingRatio, materialType = 'wood' }) {
    if (severed) {
      this.vibrate([48, 16, 75, 22, 36]);
    } else if (materialType === 'iron') {
      this.vibrate([30, 8, 42]);
    } else if (materialType === 'stone') {
      this.vibrate([28, 10, 34]);
    } else if (creaking) {
      this.vibrate([26, 14, 42, 18, 20]);
    } else {
      const heavy = radius > 0.36;
      this.vibrate(heavy ? [24, 10, 38] : [18, 10, 24]);
    }

    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.003;
    const dest = this._getPanDest(side);
    const sizeFactor = Math.max(0.55, Math.min(2.0, radius / 0.3));

    if (materialType === 'iron') {
      this._playIronImpact(t, dest, sizeFactor, remainingRatio, creaking, severed);
      return;
    }
    if (materialType === 'stone') {
      this._playStoneImpact(t, dest, sizeFactor, remainingRatio, creaking, severed);
      return;
    }

    const baseFreq = (195 / Math.pow(sizeFactor, 0.65)) * (0.94 + Math.random() * 0.12);
    const hollowBoost = 1 + (1 - remainingRatio) * 0.18;

    // Layer 1: Warm resonant wooden body THUNK
    const bodyOsc = this.ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(baseFreq * 1.55 * hollowBoost, t);
    bodyOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.52, t + 0.12);
    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.82, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(dest);
    this._autoCleanup(bodyOsc, [bodyOsc, bodyGain]);
    bodyOsc.start(t);
    bodyOsc.stop(t + 0.16);

    // Sub-bass punch
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(115 / Math.pow(sizeFactor, 0.4), t);
    subOsc.frequency.exponentialRampToValueAtTime(42, t + 0.15);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.5 * Math.min(1.35, sizeFactor), t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    subOsc.connect(subGain);
    subGain.connect(dest);
    this._autoCleanup(subOsc, [subOsc, subGain]);
    subOsc.start(t);
    subOsc.stop(t + 0.18);

    // Layer 2: Crisp steel-biting-wood CRACK transient
    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1550 / Math.pow(sizeFactor, 0.22), t);
    crackFilter.Q.value = 1.6;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.9, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(dest);
    this._autoCleanup(crackSrc, [crackSrc, crackFilter, crackGain]);
    crackSrc.start(t);
    crackSrc.stop(t + 0.07);

    // Layer 3: Chip-splinter scatter ticks (2 tight clicks)
    for (let i = 0; i < 2; i++) {
      const delay = 0.024 + i * 0.032 + Math.random() * 0.015;
      const chipSrc = this.ctx.createBufferSource();
      chipSrc.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'highpass';
      cf.frequency.value = 2300 + i * 550;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.22, t + delay);
      cg.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.026);
      chipSrc.connect(cf);
      cf.connect(cg);
      cg.connect(dest);
      this._autoCleanup(chipSrc, [chipSrc, cf, cg]);
      chipSrc.start(t + delay);
      chipSrc.stop(t + delay + 0.032);
    }

    if (creaking) {
      this._playTimberCreak(t + 0.06, 0.34, sizeFactor);
    }

    if (severed) {
      this._playSeverSnap(t + 0.015, sizeFactor);
    }
  }

  /**
   * Crisp granite pickaxe/chisel strike + scattering gravel rattle for Stone Forest trees!
   */
  _playStoneImpact(t, dest, sizeFactor, remainingRatio, creaking, severed) {
    const pitchScale = (1.0 / Math.pow(sizeFactor, 0.35)) * (0.95 + Math.random() * 0.1);

    // Dense mineral knock
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(340 * pitchScale, t);
    body.frequency.exponentialRampToValueAtTime(92 * pitchScale, t + 0.095);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.76, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    body.connect(bg);
    bg.connect(dest);
    this._autoCleanup(body, [body, bg]);
    body.start(t);
    body.stop(t + 0.13);

    // Sharp flint-on-granite CHINK ring
    const chink = this.ctx.createOscillator();
    chink.type = 'sine';
    chink.frequency.setValueAtTime((2450 + Math.random() * 420) * pitchScale, t);
    chink.frequency.exponentialRampToValueAtTime(1650 * pitchScale, t + 0.085);
    const chg = this.ctx.createGain();
    chg.gain.setValueAtTime(0.26, t);
    chg.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    chink.connect(chg);
    chg.connect(dest);
    this._autoCleanup(chink, [chink, chg]);
    chink.start(t);
    chink.stop(t + 0.105);

    // Brittle rock-crack noise burst
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const cf = this.ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.setValueAtTime(2400 * pitchScale, t);
    cf.Q.value = 1.9;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.88, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    crack.connect(cf);
    cf.connect(cg);
    cg.connect(dest);
    this._autoCleanup(crack, [crack, cf, cg]);
    crack.start(t);
    crack.stop(t + 0.065);

    // Tumbling gravel / stone-shard clatter ticks
    for (let i = 0; i < 3; i++) {
      const dt = 0.022 + i * 0.028 + Math.random() * 0.015;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3100 + i * 650;
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t + dt);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.024);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      this._autoCleanup(src, [src, bp, g]);
      src.start(t + dt);
      src.stop(t + dt + 0.03);
    }

    if (creaking || severed) {
      // Deep tectonic rock-fracture rumble
      const rum = this.ctx.createBufferSource();
      rum.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(severed ? 980 : 520, t + 0.02);
      lp.frequency.exponentialRampToValueAtTime(140, t + (severed ? 0.65 : 0.28));
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(severed ? 0.72 : 0.3, t + 0.02);
      rg.gain.exponentialRampToValueAtTime(0.001, t + (severed ? 0.72 : 0.32));
      rum.connect(lp);
      lp.connect(rg);
      rg.connect(this.master);
      this._autoCleanup(rum, [rum, lp, rg]);
      rum.start(t + 0.02);
      rum.stop(t + (severed ? 0.75 : 0.35));
    }
  }

  /**
   * Resonant blacksmith anvil CLANG + metallic ring + spark hiss for Iron Forest trees!
   */
  _playIronImpact(t, dest, sizeFactor, remainingRatio, creaking, severed) {
    const pitchScale = (1.0 / Math.pow(sizeFactor, 0.42)) * (0.96 + Math.random() * 0.08);
    const ringTail = severed ? 0.62 : 0.34;
    const hollowShift = 1 + (1 - remainingRatio) * 0.14;

    // 4 inharmonic metallic partials for unmistakable steel-on-iron CLANG!
    const partials = [
      { f: 410, g: 0.36, d: ringTail },
      { f: 785, g: 0.28, d: ringTail * 0.85 },
      { f: 1410, g: 0.22, d: ringTail * 0.65 },
      { f: 2290, g: 0.14, d: ringTail * 0.48 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = p.f < 500 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(p.f * pitchScale * hollowShift, t);
      osc.frequency.exponentialRampToValueAtTime(p.f * pitchScale * 0.96, t + p.d);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(p.g, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + p.d);
      osc.connect(g);
      g.connect(dest);
      this._autoCleanup(osc, [osc, g]);
      osc.start(t);
      osc.stop(t + p.d + 0.02);
    }

    // Heavy low anvil punch
    const punch = this.ctx.createOscillator();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(165 / Math.pow(sizeFactor, 0.35), t);
    punch.frequency.exponentialRampToValueAtTime(52, t + 0.13);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(0.55, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    punch.connect(pg);
    pg.connect(dest);
    this._autoCleanup(punch, [punch, pg]);
    punch.start(t);
    punch.stop(t + 0.16);

    // Bright steel scrape & spark sizzle transient
    const spark = this.ctx.createBufferSource();
    spark.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.52, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    spark.connect(hp);
    hp.connect(sg);
    sg.connect(dest);
    this._autoCleanup(spark, [spark, hp, sg]);
    spark.start(t);
    spark.stop(t + 0.095);

    if (creaking || severed) {
      // Groaning metal girder stress bend
      const groan = this.ctx.createOscillator();
      groan.type = 'sawtooth';
      groan.frequency.setValueAtTime(210 * pitchScale, t + 0.03);
      groan.frequency.exponentialRampToValueAtTime(125 * pitchScale, t + (severed ? 0.55 : 0.28));
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 820;
      bp.Q.value = 6.5;
      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(severed ? 0.28 : 0.16, t + 0.03);
      gg.gain.exponentialRampToValueAtTime(0.001, t + (severed ? 0.58 : 0.3));
      groan.connect(bp);
      bp.connect(gg);
      gg.connect(this.master);
      this._autoCleanup(groan, [groan, bp, gg]);
      groan.start(t + 0.03);
      groan.stop(t + (severed ? 0.6 : 0.32));
    }
  }

  _playTimberCreak(startTime, duration, sizeFactor) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const f0 = 165 / Math.pow(sizeFactor, 0.32);
    osc.frequency.setValueAtTime(f0, startTime);
    osc.frequency.linearRampToValueAtTime(f0 * 0.74, startTime + duration * 0.55);
    osc.frequency.linearRampToValueAtTime(f0 * 1.15, startTime + duration);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 580;
    bp.Q.value = 4.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(0.28, startTime + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    this._autoCleanup(osc, [osc, bp, g]);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  _playSeverSnap(t, sizeFactor) {
    for (let i = 0; i < 3; i++) {
      const dt = i * 0.058 + Math.random() * 0.02;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900 - i * 320, t + dt);
      bp.Q.value = 2.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.75 - i * 0.1, t + dt);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.088);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      this._autoCleanup(src, [src, bp, g]);
      src.start(t + dt);
      src.stop(t + dt + 0.1);
    }

    this._playTimberCreak(t + 0.04, 0.52, sizeFactor);

    const rush = this.ctx.createBufferSource();
    rush.buffer = this.noiseBuffer;
    const rf = this.ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.setValueAtTime(320, t + 0.25);
    rf.frequency.exponentialRampToValueAtTime(1200, t + 1.1);
    rf.Q.value = 0.85;

    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, t + 0.2);
    rg.gain.linearRampToValueAtTime(0.32, t + 0.95);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 1.35);

    rush.connect(rf);
    rf.connect(rg);
    rg.connect(this.master);
    this._autoCleanup(rush, [rush, rf, rg]);
    rush.start(t + 0.2);
    rush.stop(t + 1.4);
  }

  /**
   * Heavy earth-shaking ground crash boom tuned to Wood / Stone Quarry / Iron Girder!
   */
  playGroundCrash(mass = 1.0, materialType = 'wood') {
    const heavy = mass > 1.3;
    this.vibrate(heavy ? [95, 28, 65, 24, 38] : [65, 24, 42, 20, 22]);

    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.003;
    const power = Math.min(1.85, Math.max(0.65, mass * 0.85));

    if (materialType === 'iron') {
      // Colossal metallic iron pillar crash resonance!
      const freqs = [180, 342, 615, 1080];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.72);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.28 - idx * 0.05, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
        osc.connect(g);
        g.connect(this.master);
        this._autoCleanup(osc, [osc, g]);
        osc.start(t);
        osc.stop(t + 0.8);
      });
    }

    const boom = this.ctx.createOscillator();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(115 / Math.pow(power, 0.25), t);
    boom.frequency.exponentialRampToValueAtTime(32, t + 0.42);
    const boomGain = this.ctx.createGain();
    boomGain.gain.setValueAtTime(0.92 * Math.min(1.25, power), t);
    boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    boom.connect(boomGain);
    boomGain.connect(this.master);
    this._autoCleanup(boom, [boom, boomGain]);
    boom.start(t);
    boom.stop(t + 0.5);

    const crash = this.ctx.createBufferSource();
    crash.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1250, t);
    lp.frequency.exponentialRampToValueAtTime(190, t + 0.55);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.85 * Math.min(1.3, power), t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    crash.connect(lp);
    lp.connect(cg);
    cg.connect(this.master);
    this._autoCleanup(crash, [crash, lp, cg]);
    crash.start(t);
    crash.stop(t + 0.68);

    for (let i = 0; i < 4; i++) {
      const delay = 0.03 + i * 0.075 + Math.random() * 0.03;
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const sf = this.ctx.createBiquadFilter();
      sf.type = 'bandpass';
      sf.frequency.value = 1150 + Math.random() * 1500;
      sf.Q.value = 2.4;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.32 * Math.min(1.3, power), t + delay);
      sg.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.06);
      snap.connect(sf);
      sf.connect(sg);
      sg.connect(this.master);
      this._autoCleanup(snap, [snap, sf, sg]);
      snap.start(t + delay);
      snap.stop(t + delay + 0.075);
    }
  }

  /**
   * Crisp leafy forest-floor footstep crunch while striding up to the next tree.
   */
  playFootstep() {
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.003;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 820 + Math.random() * 340;
    bp.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    this._autoCleanup(src, [src, bp, g]);
    src.start(t);
    src.stop(t + 0.095);
  }

  /**
   * Crisp harmonic bell-crack chime layered on Sweet-Spot Critical Cleaves!
   */
  playCritChime() {
    this.vibrate([22, 10, 48]);
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.002;
    const freqs = [659.25, 987.77, 1318.5]; // E5 - B5 - E6 sparkling triad
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.018);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t + idx * 0.018);
      g.gain.linearRampToValueAtTime(0.2 - idx * 0.04, t + idx * 0.018 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.018 + 0.28);
      osc.connect(g);
      g.connect(this.master);
      this._autoCleanup(osc, [osc, g]);
      osc.start(t + idx * 0.018);
      osc.stop(t + idx * 0.018 + 0.3);
    });
  }

  /**
   * Satisfying forged anvil ring + ascending chord when unlocking an axe or skill!
   */
  playForgeUnlock(isMajorAxe = false) {
    this.vibrate(isMajorAxe ? [35, 18, 55] : [20]);
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.003;
    const notes = isMajorAxe ? [440, 554.37, 659.25, 880] : [523.25, 659.25];
    notes.forEach((f, idx) => {
      const st = t + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.24, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + (isMajorAxe ? 0.45 : 0.24));
      osc.connect(g);
      g.connect(this.master);
      this._autoCleanup(osc, [osc, g]);
      osc.start(st);
      osc.stop(st + (isMajorAxe ? 0.48 : 0.27));
    });
  }

  /**
   * Warm sunlit woodland chord when felling a Titan Boss & entering a new Biome.
   */
  playBiomeFanfare() {
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.05;
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((f, idx) => {
      const st = t + idx * 0.09;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, st);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.85);
      osc.connect(g);
      g.connect(this.master);
      this._autoCleanup(osc, [osc, g]);
      osc.start(st);
      osc.stop(st + 0.9);
    });
  }

  /**
   * Grand Elden-Ring-inspired golden victory fanfare when destroying the World Tree!
   */
  playVictoryFanfare() {
    this.vibrate([45, 25, 65, 25, 95]);
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.04;
    const notes = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      const st = t + idx * 0.095;
      const osc = this.ctx.createOscillator();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, st);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(idx >= 4 ? 0.22 : 0.16, st + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, st + 1.6);
      osc.connect(g);
      g.connect(this.master);
      this._autoCleanup(osc, [osc, g]);
      osc.start(st);
      osc.stop(st + 1.65);
    });
  }

  /**
   * Iconic pull-cord rip + roaring 2-stroke engine fire-up BRAAAP when forging/equipping the Chainsaw!
   */
  playChainsawStartup() {
    this.vibrate([30, 15, 60, 20, 40]);
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.004;

    // Pull-cord starter zip
    const zip = this.ctx.createBufferSource();
    zip.buffer = this.noiseBuffer;
    const zf = this.ctx.createBiquadFilter();
    zf.type = 'bandpass';
    zf.frequency.setValueAtTime(900, t);
    zf.frequency.exponentialRampToValueAtTime(2400, t + 0.14);
    zf.Q.value = 3.2;
    const zg = this.ctx.createGain();
    zg.gain.setValueAtTime(0.32, t);
    zg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    zip.connect(zf);
    zf.connect(zg);
    zg.connect(this.master);
    this._autoCleanup(zip, [zip, zf, zg]);
    zip.start(t);
    zip.stop(t + 0.17);

    // 2-stroke BRAAAP rev up & settle to aggressive idle!
    const st = t + 0.13;
    const eng = this.ctx.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(48, st);
    eng.frequency.exponentialRampToValueAtTime(142, st + 0.24);
    eng.frequency.exponentialRampToValueAtTime(56, st + 0.62);

    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.setValueAtTime(24, st);
    sub.frequency.exponentialRampToValueAtTime(71, st + 0.24);
    sub.frequency.exponentialRampToValueAtTime(28, st + 0.62);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, st);
    bp.frequency.exponentialRampToValueAtTime(920, st + 0.24);
    bp.frequency.exponentialRampToValueAtTime(380, st + 0.62);
    bp.Q.value = 1.6;

    const eg = this.ctx.createGain();
    eg.gain.setValueAtTime(0.001, st);
    eg.gain.linearRampToValueAtTime(0.42, st + 0.08);
    eg.gain.exponentialRampToValueAtTime(0.001, st + 0.66);

    eng.connect(bp);
    sub.connect(bp);
    bp.connect(eg);
    eg.connect(this.master);
    this._autoCleanup(eng, [eng, sub, bp, eg]);
    eng.start(st);
    sub.start(st);
    eng.stop(st + 0.68);
    sub.stop(st + 0.68);
  }

  /**
   * Snappy high-RPM 2-stroke chainsaw rip-slash burst for single tap / swipe cuts!
   */
  playChainsawRev(side = 'right', materialType = 'wood') {
    this.vibrate([26, 10, 32]);
    if (!this._ensureRunning()) return;
    const t = this.ctx.currentTime + 0.003;
    const dest = this._getPanDest(side);

    const eng = this.ctx.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(64, t);
    eng.frequency.exponentialRampToValueAtTime(152, t + 0.1);
    eng.frequency.exponentialRampToValueAtTime(72, t + 0.27);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.exponentialRampToValueAtTime(1150, t + 0.1);
    bp.Q.value = 1.4;

    const eg = this.ctx.createGain();
    eg.gain.setValueAtTime(0.001, t);
    eg.gain.linearRampToValueAtTime(0.38, t + 0.045);
    eg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    eng.connect(bp);
    bp.connect(eg);
    eg.connect(dest);
    this._autoCleanup(eng, [eng, bp, eg]);
    eng.start(t);
    eng.stop(t + 0.3);

    // Saw-chain ripping teeth noise tuned to wood / stone / iron
    const rip = this.ctx.createBufferSource();
    rip.buffer = this.noiseBuffer;
    const rf = this.ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.value = materialType === 'iron' ? 3500 : materialType === 'stone' ? 2450 : 1420;
    rf.Q.value = materialType === 'iron' ? 2.8 : 1.5;
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, t + 0.04);
    rg.gain.linearRampToValueAtTime(0.45, t + 0.09);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    rip.connect(rf);
    rf.connect(rg);
    rg.connect(dest);
    this._autoCleanup(rip, [rip, rf, rg]);
    rip.start(t + 0.04);
    rip.stop(t + 0.27);
  }

  /**
   * Starts a roaring continuous 2-stroke chainsaw loop while holding the blade in the trunk!
   */
  startChainsawLoop(materialType = 'wood') {
    if (!this._ensureRunning()) return;
    if (this.chainsawLoop) {
      // Update material bite filter live if switching trees/materials!
      const f = materialType === 'iron' ? 3550 : materialType === 'stone' ? 2450 : 1380;
      this.chainsawLoop.ripFilter.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.04);
      return;
    }

    const t = this.ctx.currentTime;
    const eng = this.ctx.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(62, t);
    eng.frequency.exponentialRampToValueAtTime(138, t + 0.14);

    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.setValueAtTime(31, t);
    sub.frequency.exponentialRampToValueAtTime(69, t + 0.14);

    // Cylinder-firing sputter modulation
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(36, t);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(18, t);
    lfo.connect(lfoGain);
    lfoGain.connect(eng.frequency);

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'bandpass';
    engFilter.frequency.setValueAtTime(680, t);
    engFilter.Q.value = 1.3;

    const engGain = this.ctx.createGain();
    engGain.gain.setValueAtTime(0.001, t);
    engGain.gain.linearRampToValueAtTime(0.32, t + 0.09);

    eng.connect(engFilter);
    sub.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(this.master);

    // Continuous chain-teeth ripping wood / grinding stone / shrieking iron noise
    const rip = this.ctx.createBufferSource();
    rip.buffer = this.noiseBuffer;
    rip.loop = true;
    const ripFilter = this.ctx.createBiquadFilter();
    ripFilter.type = 'bandpass';
    ripFilter.frequency.value =
      materialType === 'iron' ? 3550 : materialType === 'stone' ? 2450 : 1380;
    ripFilter.Q.value = materialType === 'iron' ? 2.6 : 1.4;
    const ripGain = this.ctx.createGain();
    ripGain.gain.setValueAtTime(0.001, t);
    ripGain.gain.linearRampToValueAtTime(0.38, t + 0.1);
    rip.connect(ripFilter);
    ripFilter.connect(ripGain);
    ripGain.connect(this.master);

    eng.start(t);
    sub.start(t);
    lfo.start(t);
    rip.start(t);

    this.chainsawLoop = {
      eng,
      sub,
      lfo,
      lfoGain,
      engFilter,
      engGain,
      rip,
      ripFilter,
      ripGain,
    };
  }

  /**
   * Smoothly spools down the 2-stroke engine & disconnects every node (zero leaks!).
   */
  stopChainsawLoop() {
    const loop = this.chainsawLoop;
    if (!loop || !this.ctx) return;
    this.chainsawLoop = null;

    const t = this.ctx.currentTime;
    const stopAt = t + 0.18;
    try {
      loop.eng.frequency.cancelScheduledValues(t);
      loop.eng.frequency.setValueAtTime(Math.max(45, loop.eng.frequency.value), t);
      loop.eng.frequency.exponentialRampToValueAtTime(48, stopAt);

      loop.sub.frequency.cancelScheduledValues(t);
      loop.sub.frequency.setValueAtTime(Math.max(22, loop.sub.frequency.value), t);
      loop.sub.frequency.exponentialRampToValueAtTime(24, stopAt);

      loop.engGain.gain.cancelScheduledValues(t);
      loop.engGain.gain.setValueAtTime(Math.max(0.001, loop.engGain.gain.value), t);
      loop.engGain.gain.exponentialRampToValueAtTime(0.001, stopAt);

      loop.ripGain.gain.cancelScheduledValues(t);
      loop.ripGain.gain.setValueAtTime(Math.max(0.001, loop.ripGain.gain.value), t);
      loop.ripGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      const nodes = Object.values(loop);
      this._autoCleanup(loop.eng, nodes);
      loop.eng.stop(stopAt + 0.02);
      loop.sub.stop(stopAt + 0.02);
      loop.lfo.stop(stopAt + 0.02);
      loop.rip.stop(stopAt + 0.02);
    } catch {
      for (const n of Object.values(loop)) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    }
  }
}
