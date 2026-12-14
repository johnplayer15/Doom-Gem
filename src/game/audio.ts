import type { WeaponId } from './types';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playWeaponFire(weaponId: WeaponId, suppressed = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const vol = suppressed ? 0.16 : 0.28;

    // Noise burst for gunfire snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = suppressed ? 'lowpass' : 'bandpass';

    const gain = ctx.createGain();

    if (weaponId === 'pistol') {
      filter.frequency.setValueAtTime(suppressed ? 950 : 1800, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (weaponId === 'shotgun' || weaponId === 'super_shotgun') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(suppressed ? 700 : 1400, now);
      gain.gain.setValueAtTime(vol * 1.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (weaponId === 'super_shotgun' ? 0.34 : 0.24));
    } else if (weaponId === 'assault_rifle' || weaponId === 'chaingun') {
      filter.frequency.setValueAtTime(suppressed ? 850 : 2100, now);
      gain.gain.setValueAtTime(vol * 0.85, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (weaponId === 'plasma_rifle') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.13);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.18, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(pGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    } else if (weaponId === 'rocket_launcher') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, now);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    } else if (weaponId === 'bfg9000') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.25);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.6);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.35, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      osc.connect(bGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.62);
      return;
    }

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.38);

    // Sub-bass punch
    const punch = ctx.createOscillator();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(weaponId.includes('shotgun') ? 130 : 185, now);
    punch.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(suppressed ? 0.14 : 0.25, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    punch.connect(punchGain).connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.11);
  }

  public playApacheCannon() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    noise.connect(filter).connect(g).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  public playExplosion(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 0.65);
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.45, 0.28 * intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    noise.connect(filter).connect(g).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.72);
  }

  public playHitMarker(killed = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(killed ? 1240 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(killed ? 1680 : 620, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playCashReward() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.1, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.12);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.13);
    });
  }

  public playHeal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(940, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playPlayerHurt() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [320, 520].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.07, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.06);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.065);
    });
  }
}

export const audioEngine = new GameAudioEngine();
