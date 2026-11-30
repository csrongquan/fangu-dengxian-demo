/**
 * 《凡骨登仙》古风五声音阶芯片音乐（Chiptune）与递进音高音效引擎
 * 零外部音频文件依赖，纯 Web Audio API 实时合成（适配 Web / 移动浏览器 / 小游戏）
 */

// D 大调中国五声音阶（宫商角徵羽：D, E, F#, A, B）跨越 3 个八度
const PENTATONIC = [
  293.66, 329.63, 369.99, 440.0, 493.88,
  587.33, 659.25, 739.99, 880.0, 987.77,
  1174.66, 1318.51, 1479.98, 1760.0
];

const BGM_PATTERNS = {
  table: {
    tempoMs: 360,
    wave: "triangle",
    notes: [0, 2, 3, 5, 4, 3, 2, 0, 3, 5, 6, 8, 7, 5, 3, 2],
    bass: [146.83, 0, 146.83, 0, 164.81, 0, 146.83, 0, 110.0, 0, 110.0, 0, 146.83, 0, 110.0, 0]
  },
  shop: {
    tempoMs: 280,
    wave: "square",
    notes: [5, 7, 8, 7, 5, 3, 5, 6, 7, 8, 10, 8, 7, 5, 3, 5],
    bass: [146.83, 0, 220.0, 0, 164.81, 0, 220.0, 0, 146.83, 0, 185.0, 0, 220.0, 0, 146.83, 0]
  },
  boss: {
    tempoMs: 210,
    wave: "sawtooth",
    notes: [0, 0, 3, 4, 5, 4, 3, 2, 5, 5, 7, 8, 10, 8, 7, 4],
    bass: [110.0, 110.0, 0, 110.0, 123.47, 123.47, 0, 110.0, 146.83, 146.83, 0, 123.47, 110.0, 0, 98.0, 110.0]
  }
};

export class XianxiaAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmMode = "off";
    this.bgmTimer = null;
    this.stepIdx = 0;
  }

  ensureCtx() {
    if (this.muted) return null;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopBgmTimer();
    } else if (this.bgmMode !== "off") {
      this.startBgmTimer();
    }
  }

  setBgmMode(mode) {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.stepIdx = 0;
    this.stopBgmTimer();
    if (!this.muted && mode !== "off") {
      this.startBgmTimer();
    }
  }

  stopBgmTimer() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  startBgmTimer() {
    this.stopBgmTimer();
    const pat = BGM_PATTERNS[this.bgmMode];
    if (!pat) return;
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const idx = this.stepIdx % pat.notes.length;
      const noteIdx = pat.notes[idx];
      const bassFreq = pat.bass[idx];
      if (noteIdx !== undefined) {
        this.tone(PENTATONIC[noteIdx], pat.tempoMs / 1200, pat.wave, 0.032);
      }
      if (bassFreq > 0) {
        this.tone(bassFreq, pat.tempoMs / 900, "triangle", 0.042);
      }
      this.stepIdx += 1;
    }, pat.tempoMs);
  }

  tone(freq, duration = 0.12, type = "triangle", volume = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCardSelect(selected = true) {
    this.tone(selected ? 587.33 : 440.0, 0.07, "triangle", 0.07);
  }

  /** 发牌/出牌/弃牌 刷牌声（Card Swoosh） */
  playCardSwoosh(pitchScale = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const dur = 0.085;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.4;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900 * pitchScale, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2200 * pitchScale, ctx.currentTime + dur);
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  /** Balatro 风格五声音阶递进计分音高（区分 +灵力 与 +悟道） */
  playScoreTick(comboStep = 0, isMult = false) {
    const semitoneBoost = Math.pow(1.045, Math.min(18, Math.max(0, comboStep)));
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, comboStep));
    const baseFreq = PENTATONIC[idx] * (comboStep >= PENTATONIC.length ? semitoneBoost * 0.65 : 1);
    if (isMult) {
      this.tone(baseFreq * 0.5, 0.14, "sawtooth", 0.055, 0);
      this.tone(baseFreq, 0.13, "square", 0.05, 0.015);
    } else {
      this.tone(baseFreq, 0.1, "square", 0.05, 0);
      this.tone(baseFreq * 1.5, 0.06, "triangle", 0.03, 0.01);
    }
  }

  playSynergyChime() {
    this.tone(587.33, 0.14, "triangle", 0.08, 0);
    this.tone(739.99, 0.16, "triangle", 0.08, 0.045);
    this.tone(880.0, 0.2, "triangle", 0.09, 0.09);
  }

  playXMultGong() {
    this.tone(220.0, 0.26, "sawtooth", 0.065, 0);
    this.tone(440.0, 0.28, "sawtooth", 0.07, 0.01);
    this.tone(880.0, 0.34, "triangle", 0.095, 0.03);
    this.tone(1174.66, 0.4, "square", 0.055, 0.06);
  }

  /** 渡劫仙火燃起（Balatro Flame Whoosh） */
  playFlameWhoosh() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const dur = 0.42;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.pow(Math.sin(t * Math.PI), 0.7);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(260, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + 0.18);
    filter.frequency.exponentialRampToValueAtTime(380, ctx.currentTime + dur);
    const gain = ctx.createGain();
    gain.gain.value = 0.11;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.tone(293.66, 0.32, "triangle", 0.08, 0.03);
    this.tone(587.33, 0.36, "triangle", 0.07, 0.07);
  }

  /** 蓝红对撞终算重音 */
  playTotalClash(bigHit = false) {
    this.tone(146.83, bigHit ? 0.36 : 0.22, "sawtooth", bigHit ? 0.1 : 0.07, 0);
    this.tone(293.66, bigHit ? 0.32 : 0.2, "triangle", 0.09, 0.02);
    this.tone(bigHit ? 880.0 : 587.33, 0.28, "square", 0.065, 0.04);
    if (bigHit) {
      this.tone(1174.66, 0.36, "triangle", 0.08, 0.08);
    }
  }

  /** 卡包撕裂拆封声 */
  playBoosterTear() {
    this.playCardSwoosh(1.4);
    [5, 7, 8, 10].forEach((n, i) => {
      this.tone(PENTATONIC[n], 0.14, "triangle", 0.075, 0.06 + i * 0.055);
    });
  }

  playCountTick(step = 0) {
    this.tone(660 + (step % 5) * 55, 0.04, "triangle", 0.03);
  }

  /** 阶段 1：出牌入场逐张上升音阶 */
  playCardEnterNote(idx = 0) {
    const nIdx = Math.min(PENTATONIC.length - 1, Math.max(0, 2 + idx));
    this.tone(PENTATONIC[nIdx], 0.09, "triangle", 0.06, 0);
    this.playCardSwoosh(0.95 + idx * 0.1);
  }

  /** 阶段 5：击破当前盲注目标线的重低音冲击 + 凯旋和弦 */
  playBlindWinBoom() {
    this.tone(73.42, 0.45, "sawtooth", 0.12, 0);
    this.tone(146.83, 0.42, "triangle", 0.11, 0.01);
    this.tone(587.33, 0.34, "triangle", 0.08, 0.05);
    this.tone(880.0, 0.4, "square", 0.055, 0.09);
  }

  playBuyCoin() {
    this.tone(880.0, 0.08, "square", 0.06, 0);
    this.tone(1318.51, 0.14, "square", 0.06, 0.07);
  }

  playBreakthroughFanfare() {
    [5, 6, 7, 8, 10].forEach((n, i) => {
      this.tone(PENTATONIC[n], 0.24, "triangle", 0.09, i * 0.09);
    });
  }

  playShatter() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.09;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }
}
