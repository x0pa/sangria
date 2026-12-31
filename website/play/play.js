/* ==========================================================================
   Sangria Web Edition — Klondike Solitaire
   Authentic Blood Engine Rules · Pointer Drag-and-Drop · 48 kHz-style Web Audio
   ========================================================================== */

(() => {
  'use strict';

  const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
  const SUIT_SYMBOLS = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
  const SUIT_NAMES = { spades: 'Spades', hearts: 'Hearts', diamonds: 'Diamonds', clubs: 'Clubs' };
  const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RANK_NAMES = ['', 'Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
  const THEMES = ['velvet', 'emerald', 'midnight'];
  const THEME_LABELS = { velvet: 'Velvet', emerald: 'Emerald', midnight: 'Midnight' };
  const THEME_META_COLORS = { velvet: '#220812', emerald: '#062317', midnight: '#071529' };

  const FOUNDATION_FREQS = [
    261.6256, 293.6648, 329.6276, 391.9954, 440.0000,
    523.2511, 587.3295, 659.2551, 783.9909, 880.0000,
    1046.5023, 1174.6591, 1318.5102,
  ];

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  /* ========================================================================
     1. Web Audio Synthesizer (matching sfx.blood cues, user-initiated)
     ======================================================================== */

  class SfxEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.masterGain = null;
      this.muted = false;
      this.unlocked = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx({ sampleRate: 48000 });
        } catch {
          this.ctx = new AudioCtx();
        }
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.72;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      return this.ctx;
    }

    unlock() {
      if (!this.unlocked && !this.muted) {
        this.ensureContext();
      }
    }

    setMuted(m) {
      this.muted = m;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.01);
      }
    }

    _createNoiseBuffer(ctx) {
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _connectPan(ctx, pan) {
      if (typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        p.connect(this.masterGain);
        return p;
      }
      return this.masterGain;
    }

    _brush(ctx, startAt, durSec, freqHz, q, pan, vol) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freqHz, startAt);
      filter.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(vol, startAt + Math.min(0.004, durSec * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this._connectPan(ctx, pan));
      src.start(startAt, Math.random() * 0.5, durSec + 0.01);
    }

    _tone(ctx, startAt, type, freqStart, freqEnd, durSec, pan, vol) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startAt);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startAt + durSec);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(vol, startAt + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durSec);

      osc.connect(gain);
      gain.connect(this._connectPan(ctx, pan));
      osc.start(startAt);
      osc.stop(startAt + durSec + 0.02);
    }

    playDeal(step, delaySec = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const idx = step % 28;
      const u = idx / 27;
      const col = idx % 7;
      const pan = -0.28 + (col / 6) * 0.56;
      const t = ctx.currentTime + delaySec;
      this._brush(ctx, t, 0.034, 2500 + u * 520, 2.2, pan, 0.14);
      this._tone(ctx, t + 0.01, 'sine', 168 + u * 44, 110, 0.026, pan, 0.08);
    }

    playPickup() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      this._brush(ctx, t, 0.022, 3450, 2.4, 0, 0.12);
      this._tone(ctx, t + 0.002, 'triangle', 540, 380, 0.02, 0, 0.06);
    }

    playPlace() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      this._tone(ctx, t, 'sine', 152, 84, 0.055, 0, 0.18);
      this._brush(ctx, t + 0.003, 0.026, 3050, 2.0, 0, 0.1);
    }

    playFlip() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      this._brush(ctx, t, 0.052, 2200, 1.8, 0.05, 0.12);
      this._tone(ctx, t + 0.02, 'triangle', 660, 440, 0.026, 0.06, 0.07);
    }

    playFoundation(rank) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const r = Math.max(1, Math.min(13, rank));
      const freq = FOUNDATION_FREQS[r - 1];
      const pan = -0.18 + ((r - 1) / 12) * 0.36;
      const t = ctx.currentTime;
      this._brush(ctx, t, 0.02, 2900, 2.2, pan, 0.07);
      this._tone(ctx, t, 'triangle', freq, freq, 0.21, pan, 0.16);
      this._tone(ctx, t + 0.002, 'sine', freq * 2, freq * 2, 0.24, pan * 0.6, 0.06);
    }

    playShuffle() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const offsets = [0, 0.022, 0.045, 0.069, 0.095, 0.122];
      const freqs = [2100, 2380, 2640, 2920, 3180, 3420];
      const now = ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const pan = -0.24 + (i / 5) * 0.48;
        this._brush(ctx, now + offsets[i], 0.026, freqs[i], 2.0, pan, 0.13);
        this._tone(ctx, now + offsets[i] + 0.004, 'sine', 175 + i * 14, 120, 0.022, pan, 0.06);
      }
      this._tone(ctx, now + 0.148, 'sine', 150, 90, 0.048, 0, 0.12);
    }

    playUndo() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      this._brush(ctx, t, 0.068, 1600, 1.8, 0, 0.09);
      this._tone(ctx, t, 'triangle', 440, 410, 0.048, 0.06, 0.1);
      this._tone(ctx, t + 0.028, 'triangle', 329.63, 300, 0.056, -0.06, 0.09);
    }

    playHint() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      this._tone(ctx, t, 'sine', 783.99, 783.99, 0.25, -0.06, 0.11);
      this._tone(ctx, t + 0.012, 'sine', 1174.66, 1174.66, 0.27, 0.08, 0.08);
    }

    playInvalid() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      this._tone(ctx, t, 'sine', 116, 76, 0.072, 0, 0.18);
    }

    playWin() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [261.63, 329.63, 392.00, 493.88, 587.33, 783.99, 1046.50, 1174.66];
      const times = [0, 0.068, 0.136, 0.204, 0.278, 0.358, 0.444, 0.536];
      const now = ctx.currentTime;
      for (let i = 0; i < notes.length; i++) {
        const pan = -0.34 + (i / 7) * 0.68;
        const dur = 0.36 + i * 0.048;
        this._tone(ctx, now + times[i], 'triangle', notes[i], notes[i], dur, pan, 0.13);
        this._tone(ctx, now + times[i] + 0.004, 'sine', notes[i] * 2, notes[i] * 2, dur + 0.12, pan, 0.05);
      }
      this._tone(ctx, now + 0.544, 'sine', 1046.50, 1046.50, 0.72, 0, 0.11);
    }
  }

  /* ========================================================================
     2. Custom Vector Card Artwork (SVG Pips, Crowns, Medallions, Compass Back)
     ======================================================================== */

  function suitPathD(suit, cx, cy, r, inverted = false) {
    const s = inverted ? -1 : 1;
    const p = (dx, dy) => `${(cx + dx).toFixed(2)},${(cy + dy * s).toFixed(2)}`;

    if (suit === 'diamonds') {
      return `M${p(0, -1.08 * r)} L${p(0.84 * r, 0)} L${p(0, 1.08 * r)} L${p(-0.84 * r, 0)} Z`;
    }

    if (suit === 'hearts') {
      return (
        `M${p(0, -0.32 * r)} ` +
        `C${p(-0.26 * r, -0.92 * r)} ${p(-0.98 * r, -0.82 * r)} ${p(-0.96 * r, -0.22 * r)} ` +
        `C${p(-0.94 * r, 0.28 * r)} ${p(-0.34 * r, 0.64 * r)} ${p(0, 0.98 * r)} ` +
        `C${p(0.34 * r, 0.64 * r)} ${p(0.94 * r, 0.28 * r)} ${p(0.96 * r, -0.22 * r)} ` +
        `C${p(0.98 * r, -0.82 * r)} ${p(0.26 * r, -0.92 * r)} ${p(0, -0.32 * r)} Z`
      );
    }

    if (suit === 'spades') {
      return (
        `M${p(0, -0.98 * r)} ` +
        `C${p(-0.36 * r, -0.58 * r)} ${p(-0.96 * r, -0.22 * r)} ${p(-0.92 * r, 0.22 * r)} ` +
        `C${p(-0.88 * r, 0.64 * r)} ${p(-0.34 * r, 0.68 * r)} ${p(-0.10 * r, 0.32 * r)} ` +
        `L${p(-0.28 * r, 0.96 * r)} L${p(0.28 * r, 0.96 * r)} L${p(0.10 * r, 0.32 * r)} ` +
        `C${p(0.34 * r, 0.68 * r)} ${p(0.88 * r, 0.64 * r)} ${p(0.92 * r, 0.22 * r)} ` +
        `C${p(0.96 * r, -0.22 * r)} ${p(0.36 * r, -0.58 * r)} ${p(0, -0.98 * r)} Z`
      );
    }

    // Clubs: 3 crisp round lobes + flared stem
    const lr = 0.39 * r;
    const topLobe = `M${p(0, -0.44 * r)} m0,${(-lr * s).toFixed(2)} a${lr.toFixed(2)},${lr.toFixed(2)} 0 1,0 0.01,0 Z`;
    const leftLobe = `M${p(-0.44 * r, 0.14 * r)} m0,${(-lr * s).toFixed(2)} a${lr.toFixed(2)},${lr.toFixed(2)} 0 1,0 0.01,0 Z`;
    const rightLobe = `M${p(0.44 * r, 0.14 * r)} m0,${(-lr * s).toFixed(2)} a${lr.toFixed(2)},${lr.toFixed(2)} 0 1,0 0.01,0 Z`;
    const stem = `M${p(0, -0.05 * r)} L${p(0.26 * r, 0.94 * r)} L${p(-0.26 * r, 0.94 * r)} Z`;
    return `${topLobe} ${leftLobe} ${rightLobe} ${stem}`;
  }

  function buildCrownMarkup(cx, baseY, cw, ch, rank, gold) {
    const hw = cw * 0.5;
    const bandH = ch * 0.22;
    const topBand = baseY - bandH;
    const bl = `${(cx - hw * 0.88).toFixed(2)},${baseY.toFixed(2)}`;
    const br = `${(cx + hw * 0.88).toFixed(2)},${baseY.toFixed(2)}`;
    const tl = `${(cx - hw * 0.92).toFixed(2)},${topBand.toFixed(2)}`;
    const tr = `${(cx + hw * 0.92).toFixed(2)},${topBand.toFixed(2)}`;

    const peakMid = `${cx.toFixed(2)},${(baseY - ch).toFixed(2)}`;
    const peakL = `${(cx - hw).toFixed(2)},${(baseY - ch * 0.78).toFixed(2)}`;
    const peakR = `${(cx + hw).toFixed(2)},${(baseY - ch * 0.78).toFixed(2)}`;

    let parts = [
      `<polygon points="${bl} ${br} ${tr} ${tl}" fill="${gold}"/>`,
      `<polygon points="${(cx - hw * 0.44).toFixed(2)},${topBand.toFixed(2)} ${(cx + hw * 0.44).toFixed(2)},${topBand.toFixed(2)} ${peakMid}" fill="${gold}"/>`,
      `<polygon points="${tl} ${(cx - hw * 0.26).toFixed(2)},${topBand.toFixed(2)} ${peakL}" fill="${gold}"/>`,
      `<polygon points="${(cx + hw * 0.26).toFixed(2)},${topBand.toFixed(2)} ${tr} ${peakR}" fill="${gold}"/>`,
    ];

    if (rank >= 12) {
      const subL = `${(cx - hw * 0.52).toFixed(2)},${(baseY - ch * 0.86).toFixed(2)}`;
      const subR = `${(cx + hw * 0.52).toFixed(2)},${(baseY - ch * 0.86).toFixed(2)}`;
      parts.push(
        `<polygon points="${(cx - hw * 0.70).toFixed(2)},${topBand.toFixed(2)} ${(cx - hw * 0.24).toFixed(2)},${topBand.toFixed(2)} ${subL}" fill="${gold}"/>`,
        `<polygon points="${(cx + hw * 0.24).toFixed(2)},${topBand.toFixed(2)} ${(cx + hw * 0.70).toFixed(2)},${topBand.toFixed(2)} ${subR}" fill="${gold}"/>`
      );
    }

    if (rank === 13) {
      const jy = baseY - ch - 3.2;
      parts.push(
        `<polygon points="${cx.toFixed(2)},${(jy - 2.8).toFixed(2)} ${(cx + 2.4).toFixed(2)},${jy.toFixed(2)} ${cx.toFixed(2)},${(jy + 2.8).toFixed(2)} ${(cx - 2.4).toFixed(2)},${jy.toFixed(2)}" fill="${gold}"/>`
      );
    }

    return parts.join('');
  }

  function getPipPositions(rank) {
    const lx = 33, cx = 50, rx = 67;
    const y0 = 33.6, y1 = 57.8, ym = 70.0, y2 = 82.2, y3 = 106.4, y7 = 45.6, y8 = 94.4;
    switch (rank) {
      case 2: return [[cx, y0, false], [cx, y3, true]];
      case 3: return [[cx, y0, false], [cx, ym, false], [cx, y3, true]];
      case 4: return [[lx, y0, false], [rx, y0, false], [lx, y3, true], [rx, y3, true]];
      case 5: return [[lx, y0, false], [rx, y0, false], [cx, ym, false], [lx, y3, true], [rx, y3, true]];
      case 6: return [[lx, y0, false], [rx, y0, false], [lx, ym, false], [rx, ym, false], [lx, y3, true], [rx, y3, true]];
      case 7: return [[lx, y0, false], [rx, y0, false], [cx, y7, false], [lx, ym, false], [rx, ym, false], [lx, y3, true], [rx, y3, true]];
      case 8: return [[lx, y0, false], [rx, y0, false], [cx, y7, false], [lx, ym, false], [rx, ym, false], [cx, y8, true], [lx, y3, true], [rx, y3, true]];
      case 9: return [[lx, y0, false], [rx, y0, false], [lx, y1, false], [rx, y1, false], [cx, ym, false], [lx, y2, true], [rx, y2, true], [lx, y3, true], [rx, y3, true]];
      case 10: return [[lx, y0, false], [rx, y0, false], [cx, y7, false], [lx, y1, false], [rx, y1, false], [lx, y2, true], [rx, y2, true], [cx, y8, true], [lx, y3, true], [rx, y3, true]];
      default: return [];
    }
  }

  function buildCardFaceSVG(card) {
    const ink = (card.suit === 'hearts' || card.suit === 'diamonds') ? '#C61D39' : '#161B26';
    const gold = '#DFB654';
    const label = RANK_LABELS[card.rank];
    const isTen = card.rank === 10;

    // Corner indices (side-by-side rank + pip just like native Sangria)
    const tlRankX = isTen ? 6.5 : 7.5;
    const tlPipX = isTen ? 27.5 : 21.5;
    const brRankX = isTen ? 78.0 : 81.5;
    const brPipX = 89.0;

    const corners = `
      <text x="${tlRankX}" y="17.5" fill="${ink}" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="14" font-weight="800" letter-spacing="${isTen ? '-1' : '0'}">${label}</text>
      <path d="${suitPathD(card.suit, tlPipX, 12.6, 5.2, false)}" fill="${ink}"/>
      <text x="${brRankX}" y="131.5" text-anchor="end" fill="${ink}" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="14" font-weight="800" letter-spacing="${isTen ? '-1' : '0'}">${label}</text>
      <path d="${suitPathD(card.suit, brPipX, 126.6, 5.2, false)}" fill="${ink}"/>
    `;

    let centerArt = '';
    if (card.rank === 1) {
      const r = 21.5;
      centerArt = `
        <circle cx="50" cy="70" r="${(r * 1.46).toFixed(1)}" fill="none" stroke="${gold}" stroke-opacity="0.62" stroke-width="1.4"/>
        <circle cx="50" cy="70" r="${(r * 1.28).toFixed(1)}" fill="none" stroke="${ink}" stroke-opacity="0.22" stroke-width="0.9"/>
        <path d="${suitPathD(card.suit, 50, 70, r, false)}" fill="${ink}"/>
      `;
    } else if (card.rank >= 11) {
      const pad = 13;
      const ch = card.rank === 11 ? 11.9 : (card.rank === 12 ? 15.4 : 18.9);
      centerArt = `
        <rect x="${pad}" y="${pad}" width="${100 - pad * 2}" height="${140 - pad * 2}" rx="3" fill="none" stroke="${gold}" stroke-opacity="0.80" stroke-width="1.3"/>
        <rect x="${pad + 3}" y="${pad + 3}" width="${100 - (pad + 3) * 2}" height="${140 - (pad + 3) * 2}" rx="2" fill="none" stroke="${gold}" stroke-opacity="0.35" stroke-width="0.8"/>
        ${buildCrownMarkup(50, 54.5, 36, ch, card.rank, gold)}
        <path d="${suitPathD(card.suit, 50, 80, 16.5, false)}" fill="${ink}"/>
        <polygon points="50,113.8 52.8,117 50,120.2 47.2,117" fill="${gold}" fill-opacity="0.86"/>
      `;
    } else {
      const pips = getPipPositions(card.rank)
        .map(([px, py, inv]) => `<path d="${suitPathD(card.suit, px, py, 8.2, inv)}" fill="${ink}"/>`)
        .join('');
      centerArt = pips;
    }

    return `<svg class="card-face-svg" viewBox="0 0 100 140" aria-hidden="true">${corners}${centerArt}</svg>`;
  }

  let backPatternUid = 0;
  function buildCardBackSVG() {
    const pid = `lattice-${++backPatternUid}`;
    const cx = 50, cy = 70, sr = 19, bw = sr * 0.24;
    const dr = sr * 0.56, db = sr * 0.12;
    return `
      <svg viewBox="0 0 100 140" aria-hidden="true">
        <defs>
          <pattern id="${pid}" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M0,8 L8,0 L16,8 L8,16 Z" fill="none" stroke="var(--back-accent)" stroke-opacity="0.54" stroke-width="0.85"/>
          </pattern>
        </defs>
        <rect x="9" y="9" width="82" height="122" rx="3" fill="url(#${pid})"/>
        <rect x="5.5" y="5.5" width="89" height="129" rx="4" fill="none" stroke="var(--back-gold)" stroke-opacity="0.88" stroke-width="1.4"/>
        <rect x="9.5" y="9.5" width="81" height="121" rx="2.5" fill="none" stroke="var(--back-gold)" stroke-opacity="0.48" stroke-width="0.9"/>
        <polygon points="14.5,11 17.5,14.5 14.5,18 11.5,14.5" fill="var(--back-gold)" fill-opacity="0.92"/>
        <polygon points="85.5,11 88.5,14.5 85.5,18 82.5,14.5" fill="var(--back-gold)" fill-opacity="0.92"/>
        <polygon points="85.5,122 88.5,125.5 85.5,129 82.5,125.5" fill="var(--back-gold)" fill-opacity="0.92"/>
        <polygon points="14.5,122 17.5,125.5 14.5,129 11.5,125.5" fill="var(--back-gold)" fill-opacity="0.92"/>
        <circle cx="${cx}" cy="${cy}" r="${(sr * 1.12).toFixed(2)}" fill="none" stroke="var(--back-gold)" stroke-opacity="0.65" stroke-width="1.2"/>
        <circle cx="${cx}" cy="${cy}" r="${(sr * 0.84).toFixed(2)}" fill="none" stroke="var(--back-gold)" stroke-opacity="0.35" stroke-width="0.9"/>
        <polygon points="${cx},${cy} ${cx},${cy - sr} ${cx + bw},${cy - bw}" fill="var(--back-gold)"/>
        <polygon points="${cx},${cy} ${cx - bw},${cy - bw} ${cx},${cy - sr}" fill="var(--back-accent)"/>
        <polygon points="${cx},${cy} ${cx + sr},${cy} ${cx + bw},${cy + bw}" fill="var(--back-gold)"/>
        <polygon points="${cx},${cy} ${cx + bw},${cy - bw} ${cx + sr},${cy}" fill="var(--back-accent)"/>
        <polygon points="${cx},${cy} ${cx},${cy + sr} ${cx - bw},${cy + bw}" fill="var(--back-gold)"/>
        <polygon points="${cx},${cy} ${cx + bw},${cy + bw} ${cx},${cy + sr}" fill="var(--back-accent)"/>
        <polygon points="${cx},${cy} ${cx - sr},${cy} ${cx - bw},${cy - bw}" fill="var(--back-gold)"/>
        <polygon points="${cx},${cy} ${cx - bw},${cy + bw} ${cx - sr},${cy}" fill="var(--back-accent)"/>
        <polygon points="${cx},${cy} ${cx + dr},${cy - dr} ${cx + db},${cy}" fill="var(--back-gold)" fill-opacity="0.85"/>
        <polygon points="${cx},${cy} ${cx + dr},${cy + dr} ${cx},${cy + db}" fill="var(--back-gold)" fill-opacity="0.85"/>
        <polygon points="${cx},${cy} ${cx - dr},${cy + dr} ${cx - db},${cy}" fill="var(--back-gold)" fill-opacity="0.85"/>
        <polygon points="${cx},${cy} ${cx - dr},${cy - dr} ${cx},${cy - db}" fill="var(--back-gold)" fill-opacity="0.85"/>
      </svg>
    `;
  }

  /* ========================================================================
     3. Authentic Klondike Engine (mirroring engine.blood)
     ======================================================================== */

  function isRed(suit) {
    return suit === 'hearts' || suit === 'diamonds';
  }

  function cloneCards(arr) {
    return arr.map((c) => ({ id: c.id, suit: c.suit, rank: c.rank, faceUp: c.faceUp }));
  }

  function pileKey(pile) {
    return pile.kind === 'foundation' || pile.kind === 'tableau'
      ? `${pile.kind}:${pile.ix}`
      : pile.kind;
  }

  function samePile(a, b) {
    return pileKey(a) === pileKey(b);
  }

  class KlondikeGame {
    constructor(drawMode = 3) {
      this.drawMode = drawMode;
      this.reset(drawMode);
    }

    reset(drawMode = this.drawMode) {
      this.drawMode = drawMode;
      const deck = [];
      let id = 0;
      for (const suit of SUITS) {
        for (let rank = 1; rank <= 13; rank++) {
          deck.push({ id: id++, suit, rank, faceUp: false });
        }
      }
      // Fisher-Yates shuffle
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }

      this.foundations = [[], [], [], []];
      this.tableau = [];
      let pos = 0;
      for (let col = 0; col < 7; col++) {
        const pile = [];
        for (let row = 0; row <= col; row++) {
          const c = deck[pos++];
          pile.push({ ...c, faceUp: row === col });
        }
        this.tableau.push(pile);
      }
      this.stock = deck.slice(pos).map((c) => ({ ...c, faceUp: false }));
      this.waste = [];
      this.score = 0;
      this.moves = 0;
      this.recycles = 0;
      this.undoStack = [];
      this.started = false;
      this.won = false;
      this.lastFlippedId = null;
    }

    _snapshot() {
      return {
        stock: cloneCards(this.stock),
        waste: cloneCards(this.waste),
        foundations: this.foundations.map(cloneCards),
        tableau: this.tableau.map(cloneCards),
        score: this.score,
        moves: this.moves,
        recycles: this.recycles,
        started: this.started,
      };
    }

    getPile(ref) {
      if (ref.kind === 'stock') return this.stock;
      if (ref.kind === 'waste') return this.waste;
      if (ref.kind === 'foundation') return this.foundations[ref.ix] || [];
      if (ref.kind === 'tableau') return this.tableau[ref.ix] || [];
      return [];
    }

    foundationCount() {
      return this.foundations.reduce((acc, f) => acc + f.length, 0);
    }

    _canCardGoFoundation(card, fIx) {
      const fPile = this.foundations[fIx];
      if (!fPile) return false;
      if (fPile.length === 0) return card.rank === 1;
      const top = fPile[fPile.length - 1];
      return card.suit === top.suit && card.rank === top.rank + 1;
    }

    _canCardGoAnyFoundation(card) {
      for (let f = 0; f < 4; f++) {
        if (this._canCardGoFoundation(card, f)) return true;
      }
      return false;
    }

    _canCardGoTableau(card, tIx) {
      const tPile = this.tableau[tIx];
      if (!tPile) return false;
      if (tPile.length === 0) return card.rank === 13;
      const top = tPile[tPile.length - 1];
      return top.faceUp && isRed(card.suit) !== isRed(top.suit) && card.rank + 1 === top.rank;
    }

    canMove(src, cardIx, dst) {
      if (dst.kind === 'stock' || dst.kind === 'waste') return false;
      if (samePile(src, dst)) return false;

      const srcPile = this.getPile(src);
      const srcLen = srcPile.length;
      if (cardIx < 0 || cardIx >= srcLen) return false;

      if (src.kind === 'stock') return false;
      if (src.kind === 'waste' || src.kind === 'foundation') {
        if (cardIx !== srcLen - 1) return false;
      } else if (src.kind === 'tableau') {
        if (cardIx < srcLen - 1 && dst.kind === 'foundation') return false;
        for (let k = cardIx; k < srcLen; k++) {
          if (!srcPile[k].faceUp) return false;
        }
      }

      const card = srcPile[cardIx];
      if (!card || !card.faceUp) return false;

      if (dst.kind === 'foundation') {
        if (cardIx !== srcLen - 1) return false;
        return this._canCardGoFoundation(card, dst.ix);
      }
      if (dst.kind === 'tableau') {
        return this._canCardGoTableau(card, dst.ix);
      }
      return false;
    }

    applyMove(src, cardIx, dst) {
      if (!this.canMove(src, cardIx, dst)) return false;

      this.undoStack.push(this._snapshot());
      this.lastFlippedId = null;

      let moved = [];
      if (src.kind === 'waste') {
        moved.push(this.waste.pop());
      } else if (src.kind === 'foundation') {
        moved.push(this.foundations[src.ix].pop());
      } else if (src.kind === 'tableau') {
        const pile = this.tableau[src.ix];
        moved = pile.splice(cardIx);
        if (pile.length > 0) {
          const top = pile[pile.length - 1];
          if (!top.faceUp) {
            top.faceUp = true;
            this.lastFlippedId = top.id;
            this.score += 5;
          }
        }
      }

      if (dst.kind === 'foundation') {
        for (const c of moved) this.foundations[dst.ix].push(c);
      } else if (dst.kind === 'tableau') {
        for (const c of moved) this.tableau[dst.ix].push(c);
      }

      let delta = 0;
      if (src.kind === 'waste' && dst.kind === 'tableau') delta = 5;
      else if (src.kind === 'waste' && dst.kind === 'foundation') delta = 10;
      else if (src.kind === 'tableau' && dst.kind === 'foundation') delta = 10;
      else if (src.kind === 'foundation' && dst.kind === 'tableau') delta = -15;

      this.score = Math.max(0, this.score + delta);
      this.moves += 1;
      this.started = true;
      this.won = this.foundationCount() === 52;
      return { moved, dst, flippedId: this.lastFlippedId };
    }

    drawStock() {
      if (this.stock.length > 0) {
        this.undoStack.push(this._snapshot());
        const count = this.drawMode === 1 ? 1 : 3;
        let drawn = 0;
        for (let i = 0; i < count; i++) {
          if (this.stock.length > 0) {
            const c = this.stock.pop();
            c.faceUp = true;
            this.waste.push(c);
            drawn++;
          }
        }
        this.moves += 1;
        this.started = true;
        this.lastFlippedId = null;
        return { action: 'draw', drawn };
      }

      if (this.waste.length > 0) {
        this.undoStack.push(this._snapshot());
        while (this.waste.length > 0) {
          const c = this.waste.pop();
          c.faceUp = false;
          this.stock.push(c);
        }
        this.recycles += 1;
        this.moves += 1;
        const penalty = this.drawMode === 1
          ? (this.recycles >= 1 ? 100 : 0)
          : (this.recycles > 3 ? 20 : 0);
        this.score = Math.max(0, this.score - penalty);
        this.started = true;
        this.lastFlippedId = null;
        return { action: 'recycle' };
      }

      return null;
    }

    undo() {
      const snap = this.undoStack.pop();
      if (!snap) return false;
      this.stock = snap.stock;
      this.waste = snap.waste;
      this.foundations = snap.foundations;
      this.tableau = snap.tableau;
      this.score = snap.score;
      this.moves = snap.moves;
      this.recycles = snap.recycles;
      this.started = snap.started;
      this.won = false;
      this.lastFlippedId = null;
      return true;
    }

    autoMoveFor(src, cardIx) {
      if (src.kind !== 'foundation') {
        for (let f = 0; f < 4; f++) {
          const dst = { kind: 'foundation', ix: f };
          if (this.canMove(src, cardIx, dst)) return dst;
        }
      }
      for (let t = 0; t < 7; t++) {
        if (this.tableau[t].length > 0) {
          const dst = { kind: 'tableau', ix: t };
          if (this.canMove(src, cardIx, dst)) return dst;
        }
      }
      const skipEmptyKing = src.kind === 'tableau' && cardIx === 0;
      if (!skipEmptyKing) {
        for (let t = 0; t < 7; t++) {
          if (this.tableau[t].length === 0) {
            const dst = { kind: 'tableau', ix: t };
            if (this.canMove(src, cardIx, dst)) return dst;
          }
        }
      }
      return null;
    }

    findHint() {
      // Tier 1: Waste top or Tableau top -> Foundation
      if (this.waste.length > 0) {
        const ix = this.waste.length - 1;
        for (let f = 0; f < 4; f++) {
          const dst = { kind: 'foundation', ix: f };
          if (this.canMove({ kind: 'waste' }, ix, dst)) {
            return { src: { kind: 'waste' }, cardIx: ix, dst };
          }
        }
      }
      for (let t = 0; t < 7; t++) {
        const pile = this.tableau[t];
        if (pile.length > 0) {
          const src = { kind: 'tableau', ix: t };
          const ix = pile.length - 1;
          for (let f = 0; f < 4; f++) {
            const dst = { kind: 'foundation', ix: f };
            if (this.canMove(src, ix, dst)) {
              return { src, cardIx: ix, dst };
            }
          }
        }
      }

      // Tier 2: Tableau face-up run resting on face-down card -> valid Tableau
      for (let s = 0; s < 7; s++) {
        const pile = this.tableau[s];
        const baseIx = pile.findIndex((c) => c.faceUp);
        if (baseIx > 0) {
          const src = { kind: 'tableau', ix: s };
          for (let d = 0; d < 7; d++) {
            const dst = { kind: 'tableau', ix: d };
            if (this.canMove(src, baseIx, dst)) {
              return { src, cardIx: baseIx, dst };
            }
          }
        }
      }

      // Tier 3: Top Waste card -> valid Tableau
      if (this.waste.length > 0) {
        const ix = this.waste.length - 1;
        for (let d = 0; d < 7; d++) {
          const dst = { kind: 'tableau', ix: d };
          if (this.canMove({ kind: 'waste' }, ix, dst)) {
            return { src: { kind: 'waste' }, cardIx: ix, dst };
          }
        }
      }

      // Tier 4: Move frees a column (non-King at ix 0) OR unlocks a Foundation move
      for (let s = 0; s < 7; s++) {
        const pile = this.tableau[s];
        const baseIx = pile.findIndex((c) => c.faceUp);
        if (baseIx !== -1) {
          const src = { kind: 'tableau', ix: s };
          if (baseIx === 0 && pile[0].rank !== 13) {
            for (let d = 0; d < 7; d++) {
              const dst = { kind: 'tableau', ix: d };
              if (this.canMove(src, 0, dst)) {
                return { src, cardIx: 0, dst };
              }
            }
          }
          for (let k = baseIx + 1; k < pile.length; k++) {
            if (this._canCardGoAnyFoundation(pile[k - 1])) {
              for (let d = 0; d < 7; d++) {
                const dst = { kind: 'tableau', ix: d };
                if (this.canMove(src, k, dst)) {
                  return { src, cardIx: k, dst };
                }
              }
            }
          }
        }
      }

      // Tier 5: Stock draw / recycle
      if (this.stock.length > 0 || this.waste.length > 0) {
        return { src: { kind: 'stock' }, cardIx: 0, dst: { kind: 'waste' } };
      }

      return null;
    }

    canAutoComplete() {
      if (this.won || this.stock.length > 0 || this.waste.length > 0) return false;
      for (const pile of this.tableau) {
        for (const c of pile) {
          if (!c.faceUp) return false;
        }
      }
      return true;
    }

    stepAutoComplete() {
      let bestRank = 255;
      let bestSrc = null;
      let bestIx = 0;
      let bestDst = null;
      let bestCard = null;

      if (this.waste.length > 0) {
        const ix = this.waste.length - 1;
        const c = this.waste[ix];
        if (c.rank < bestRank) {
          for (let f = 0; f < 4; f++) {
            const dst = { kind: 'foundation', ix: f };
            if (this.canMove({ kind: 'waste' }, ix, dst)) {
              bestRank = c.rank;
              bestSrc = { kind: 'waste' };
              bestIx = ix;
              bestDst = dst;
              bestCard = c;
              break;
            }
          }
        }
      }

      for (let t = 0; t < 7; t++) {
        const pile = this.tableau[t];
        if (pile.length > 0) {
          const src = { kind: 'tableau', ix: t };
          const ix = pile.length - 1;
          const c = pile[ix];
          if (c.rank < bestRank) {
            for (let f = 0; f < 4; f++) {
              const dst = { kind: 'foundation', ix: f };
              if (this.canMove(src, ix, dst)) {
                bestRank = c.rank;
                bestSrc = src;
                bestIx = ix;
                bestDst = dst;
                bestCard = c;
                break;
              }
            }
          }
        }
      }

      if (bestSrc && bestDst) {
        this.applyMove(bestSrc, bestIx, bestDst);
        return bestCard;
      }
      return null;
    }

    findCard(cardId) {
      for (let i = 0; i < this.stock.length; i++) {
        if (this.stock[i].id === cardId) return { pile: { kind: 'stock' }, index: i, card: this.stock[i] };
      }
      for (let i = 0; i < this.waste.length; i++) {
        if (this.waste[i].id === cardId) return { pile: { kind: 'waste' }, index: i, card: this.waste[i] };
      }
      for (let f = 0; f < 4; f++) {
        for (let i = 0; i < this.foundations[f].length; i++) {
          if (this.foundations[f][i].id === cardId) {
            return { pile: { kind: 'foundation', ix: f }, index: i, card: this.foundations[f][i] };
          }
        }
      }
      for (let t = 0; t < 7; t++) {
        for (let i = 0; i < this.tableau[t].length; i++) {
          if (this.tableau[t][i].id === cardId) {
            return { pile: { kind: 'tableau', ix: t }, index: i, card: this.tableau[t][i] };
          }
        }
      }
      return null;
    }
  }

  /* ========================================================================
     4. Responsive Board Layout (mirroring art.blood + mobile adaptation)
     ======================================================================== */

  function computeLayout(boardW, boardH) {
    const isNarrow = boardW < 640;
    const sidePad = isNarrow ? 16 : 48;
    const wFromWidth = (boardW - sidePad) / (isNarrow ? 7.62 : 7.96);
    const wFromHeight = (boardH * 0.27) / 1.40;
    const minCardW = isNarrow ? 42 : 76;
    const cardW = Math.max(minCardW, Math.min(128, Math.min(wFromWidth, wFromHeight)));
    const cardH = cardW * 1.40;
    const colGap = isNarrow
      ? Math.max(4, Math.min(10, (boardW - sidePad - 7 * cardW) / 6))
      : Math.max(10, Math.min(24, cardW * 0.16));

    const gridW = 7 * cardW + 6 * colGap;
    const originX = Math.max((boardW - gridW) * 0.5, 6);
    const topRowY = Math.max(10, Math.min(28, boardH * 0.032));
    const rowGap = Math.max(14, Math.min(28, cardH * 0.16));
    const tableauY = topRowY + cardH + rowGap;
    const wasteFanDx = cardW * 0.24;
    const radius = Math.max(5, Math.min(12, cardW * 0.095));

    return {
      boardW, boardH, cardW, cardH, colGap,
      originX, topRowY, tableauY, wasteFanDx, radius,
    };
  }

  function stockPos(l) {
    return { x: l.originX, y: l.topRowY };
  }

  function wastePos(l, visibleIx) {
    return {
      x: l.originX + l.cardW + l.colGap + visibleIx * l.wasteFanDx,
      y: l.topRowY,
    };
  }

  function foundationPos(l, ix) {
    return {
      x: l.originX + (3 + ix) * (l.cardW + l.colGap),
      y: l.topRowY,
    };
  }

  function tableauColX(l, col) {
    return l.originX + col * (l.cardW + l.colGap);
  }

  function tableauCardPos(l, col, row, cards) {
    const x = tableauColX(l, col);
    const n = cards.length;
    if (n <= 1 || row === 0) return { x, y: l.tableauY };

    const nomDown = Math.max(8, Math.min(14, l.cardH * 0.10));
    const nomUp = Math.max(17, Math.min(30, l.cardH * 0.21));
    let totalNom = 0;
    for (let i = 0; i < n - 1; i++) {
      totalNom += cards[i].faceUp ? nomUp : nomDown;
    }

    const avail = Math.max(l.boardH - l.tableauY - l.cardH - 14, 36);
    let effDown = nomDown;
    let effUp = nomUp;
    if (totalNom > avail && totalNom > 0) {
      const scale = avail / totalNom;
      effDown = Math.max(nomDown * scale, 6);
      effUp = Math.max(nomUp * scale, 14);
    }

    const limit = Math.min(row, n - 1);
    let y = l.tableauY;
    for (let i = 0; i < limit; i++) {
      y += cards[i].faceUp ? effUp : effDown;
    }
    return { x, y };
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function hitTestDrop(l, game, cardX, cardY, src, cardIx) {
    const dragCx = cardX + l.cardW * 0.5;
    const dragCy = cardY + l.cardH * 0.5;
    const fPadX = l.cardW * 0.24;
    const fPadY = l.cardH * 0.12;
    const tPadX = l.cardW * 0.24;
    const tPadY = l.cardH * 0.30;

    let best = null;
    let bestD2 = Infinity;

    for (let f = 0; f < 4; f++) {
      const dst = { kind: 'foundation', ix: f };
      if (game.canMove(src, cardIx, dst)) {
        const p = foundationPos(l, f);
        if (rectsOverlap(cardX, cardY, l.cardW, l.cardH, p.x - fPadX, p.y - fPadY, l.cardW + 2 * fPadX, l.cardH + 2 * fPadY)) {
          const dx = dragCx - (p.x + l.cardW * 0.5);
          const dy = dragCy - (p.y + l.cardH * 0.5);
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = dst;
          }
        }
      }
    }

    for (let t = 0; t < 7; t++) {
      const dst = { kind: 'tableau', ix: t };
      if (game.canMove(src, cardIx, dst)) {
        const pile = game.tableau[t];
        const p = pile.length === 0
          ? { x: tableauColX(l, t), y: l.tableauY }
          : tableauCardPos(l, t, pile.length - 1, pile);
        if (rectsOverlap(cardX, cardY, l.cardW, l.cardH, p.x - tPadX, p.y - tPadY, l.cardW + 2 * tPadX, l.cardH + 2 * tPadY)) {
          const dx = dragCx - (p.x + l.cardW * 0.5);
          const dy = dragCy - (p.y + l.cardH * 0.5);
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = dst;
          }
        }
      }
    }

    return best;
  }

  /* ========================================================================
     5. Victory Waterfall + Confetti Canvas
     ======================================================================== */

  class VictoryCelebration {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.rafId = 0;
      this.running = false;
      this.bouncers = [];
      this.spawnIdx = 0;
      this.lastSpawn = 0;
      this.startTs = 0;
    }

    _themeColors() {
      const style = getComputedStyle(document.body);
      return {
        gold: style.getPropertyValue('--back-gold').trim() || '#F2C97D',
        accent: style.getPropertyValue('--accent').trim() || '#E8C460',
        ruby: '#C61D39',
        drop: style.getPropertyValue('--drop-glow').trim() || '#86F0B8',
      };
    }

    start(layout, game) {
      this.stop();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(layout.boardW * dpr));
      this.canvas.height = Math.max(1, Math.floor(layout.boardH * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.layout = layout;
      this.game = game;
      this.running = true;
      this.bouncers = [];
      this.spawnIdx = 0;
      this.startTs = performance.now();
      this.lastSpawn = this.startTs - 200;

      if (prefersReducedMotion()) {
        this._drawStaticConfetti(layout);
        return;
      }

      const tick = (now) => {
        if (!this.running) return;
        this._stepAndDraw(now);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      if (this.ctx) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
      this.bouncers = [];
    }

    _spawnBouncer() {
      const l = this.layout;
      const fIx = this.spawnIdx % 4;
      const rank = 13 - Math.floor(this.spawnIdx / 4);
      if (rank < 1) return;
      const suit = (this.game.foundations[fIx][0] && this.game.foundations[fIx][0].suit) || SUITS[fIx];
      const pos = foundationPos(l, fIx);
      const dir = (fIx % 2 === 0 ? -1 : 1) * (2.6 + Math.random() * 2.8);
      this.bouncers.push({
        x: pos.x,
        y: pos.y,
        vx: dir,
        vy: -(2.5 + Math.random() * 3.5),
        rank,
        suit,
      });
      this.spawnIdx++;
    }

    _drawCardMini(c, x, y, w, h, suit, rank) {
      const r = this.layout.radius;
      c.save();
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      const grad = c.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#FFFDF7');
      grad.addColorStop(1, '#F3ECE0');
      c.fillStyle = grad;
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = '#CFC5B4';
      c.stroke();

      const ink = isRed(suit) ? '#C61D39' : '#161B26';
      c.fillStyle = ink;
      const fs = Math.max(10, Math.round(w * 0.16));
      c.font = `700 ${fs}px system-ui, sans-serif`;
      c.fillText(`${RANK_LABELS[rank]}${SUIT_SYMBOLS[suit]}`, x + w * 0.08, y + fs * 1.15);

      const bigFs = Math.max(18, Math.round(w * 0.36));
      c.font = `700 ${bigFs}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(SUIT_SYMBOLS[suit], x + w * 0.5, y + h * 0.53);
      c.restore();
    }

    _drawConfetti(c, w, h, elapsedSec) {
      const colors = this._themeColors();
      const palette = [colors.gold, colors.accent, colors.ruby, colors.drop];
      for (let i = 0; i < 36; i++) {
        const seedX = ((i * 73 + 19) % 97) / 97;
        const speed = 0.22 + ((i * 31) % 17) * 0.015;
        const phase = ((i * 43) % 53) / 53;
        const yNorm = (phase + elapsedSec * speed) % 1;
        const sway = Math.sin(elapsedSec * 2.4 + i * 0.7) * 18;
        const px = seedX * w + sway;
        const py = yNorm * (h + 40) - 20;
        const ang = elapsedSec * 3.5 + i * 1.1;
        const sz = 6.5 + (i % 4) * 1.4;
        const ca = Math.cos(ang) * sz;
        const sa = Math.sin(ang) * sz;

        c.fillStyle = palette[i % 4];
        c.beginPath();
        c.moveTo(px + ca, py + sa);
        c.lineTo(px - sa * 0.65, py + ca * 0.65);
        c.lineTo(px - ca * 0.85, py - sa * 0.85);
        c.closePath();
        c.fill();
      }
    }

    _drawStaticConfetti(l) {
      this._drawConfetti(this.ctx, l.boardW, l.boardH, 0.35);
    }

    _stepAndDraw(now) {
      const c = this.ctx;
      const l = this.layout;
      // Soft fade instead of hard clear gives classic Solitaire trailing arcs
      c.fillStyle = 'rgba(0, 0, 0, 0.08)';
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(0, 0, l.boardW, l.boardH);
      c.globalCompositeOperation = 'source-over';

      if (this.spawnIdx < 52 && now - this.lastSpawn > 165) {
        this._spawnBouncer();
        this.lastSpawn = now;
      }

      const gravity = 0.42;
      const floorY = l.boardH - l.cardH;
      for (let i = this.bouncers.length - 1; i >= 0; i--) {
        const b = this.bouncers[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += gravity;
        if (b.y > floorY) {
          b.y = floorY;
          b.vy = -Math.abs(b.vy) * 0.80;
        }
        this._drawCardMini(c, b.x, b.y, l.cardW, l.cardH, b.suit, b.rank);
        if (b.x < -l.cardW - 40 || b.x > l.boardW + 40) {
          this.bouncers.splice(i, 1);
        }
      }

      this._drawConfetti(c, l.boardW, l.boardH, (now - this.startTs) / 1000);
    }
  }

  /* ========================================================================
     6. Main Controller & DOM Reconciliation
     ======================================================================== */

  const els = {
    body: document.body,
    themeMeta: document.querySelector('meta[name="theme-color"]'),
    boardStage: document.getElementById('board-stage'),
    slotsLayer: document.getElementById('slots-layer'),
    effectsLayer: document.getElementById('effects-layer'),
    cardsLayer: document.getElementById('cards-layer'),
    victoryCanvas: document.getElementById('victory-canvas'),
    srStatus: document.getElementById('sr-status'),

    btnDrawMode: document.getElementById('btn-draw-mode'),
    btnAutoFinish: document.getElementById('btn-auto-finish'),
    btnHint: document.getElementById('btn-hint'),
    btnUndo: document.getElementById('btn-undo'),
    btnNewDeal: document.getElementById('btn-new-deal'),
    btnTheme: document.getElementById('btn-theme'),
    btnSound: document.getElementById('btn-sound'),

    statScore: document.getElementById('stat-score'),
    statMoves: document.getElementById('stat-moves'),
    statTime: document.getElementById('stat-time'),

    victoryDialog: document.getElementById('victory-dialog'),
    vicScore: document.getElementById('vic-score'),
    vicMoves: document.getElementById('vic-moves'),
    vicTime: document.getElementById('vic-time'),
    btnVictoryNew: document.getElementById('btn-victory-new'),
    btnVictoryClose: document.getElementById('btn-victory-close'),
  };

  const sfx = new SfxEngine();
  const celebration = new VictoryCelebration(els.victoryCanvas);
  const game = new KlondikeGame(3);

  let themeIdx = 0; // velvet
  let layout = computeLayout(els.boardStage.clientWidth || 1024, els.boardStage.clientHeight || 680);
  let selected = null;       // { src, cardIx, cardIds }
  let activeHint = null;     // { src, cardIx, dst }
  let hintTimer = 0;
  let dropTarget = null;     // PileRef during drag
  let dragState = null;
  let autoFinishTimer = 0;
  let isAutoFinishing = false;
  let elapsedSeconds = 0;
  let clockTimer = 0;
  let lastClick = { cardId: -1, time: 0 };

  const cardElements = new Map(); // cardId -> button element
  const faceMarkupCache = new Map(); // cardId -> SVG string
  const slotElements = {
    stock: null,
    stockCount: null,
    waste: null,
    foundations: [],
    tableau: [],
  };

  function announce(msg) {
    els.srStatus.textContent = '';
    requestAnimationFrame(() => {
      els.srStatus.textContent = msg;
    });
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function startClockIfNeeded() {
    if (game.started && !game.won && !clockTimer) {
      clockTimer = window.setInterval(() => {
        if (game.started && !game.won) {
          elapsedSeconds += 1;
          els.statTime.textContent = formatTime(elapsedSeconds);
        }
      }, 1000);
    }
  }

  function resetClock() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = 0;
    }
    elapsedSeconds = 0;
    els.statTime.textContent = '00:00';
  }

  function buildSlots() {
    els.slotsLayer.innerHTML = '';
    slotElements.foundations = [];
    slotElements.tableau = [];

    // Stock slot (interactive button for click-to-recycle / draw)
    const stockSlot = document.createElement('button');
    stockSlot.type = 'button';
    stockSlot.className = 'pile-slot pile-slot--stock';
    stockSlot.setAttribute('aria-label', 'Recycle waste into stock');
    stockSlot.innerHTML = `
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <path d="M 74 58 A 26 26 0 1 1 68 31" stroke="currentColor" stroke-width="6.5" stroke-linecap="round"/>
        <polygon points="73,37 61,32 71,21" fill="currentColor"/>
      </svg>
    `;
    stockSlot.addEventListener('click', () => {
      sfx.unlock();
      handleStockClick();
    });
    els.slotsLayer.appendChild(stockSlot);
    slotElements.stock = stockSlot;

    const stockCount = document.createElement('span');
    stockCount.className = 'stock-count';
    stockCount.setAttribute('aria-hidden', 'true');
    els.slotsLayer.appendChild(stockCount);
    slotElements.stockCount = stockCount;

    // Waste slot marker
    const wasteSlot = document.createElement('div');
    wasteSlot.className = 'pile-slot pile-slot--waste';
    wasteSlot.setAttribute('aria-hidden', 'true');
    els.slotsLayer.appendChild(wasteSlot);
    slotElements.waste = wasteSlot;

    // 4 Foundation slots
    for (let f = 0; f < 4; f++) {
      const slot = document.createElement('div');
      slot.className = 'pile-slot pile-slot--foundation';
      slot.dataset.pile = 'foundation';
      slot.dataset.ix = String(f);
      const suit = SUITS[f];
      slot.innerHTML = `
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="32" fill="none" stroke="currentColor" stroke-opacity="0.34" stroke-width="2.2"/>
          <path d="${suitPathD(suit, 50, 50, 21, false)}" fill="currentColor" fill-opacity="0.58"/>
        </svg>
      `;
      slot.addEventListener('click', () => {
        sfx.unlock();
        handleEmptySlotClick({ kind: 'foundation', ix: f });
      });
      els.slotsLayer.appendChild(slot);
      slotElements.foundations.push(slot);
    }

    // 7 Tableau slots
    for (let t = 0; t < 7; t++) {
      const slot = document.createElement('div');
      slot.className = 'pile-slot pile-slot--tableau';
      slot.dataset.pile = 'tableau';
      slot.dataset.ix = String(t);
      slot.innerHTML = `<span class="slot-king-mark" aria-hidden="true">K</span>`;
      slot.addEventListener('click', () => {
        sfx.unlock();
        handleEmptySlotClick({ kind: 'tableau', ix: t });
      });
      els.slotsLayer.appendChild(slot);
      slotElements.tableau.push(slot);
    }
  }

  function createCardElements() {
    els.cardsLayer.innerHTML = '';
    cardElements.clear();

    for (let id = 0; id < 52; id++) {
      const suit = SUITS[Math.floor(id / 13)];
      const rank = (id % 13) + 1;
      const cardObj = { id, suit, rank };

      if (!faceMarkupCache.has(id)) {
        faceMarkupCache.set(id, buildCardFaceSVG(cardObj));
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card is-face-down';
      btn.dataset.cardId = String(id);
      btn.innerHTML = `
        <span class="card-shell">
          <span class="card-back-art">${buildCardBackSVG()}</span>
        </span>
      `;

      btn.addEventListener('pointerdown', (e) => onCardPointerDown(e, id));
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        sfx.unlock();
        onCardAutoAction(id);
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sfx.unlock();
          onCardActivateByKeyboard(id);
        }
      });

      els.cardsLayer.appendChild(btn);
      cardElements.set(id, btn);
    }
  }

  function syncCardVisualState(el, card, loc) {
    const wasFaceUp = el.classList.contains('is-face-up');
    const shell = el.firstElementChild;

    if (card.faceUp && !wasFaceUp) {
      el.classList.remove('is-face-down');
      el.classList.add('is-face-up');
      shell.innerHTML = faceMarkupCache.get(card.id);
    } else if (!card.faceUp && wasFaceUp) {
      el.classList.remove('is-face-up');
      el.classList.add('is-face-down');
      shell.innerHTML = `<span class="card-back-art">${buildCardBackSVG()}</span>`;
    }

    el.dataset.pile = loc.pile.kind;
    if (loc.pile.ix !== undefined) {
      el.dataset.ix = String(loc.pile.ix);
    } else {
      delete el.dataset.ix;
    }
    el.dataset.index = String(loc.index);

    if (loc.pile.kind === 'stock') {
      el.setAttribute('aria-label', 'Stock card, press to draw');
    } else if (card.faceUp) {
      el.setAttribute('aria-label', `${RANK_NAMES[card.rank]} of ${SUIT_NAMES[card.suit]}`);
    } else {
      el.setAttribute('aria-label', 'Face-down tableau card');
      el.tabIndex = -1;
      return;
    }

    // Only top of stock, top of waste, top of foundation, or face-up tableau cards need Tab stop
    const pile = game.getPile(loc.pile);
    const isTop = loc.index === pile.length - 1;
    if (loc.pile.kind === 'tableau' && card.faceUp) {
      el.tabIndex = 0;
    } else if (isTop) {
      el.tabIndex = 0;
    } else {
      el.tabIndex = -1;
    }
  }

  function layoutSlots() {
    const l = layout;
    els.boardStage.style.setProperty('--card-w', `${l.cardW}px`);
    els.boardStage.style.setProperty('--card-radius', `${l.radius}px`);

    const applyBox = (el, x, y) => {
      el.style.width = `${l.cardW}px`;
      el.style.height = `${l.cardH}px`;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    };

    const sp = stockPos(l);
    applyBox(slotElements.stock, sp.x, sp.y);
    slotElements.stockCount.style.width = `${l.cardW}px`;
    slotElements.stockCount.style.transform = `translate3d(${sp.x.toFixed(1)}px, ${(sp.y + l.cardH + 5).toFixed(1)}px, 0)`;

    const wp = wastePos(l, 0);
    applyBox(slotElements.waste, wp.x, wp.y);

    for (let f = 0; f < 4; f++) {
      const fp = foundationPos(l, f);
      applyBox(slotElements.foundations[f], fp.x, fp.y);
    }
    for (let t = 0; t < 7; t++) {
      applyBox(slotElements.tableau[t], tableauColX(l, t), l.tableauY);
    }
  }

  function renderHintEffects() {
    els.effectsLayer.innerHTML = '';
    if (!activeHint) return;
    const l = layout;

    const addRing = (x, y, w, h) => {
      const ring = document.createElement('div');
      ring.className = 'hint-ring';
      ring.style.width = `${w}px`;
      ring.style.height = `${h}px`;
      const tx = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      ring.style.setProperty('--ring-pos', tx);
      ring.style.transform = tx;
      els.effectsLayer.appendChild(ring);
    };

    // Source highlight
    const src = activeHint.src;
    if (src.kind === 'stock') {
      const sp = stockPos(l);
      addRing(sp.x - 3, sp.y - 3, l.cardW + 6, l.cardH + 6);
      return;
    }

    if (src.kind === 'waste') {
      const visibleCount = game.drawMode === 3 ? Math.min(3, game.waste.length) : Math.min(1, game.waste.length);
      const wp = wastePos(l, Math.max(0, visibleCount - 1));
      addRing(wp.x - 3, wp.y - 3, l.cardW + 6, l.cardH + 6);
    } else if (src.kind === 'tableau') {
      const pile = game.tableau[src.ix];
      const topP = tableauCardPos(l, src.ix, activeHint.cardIx, pile);
      const botP = tableauCardPos(l, src.ix, pile.length - 1, pile);
      addRing(topP.x - 3, topP.y - 3, l.cardW + 6, (botP.y - topP.y) + l.cardH + 6);
    }

    // Destination highlight
    const dst = activeHint.dst;
    if (dst.kind === 'foundation') {
      const fp = foundationPos(l, dst.ix);
      addRing(fp.x - 3, fp.y - 3, l.cardW + 6, l.cardH + 6);
    } else if (dst.kind === 'tableau') {
      const pile = game.tableau[dst.ix];
      const dp = pile.length === 0
        ? { x: tableauColX(l, dst.ix), y: l.tableauY }
        : tableauCardPos(l, dst.ix, pile.length - 1, pile);
      addRing(dp.x - 3, dp.y - 3, l.cardW + 6, l.cardH + 6);
    }
  }

  function renderAll({ instant = false, dealCascade = false } = {}) {
    layoutSlots();
    const l = layout;
    const sp = stockPos(l);

    const selectedSet = new Set(selected ? selected.cardIds : []);
    const dropKey = dropTarget ? pileKey(dropTarget) : null;

    // Clear drop-target highlight on slots
    for (let f = 0; f < 4; f++) {
      slotElements.foundations[f].classList.toggle('is-drop-target', dropKey === `foundation:${f}`);
    }
    for (let t = 0; t < 7; t++) {
      slotElements.tableau[t].classList.toggle('is-drop-target', dropKey === `tableau:${t}`);
    }

    slotElements.stockCount.textContent = game.stock.length > 0 ? String(game.stock.length) : '';
    slotElements.stock.setAttribute(
      'aria-label',
      game.stock.length > 0
        ? `Draw from stock (${game.stock.length} remaining)`
        : (game.waste.length > 0 ? 'Recycle waste pile into stock' : 'Empty stock')
    );

    const positionCard = (card, x, y, z, loc, delayMs = 0) => {
      const el = cardElements.get(card.id);
      if (!el) return;
      syncCardVisualState(el, card, loc);

      el.style.width = `${l.cardW}px`;
      el.style.height = `${l.cardH}px`;

      if (dragState && dragState.cardIds.includes(card.id)) {
        return;
      }

      if (instant) {
        el.classList.add('is-instant');
      } else {
        el.classList.remove('is-instant');
      }

      el.style.transitionDelay = delayMs > 0 && !prefersReducedMotion() ? `${delayMs}ms` : '0ms';
      el.style.zIndex = String(z);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

      el.classList.toggle('is-selected', selectedSet.has(card.id));

      const pile = game.getPile(loc.pile);
      const isTopOfDropPile = dropKey === pileKey(loc.pile) && loc.index === pile.length - 1;
      el.classList.toggle('is-drop-target', isTopOfDropPile);

      if (game.lastFlippedId === card.id) {
        el.classList.remove('is-just-flipped');
        void el.offsetWidth;
        el.classList.add('is-just-flipped');
      } else {
        el.classList.remove('is-just-flipped');
      }
    };

    // Stock
    for (let i = 0; i < game.stock.length; i++) {
      const offset = Math.min(3, Math.floor(i / 6));
      positionCard(game.stock[i], sp.x - offset * 0.8, sp.y - offset * 0.8, 10 + i, { pile: { kind: 'stock' }, index: i });
    }

    // Waste (Draw 3 fans last 3 cards cleanly; older cards stack at slot 0 underneath)
    const wLen = game.waste.length;
    const fanCount = game.drawMode === 3 ? Math.min(3, wLen) : Math.min(1, wLen);
    const fanStart = wLen - fanCount;
    for (let i = 0; i < wLen; i++) {
      const visibleIx = i >= fanStart ? (i - fanStart) : 0;
      const wp = wastePos(l, visibleIx);
      positionCard(game.waste[i], wp.x, wp.y, 40 + i, { pile: { kind: 'waste' }, index: i });
    }

    // Foundations
    for (let f = 0; f < 4; f++) {
      const fp = foundationPos(l, f);
      const pile = game.foundations[f];
      for (let i = 0; i < pile.length; i++) {
        positionCard(pile[i], fp.x, fp.y, 70 + i, { pile: { kind: 'foundation', ix: f }, index: i });
      }
    }

    // Tableau
    let dealStep = 0;
    for (let t = 0; t < 7; t++) {
      const pile = game.tableau[t];
      for (let i = 0; i < pile.length; i++) {
        const tp = tableauCardPos(l, t, i, pile);
        const delay = dealCascade ? dealStep * 18 : 0;
        positionCard(pile[i], tp.x, tp.y, 100 + i, { pile: { kind: 'tableau', ix: t }, index: i }, delay);
        dealStep++;
      }
    }

    game.lastFlippedId = null;
    renderHintEffects();
    updateHud();
  }

  function updateHud() {
    els.statScore.textContent = String(game.score);
    els.statMoves.textContent = String(game.moves);
    els.statTime.textContent = formatTime(elapsedSeconds);
    els.btnUndo.setAttribute('aria-disabled', game.undoStack.length > 0 && !isAutoFinishing ? 'false' : 'true');
    els.btnDrawMode.textContent = `Draw ${game.drawMode}`;
    els.btnDrawMode.setAttribute('aria-label', `Toggle draw mode, currently Draw ${game.drawMode}`);

    const canAuto = game.canAutoComplete() && !isAutoFinishing;
    els.btnAutoFinish.hidden = !canAuto;
  }

  function triggerInvalidShake(cardId) {
    sfx.playInvalid();
    const el = cardElements.get(cardId);
    if (!el) return;
    el.classList.remove('is-invalid');
    void el.offsetWidth;
    el.classList.add('is-invalid');
    window.setTimeout(() => el.classList.remove('is-invalid'), 320);
  }

  function clearHint() {
    if (hintTimer) {
      clearTimeout(hintTimer);
      hintTimer = 0;
    }
    if (activeHint) {
      activeHint = null;
      renderHintEffects();
    }
  }

  function clearSelection() {
    if (selected) {
      selected = null;
      renderAll({ instant: true });
    }
  }

  /* ========================================================================
     7. Game Actions & Interactions
     ======================================================================== */

  function handleMoveResult(res, dst) {
    if (!res) return false;
    startClockIfNeeded();

    if (dst.kind === 'foundation') {
      const movedCard = res.moved[0];
      sfx.playFoundation(movedCard ? movedCard.rank : 1);
    } else if (res.flippedId !== null) {
      sfx.playFlip();
    } else {
      sfx.playPlace();
    }

    selected = null;
    clearHint();
    renderAll();

    if (game.won) {
      onVictory();
    }
    return true;
  }

  function handleStockClick() {
    if (isAutoFinishing || game.won) return;
    selected = null;
    clearHint();
    const res = game.drawStock();
    if (!res) {
      sfx.playInvalid();
      return;
    }
    startClockIfNeeded();
    if (res.action === 'recycle') {
      sfx.playShuffle();
      announce('Recycled waste pile back into stock.');
    } else {
      sfx.playFlip();
    }
    renderAll();
  }

  function handleEmptySlotClick(dst) {
    if (isAutoFinishing || game.won || !selected) return;
    const { src, cardIx, cardIds } = selected;
    const res = game.applyMove(src, cardIx, dst);
    if (res) {
      handleMoveResult(res, dst);
    } else {
      triggerInvalidShake(cardIds[0]);
      selected = null;
      renderAll({ instant: true });
    }
  }

  function onCardAutoAction(cardId) {
    if (isAutoFinishing || game.won) return;
    const loc = game.findCard(cardId);
    if (!loc) return;
    if (loc.pile.kind === 'stock') {
      handleStockClick();
      return;
    }
    if (!loc.card.faceUp) return;

    const dst = game.autoMoveFor(loc.pile, loc.index);
    if (dst) {
      const res = game.applyMove(loc.pile, loc.index, dst);
      handleMoveResult(res, dst);
    } else {
      triggerInvalidShake(cardId);
    }
  }

  function onCardActivateByKeyboard(cardId) {
    const loc = game.findCard(cardId);
    if (!loc) return;
    if (loc.pile.kind === 'stock') {
      handleStockClick();
      return;
    }
    onCardClick(cardId, loc);
  }

  function onCardClick(cardId, loc) {
    if (isAutoFinishing || game.won) return;
    if (!loc) return;

    if (loc.pile.kind === 'stock') {
      handleStockClick();
      return;
    }
    if (!loc.card.faceUp) return;

    const now = performance.now();
    if (now - lastClick.time < 340 && lastClick.cardId === cardId) {
      lastClick = { cardId: -1, time: 0 };
      selected = null;
      onCardAutoAction(cardId);
      return;
    }
    lastClick = { cardId, time: now };

    if (selected) {
      // Clicking already-selected base card clears selection
      if (selected.cardIds[0] === cardId) {
        selected = null;
        renderAll({ instant: true });
        return;
      }
      // Attempt move onto clicked pile
      const dst = loc.pile;
      if (dst.kind === 'foundation' || dst.kind === 'tableau') {
        const res = game.applyMove(selected.src, selected.cardIx, dst);
        if (res) {
          handleMoveResult(res, dst);
          return;
        }
      }
    }

    // Select clicked card (and any face-up stack beneath it)
    const pile = game.getPile(loc.pile);
    const isTop = loc.index === pile.length - 1;
    if ((loc.pile.kind === 'waste' || loc.pile.kind === 'foundation') && !isTop) {
      return;
    }
    const cardIds = loc.pile.kind === 'tableau'
      ? pile.slice(loc.index).map((c) => c.id)
      : [cardId];

    selected = { src: loc.pile, cardIx: loc.index, cardIds };
    clearHint();
    sfx.playPickup();
    renderAll({ instant: true });
  }

  /* ========================================================================
     8. Pointer Drag-and-Drop (Mouse & Touch, Stack Drag, Velocity Tilt)
     ======================================================================== */

  function onCardPointerDown(e, cardId) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isAutoFinishing || game.won) return;

    sfx.unlock();
    const loc = game.findCard(cardId);
    if (!loc) return;

    if (loc.pile.kind === 'stock') {
      e.preventDefault();
      handleStockClick();
      return;
    }

    if (!loc.card.faceUp) return;

    const pile = game.getPile(loc.pile);
    const isTop = loc.index === pile.length - 1;
    if ((loc.pile.kind === 'waste' || loc.pile.kind === 'foundation') && !isTop) return;

    e.preventDefault();
    const cardEl = cardElements.get(cardId);
    if (!cardEl) return;

    const cardIds = loc.pile.kind === 'tableau'
      ? pile.slice(loc.index).map((c) => c.id)
      : [cardId];

    const basePositions = cardIds.map((id, idx) => {
      if (loc.pile.kind === 'tableau') {
        return tableauCardPos(layout, loc.pile.ix, loc.index + idx, pile);
      }
      if (loc.pile.kind === 'waste') {
        const visibleCount = game.drawMode === 3 ? Math.min(3, game.waste.length) : Math.min(1, game.waste.length);
        return wastePos(layout, Math.max(0, visibleCount - 1));
      }
      return foundationPos(layout, loc.pile.ix);
    });

    try {
      cardEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }

    dragState = {
      pointerId: e.pointerId,
      cardEl,
      cardId,
      loc,
      cardIds,
      basePositions,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      tiltDeg: 0,
      dragging: false,
    };

    const onMove = (ev) => {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;

      if (!dragState.dragging && Math.hypot(dx, dy) > 5) {
        dragState.dragging = true;
        selected = null;
        clearHint();
        sfx.playPickup();
        for (let i = 0; i < dragState.cardIds.length; i++) {
          const el = cardElements.get(dragState.cardIds[i]);
          if (el) {
            el.classList.add('is-dragging');
            el.style.zIndex = String(500 + i);
          }
        }
      }

      if (!dragState.dragging) return;

      const now = performance.now();
      const dt = Math.max(1, now - dragState.lastTime);
      const vx = ((ev.clientX - dragState.lastX) / dt) * 16;
      const targetTilt = prefersReducedMotion() ? 0 : Math.max(-5.5, Math.min(5.5, vx * 0.28));
      dragState.tiltDeg = dragState.tiltDeg * 0.65 + targetTilt * 0.35;
      dragState.lastX = ev.clientX;
      dragState.lastTime = now;

      const leadX = dragState.basePositions[0].x + dx;
      const leadY = dragState.basePositions[0].y + dy;
      const scale = prefersReducedMotion() ? 1 : 1.03;

      for (let i = 0; i < dragState.cardIds.length; i++) {
        const el = cardElements.get(dragState.cardIds[i]);
        const bp = dragState.basePositions[i];
        if (el) {
          el.style.transform = `translate3d(${(bp.x + dx).toFixed(1)}px, ${(bp.y + dy).toFixed(1)}px, 0) scale(${scale}) rotate(${dragState.tiltDeg.toFixed(2)}deg)`;
        }
      }

      const nextDrop = hitTestDrop(layout, game, leadX, leadY, dragState.loc.pile, dragState.loc.index);
      const prevKey = dropTarget ? pileKey(dropTarget) : null;
      const nextKey = nextDrop ? pileKey(nextDrop) : null;
      if (prevKey !== nextKey) {
        dropTarget = nextDrop;
        updateDropHighlights();
      }
    };

    const cleanup = () => {
      cardEl.removeEventListener('pointermove', onMove);
      cardEl.removeEventListener('pointerup', onUp);
      cardEl.removeEventListener('pointercancel', onCancel);
    };

    const finishDrag = (commit) => {
      if (!dragState) return;
      const st = dragState;
      dragState = null;
      const dst = dropTarget;
      dropTarget = null;
      updateDropHighlights();

      for (const id of st.cardIds) {
        const el = cardElements.get(id);
        if (el) el.classList.remove('is-dragging');
      }

      if (st.dragging) {
        if (commit && dst) {
          const res = game.applyMove(st.loc.pile, st.loc.index, dst);
          if (res) {
            handleMoveResult(res, dst);
            return;
          }
        }
        if (commit) sfx.playPlace();
        renderAll();
      } else if (commit) {
        onCardClick(st.cardId, st.loc);
      }
    };

    const onUp = (ev) => {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      cleanup();
      finishDrag(true);
    };

    const onCancel = (ev) => {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      cleanup();
      finishDrag(false);
    };

    cardEl.addEventListener('pointermove', onMove);
    cardEl.addEventListener('pointerup', onUp);
    cardEl.addEventListener('pointercancel', onCancel);
  }

  function updateDropHighlights() {
    const dropKey = dropTarget ? pileKey(dropTarget) : null;
    for (let f = 0; f < 4; f++) {
      slotElements.foundations[f].classList.toggle('is-drop-target', dropKey === `foundation:${f}`);
      const pile = game.foundations[f];
      if (pile.length > 0) {
        const el = cardElements.get(pile[pile.length - 1].id);
        if (el) el.classList.toggle('is-drop-target', dropKey === `foundation:${f}`);
      }
    }
    for (let t = 0; t < 7; t++) {
      slotElements.tableau[t].classList.toggle('is-drop-target', dropKey === `tableau:${t}`);
      const pile = game.tableau[t];
      if (pile.length > 0) {
        const el = cardElements.get(pile[pile.length - 1].id);
        if (el) el.classList.toggle('is-drop-target', dropKey === `tableau:${t}`);
      }
    }
  }

  /* ========================================================================
     9. HUD Commands: New Deal, Draw Mode, Undo, Hint, Auto-Finish, Theme, Mute
     ======================================================================== */

  function startNewDeal(drawMode = game.drawMode, playAudio = true) {
    if (autoFinishTimer) {
      clearInterval(autoFinishTimer);
      autoFinishTimer = 0;
    }
    isAutoFinishing = false;
    celebration.stop();
    if (els.victoryDialog.open) els.victoryDialog.close();

    selected = null;
    clearHint();
    resetClock();
    game.reset(drawMode);

    if (playAudio) {
      sfx.unlock();
      sfx.playShuffle();
    }

    // Place all cards at Stock instantaneously first, then stagger-cascade to Tableau
    const sp = stockPos(layout);
    for (const [, el] of cardElements) {
      el.classList.add('is-instant');
      el.classList.remove('is-face-up', 'is-selected', 'is-drop-target', 'is-just-flipped');
      el.classList.add('is-face-down');
      el.firstElementChild.innerHTML = `<span class="card-back-art">${buildCardBackSVG()}</span>`;
      el.style.width = `${layout.cardW}px`;
      el.style.height = `${layout.cardH}px`;
      el.style.transform = `translate3d(${sp.x.toFixed(1)}px, ${sp.y.toFixed(1)}px, 0)`;
    }
    void els.boardStage.offsetWidth;

    renderAll({ dealCascade: !prefersReducedMotion() });
    if (playAudio && !prefersReducedMotion()) {
      for (let i = 0; i < 14; i++) {
        sfx.playDeal(i * 2, 0.05 + i * 0.036);
      }
    }
    announce(`New Draw ${drawMode} deal ready.`);
  }

  function performUndo() {
    if (isAutoFinishing || game.undoStack.length === 0) return;
    sfx.unlock();
    selected = null;
    clearHint();
    if (game.undo()) {
      sfx.playUndo();
      renderAll();
      announce('Undid last move.');
    }
  }

  function showHint() {
    if (isAutoFinishing || game.won) return;
    sfx.unlock();
    selected = null;
    clearHint();

    const hint = game.findHint();
    if (!hint) {
      sfx.playInvalid();
      announce('No hints available. Try Undo or New Deal.');
      return;
    }

    activeHint = hint;
    sfx.playHint();
    renderAll({ instant: true });
    hintTimer = window.setTimeout(() => {
      activeHint = null;
      renderHintEffects();
    }, 3400);

    if (hint.src.kind === 'stock') {
      announce('Hint: Draw or recycle from Stock.');
    } else {
      const card = game.getPile(hint.src)[hint.cardIx];
      const dstName = hint.dst.kind === 'foundation'
        ? `Foundation ${hint.dst.ix + 1}`
        : `Tableau column ${hint.dst.ix + 1}`;
      if (card) {
        announce(`Hint: Move ${RANK_NAMES[card.rank]} of ${SUIT_NAMES[card.suit]} to ${dstName}.`);
      }
    }
  }

  function runAutoFinish() {
    if (isAutoFinishing || !game.canAutoComplete()) return;
    sfx.unlock();
    isAutoFinishing = true;
    selected = null;
    clearHint();
    startClockIfNeeded();
    updateHud();
    announce('Auto-finishing remaining cards.');

    const stepDelay = prefersReducedMotion() ? 25 : 78;
    const step = () => {
      const movedCard = game.stepAutoComplete();
      if (movedCard) {
        sfx.playFoundation(movedCard.rank);
        renderAll();
        if (game.won) {
          clearInterval(autoFinishTimer);
          autoFinishTimer = 0;
          isAutoFinishing = false;
          onVictory();
        }
      } else {
        clearInterval(autoFinishTimer);
        autoFinishTimer = 0;
        isAutoFinishing = false;
        updateHud();
      }
    };

    step();
    if (!game.won) {
      autoFinishTimer = window.setInterval(step, stepDelay);
    }
  }

  function cycleTheme() {
    sfx.unlock();
    themeIdx = (themeIdx + 1) % THEMES.length;
    const theme = THEMES[themeIdx];
    els.body.dataset.theme = theme;
    if (els.themeMeta) els.themeMeta.content = THEME_META_COLORS[theme];
    const label = THEME_LABELS[theme];
    els.btnTheme.textContent = label;
    els.btnTheme.setAttribute('aria-label', `Cycle table theme, currently ${label}`);
    sfx.playPickup();
    announce(`Theme switched to ${label}.`);
  }

  function toggleMute() {
    const nextMuted = !sfx.muted;
    sfx.setMuted(nextMuted);
    if (!nextMuted) sfx.unlock();
    els.btnSound.textContent = nextMuted ? 'Muted' : 'Sound';
    els.btnSound.dataset.muted = String(nextMuted);
    els.btnSound.setAttribute('aria-label', `Toggle sound effects, currently ${nextMuted ? 'Muted' : 'Sound on'}`);
    if (!nextMuted) sfx.playHint();
  }

  function toggleDrawMode() {
    const next = game.drawMode === 3 ? 1 : 3;
    startNewDeal(next, true);
  }

  function onVictory() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = 0;
    }
    sfx.playWin();
    els.vicScore.textContent = String(game.score);
    els.vicMoves.textContent = String(game.moves);
    els.vicTime.textContent = formatTime(elapsedSeconds);

    celebration.start(layout, game);
    announce(`Victory! Score ${game.score} in ${game.moves} moves.`);

    window.setTimeout(() => {
      if (game.won && !els.victoryDialog.open) {
        els.victoryDialog.showModal();
      }
    }, prefersReducedMotion() ? 100 : 620);
  }

  /* ========================================================================
     10. Event Wiring, Keyboard Shortcuts & ResizeObserver
     ======================================================================== */

  els.btnDrawMode.addEventListener('click', toggleDrawMode);
  els.btnAutoFinish.addEventListener('click', runAutoFinish);
  els.btnHint.addEventListener('click', showHint);
  els.btnUndo.addEventListener('click', performUndo);
  els.btnNewDeal.addEventListener('click', () => startNewDeal(game.drawMode, true));
  els.btnTheme.addEventListener('click', cycleTheme);
  els.btnSound.addEventListener('click', toggleMute);

  els.btnVictoryNew.addEventListener('click', () => startNewDeal(game.drawMode, true));
  els.btnVictoryClose.addEventListener('click', () => els.victoryDialog.close());

  // Light-dismiss fallback for browsers without native dialog[closedby="any"]
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    els.victoryDialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, els.victoryDialog);
    });
    els.victoryDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, els.victoryDialog)) {
        els.victoryDialog.close();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (els.victoryDialog.open) {
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        startNewDeal(game.drawMode, true);
      }
      return;
    }

    const k = e.key.toLowerCase();
    const isCtrlUndo = (e.ctrlKey || e.metaKey) && k === 'z';
    if (isCtrlUndo || (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'u')) {
      e.preventDefault();
      performUndo();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === ' ') {
      const active = document.activeElement;
      const onHudButton = active && active.closest && active.closest('.hud-bar');
      if (!onHudButton) {
        e.preventDefault();
        sfx.unlock();
        handleStockClick();
      }
      return;
    }

    if (k === 'h') {
      e.preventDefault();
      showHint();
    } else if (k === 'n') {
      e.preventDefault();
      startNewDeal(game.drawMode, true);
    } else if (k === 'a') {
      if (game.canAutoComplete() && !isAutoFinishing) {
        e.preventDefault();
        runAutoFinish();
      }
    } else if (k === 'd') {
      e.preventDefault();
      toggleDrawMode();
    } else if (k === 't') {
      e.preventDefault();
      cycleTheme();
    } else if (k === 'm') {
      e.preventDefault();
      toggleMute();
    } else if (e.key === 'Escape') {
      clearSelection();
      clearHint();
    }
  });

  // Click empty board felt clears selection & hint
  els.boardStage.addEventListener('click', (e) => {
    if (e.target === els.boardStage || e.target === els.slotsLayer) {
      clearSelection();
      clearHint();
    }
  });

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        layout = computeLayout(width, height);
        renderAll({ instant: true });
      }
    }
  });
  resizeObserver.observe(els.boardStage);

  /* ========================================================================
     11. Boot
     ======================================================================== */

  buildSlots();
  createCardElements();
  startNewDeal(3, false);
})();
