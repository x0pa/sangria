// Sangria Landing Page — Pure ES2022 Vanilla JS (Zero Dependencies)

const STAGE_DATA = {
  velvet: {
    src: 'assets/shot-velvet.png',
    windowTitle: 'Sangria — Velvet · Draw 3',
    title: 'Velvet Bordeaux',
    alt: 'Sangria Velvet Bordeaux felt table with emerald gold-filigree card backs, Draw 3 waste pile, selected 9 of Diamonds, and green drop-glow on 10 of Spades',
    caption: 'Velvet Bordeaux felt with emerald gold-filigree card backs, Draw 3 waste fan, selected 9♦, and mint drop-glow on 10♠.',
    swatches: ['#300E1B', '#144232', '#E8C460', '#4DE69A'],
  },
  emerald: {
    src: 'assets/shot-emerald.png',
    windowTitle: 'Sangria — Emerald · Draw 1',
    title: 'Emerald Monte Carlo',
    alt: 'Sangria Emerald Monte Carlo felt table with royal crimson gold-filigree card backs and mid-game Draw 1 cascade',
    caption: 'Emerald Monte Carlo baize paired with royal crimson gold-filigree backs and lively Draw 1 mid-game cascades.',
    swatches: ['#0F3D2D', '#7B172F', '#F2C97D', '#FAF5EB'],
  },
  midnight: {
    src: 'assets/shot-midnight.png',
    windowTitle: 'Sangria — Midnight · Smart Hints',
    title: 'Midnight Sapphire',
    alt: 'Sangria Midnight sapphire felt table with navy gold-filigree card backs and active golden Hint chamfered highlight rings',
    caption: 'Midnight Sapphire felt with navy gold-filigree card backs and active chamfered golden Hint rings.',
    swatches: ['#0C2344', '#153B75', '#E8C460', '#C61D39'],
  },
  victory: {
    src: 'assets/shot-victory.png',
    windowTitle: 'Sangria — Victory Waterfall · 156 FPS',
    title: 'Victory Waterfall',
    alt: 'Sangria Velvet Victory Waterfall with bouncing cards, fading motion trails, confetti, and frosted glass VICTORY summary card',
    caption: '156 FPS Victory Waterfall with gravity-bouncing cards, fading trails, golden confetti, and frosted glass summary.',
    swatches: ['#300E1B', '#E8C460', '#2A9D6F', '#FAF5EB'],
  },
};

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let activeStage = 'velvet';

// ============================================================================
// 1. Accessible Motion Pause / Play Control (WCAG 2.2.2)
// ============================================================================

const motionToggleBtn = document.getElementById('motion-toggle');
const motionLabel = motionToggleBtn?.querySelector('.motion-label');
const windowTiltEl = document.getElementById('window-tilt');

function isMotionPaused() {
  return document.body.classList.contains('motion-paused') || reducedMotionQuery.matches;
}

if (motionToggleBtn && motionLabel) {
  motionToggleBtn.addEventListener('click', () => {
    const paused = document.body.classList.toggle('motion-paused');
    motionLabel.textContent = paused ? 'Play motion' : 'Pause motion';
    if (paused && windowTiltEl) {
      windowTiltEl.style.transform = '';
    }
  });
}

// ============================================================================
// 2. Hero Stage Switcher & Pointer-Driven 3D Perspective Tilt
// ============================================================================

const stageButtons = document.querySelectorAll('[data-stage-target]');
const stageShots = document.querySelectorAll('.stage-shot[data-stage]');
const heroWindowTitle = document.getElementById('hero-window-title');
const heroStageEl = document.getElementById('hero-stage');

function selectHeroStage(key) {
  const data = STAGE_DATA[key];
  if (!data) return;

  activeStage = key;
  document.body.dataset.heroTheme = key;

  if (heroWindowTitle) {
    heroWindowTitle.textContent = data.windowTitle;
  }

  for (const btn of stageButtons) {
    const selected = btn.dataset.stageTarget === key;
    btn.classList.toggle('is-active', selected);
    btn.setAttribute('aria-pressed', String(selected));
  }

  for (const img of stageShots) {
    img.classList.toggle('is-active', img.dataset.stage === key);
  }
}

for (const btn of stageButtons) {
  btn.addEventListener('click', () => {
    selectHeroStage(btn.dataset.stageTarget);
  });
}

if (heroStageEl && windowTiltEl && window.matchMedia('(pointer: fine)').matches) {
  let tiltRaf = 0;
  let targetRx = 0;
  let targetRy = 0;

  const applyTilt = () => {
    tiltRaf = 0;
    if (isMotionPaused()) {
      windowTiltEl.style.transform = '';
      return;
    }
    windowTiltEl.style.transform = `rotateX(${targetRx.toFixed(2)}deg) rotateY(${targetRy.toFixed(2)}deg)`;
  };

  heroStageEl.addEventListener('pointermove', (event) => {
    if (isMotionPaused()) return;
    const rect = heroStageEl.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    targetRy = nx * 7.5;
    targetRx = -ny * 6.0;
    if (!tiltRaf) {
      tiltRaf = requestAnimationFrame(applyTilt);
    }
  });

  heroStageEl.addEventListener('pointerleave', () => {
    targetRx = 0;
    targetRy = 0;
    if (tiltRaf) {
      cancelAnimationFrame(tiltRaf);
      tiltRaf = 0;
    }
    windowTiltEl.style.transform = '';
  });
}

// ============================================================================
// 3. Scroll-Driven Reveal Fallback (Only when native view() is unsupported)
// ============================================================================

if (
  !CSS.supports('(animation-timeline: view()) and (animation-range: entry)') &&
  window.matchMedia('(prefers-reduced-motion: no-preference)').matches
) {
  document.documentElement.classList.add('js-reveal-ready');
  const revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.14, rootMargin: '0px 0px -32px 0px' }
  );

  for (const el of document.querySelectorAll('.reveal-item')) {
    revealObserver.observe(el);
  }
}

// ============================================================================
// 4. Native <dialog> Top-Layer Lightbox (with Safari/Firefox Fallbacks)
// ============================================================================

const lightboxDialog = document.getElementById('lightbox-dialog');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxSwatches = document.getElementById('lightbox-swatches');
const lightboxCloseBtn = document.getElementById('lightbox-close');
const heroInspectBtn = document.getElementById('hero-inspect-btn');

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayer(element) {
  if (!element || !element.open) return;
  if (!supportsTopLayerExit()) {
    element.setAttribute('data-closing', '');
    const animations = element.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!element.hasAttribute('data-closing')) return;
    element.removeAttribute('data-closing');
  }
  element.close();
}

function openLightbox(key) {
  const data = STAGE_DATA[key];
  if (!data || !lightboxDialog) return;

  lightboxDialog.removeAttribute('data-closing');
  if (lightboxTitle) lightboxTitle.textContent = data.title;
  if (lightboxCaption) lightboxCaption.textContent = data.caption;

  if (lightboxImg) {
    lightboxImg.src = data.src;
    lightboxImg.alt = data.alt;
  }

  if (lightboxSwatches) {
    lightboxSwatches.replaceChildren();
    for (const hex of data.swatches) {
      const dot = document.createElement('span');
      dot.className = 'swatch';
      dot.style.setProperty('--swatch', hex);
      dot.setAttribute('title', hex);
      lightboxSwatches.appendChild(dot);
    }
  }

  lightboxDialog.showModal();
}

if (heroInspectBtn) {
  heroInspectBtn.addEventListener('click', () => openLightbox(activeStage));
}

for (const trigger of document.querySelectorAll('[data-lightbox-key]')) {
  trigger.addEventListener('click', () => {
    openLightbox(trigger.dataset.lightboxKey);
  });
}

if (lightboxCloseBtn && lightboxDialog) {
  lightboxCloseBtn.addEventListener('click', () => closeTopLayer(lightboxDialog));

  lightboxDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayer(lightboxDialog);
  });

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    lightboxDialog.addEventListener('click', (event) => {
      if (event.target !== lightboxDialog) return;
      const rect = lightboxDialog.getBoundingClientRect();
      const insideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!insideContent) {
        closeTopLayer(lightboxDialog);
      }
    });
  }
}

// ============================================================================
// 5. Interactive Playing Card Deck Sandbox (3D Flip & Deal Cascade)
// ============================================================================

const flipCardBtn = document.getElementById('flip-card-btn');
const dealCascadeBtn = document.getElementById('deal-cascade-btn');
const fannedHand = document.getElementById('fanned-hand');
const flipStatus = document.getElementById('flip-status');

if (flipCardBtn) {
  flipCardBtn.addEventListener('click', () => {
    const flipped = flipCardBtn.classList.toggle('is-flipped');
    flipCardBtn.setAttribute('aria-pressed', String(flipped));
    if (flipStatus) {
      flipStatus.textContent = flipped
        ? 'Ace of Spades — showing ivory front face'
        : 'Ace of Spades — showing emerald gold-filigree back';
    }
  });
}

if (dealCascadeBtn && fannedHand) {
  let cascadeTimer = 0;

  dealCascadeBtn.addEventListener('click', () => {
    if (cascadeTimer) {
      clearTimeout(cascadeTimer);
      cascadeTimer = 0;
    }

    if (isMotionPaused()) {
      fannedHand.classList.remove('is-dealing');
      if (flipStatus) {
        flipStatus.textContent = '5-card hand re-dealt cleanly (motion paused)';
      }
      return;
    }

    fannedHand.classList.add('is-dealing');
    const cards = fannedHand.querySelectorAll('.play-card');
    cards.forEach((card, idx) => {
      card.style.transitionDelay = '0ms';
      card.dataset.cardSlot = String(idx);
    });

    // Force style frame before staggering cards back into the fan
    requestAnimationFrame(() => {
      cascadeTimer = window.setTimeout(() => {
        cards.forEach((card, idx) => {
          card.style.transitionDelay = `${idx * 65}ms`;
        });
        fannedHand.classList.remove('is-dealing');
        window.setTimeout(() => {
          for (const card of cards) {
            card.style.transitionDelay = '';
          }
        }, 560);
      }, 110);
    });

    if (flipStatus) {
      flipStatus.textContent = 'Dealing spring cascade across 5 vector cards…';
    }
  });
}

// ============================================================================
// 6. Web Audio API Studio Cue Synthesizer (Strictly User-Initiated)
// ============================================================================

let audioCtx = null;
let noiseBuffer = null;
let chimeStep = 0;

const CHIME_SCALE = [
  { name: 'C5', freq: 523.25 },
  { name: 'D5', freq: 587.33 },
  { name: 'E5', freq: 659.25 },
  { name: 'G5', freq: 783.99 },
  { name: 'A5', freq: 880.0 },
  { name: 'C6', freq: 1046.5 },
  { name: 'D6', freq: 1174.66 },
  { name: 'E6', freq: 1318.51 },
];

const chimeNoteTag = document.getElementById('chime-note-tag');
const audioStatus = document.getElementById('audio-status');

function getAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return noiseBuffer;
}

function playDealRiffle(ctx) {
  const now = ctx.currentTime;
  const buf = getNoiseBuffer(ctx);
  const cardCount = 8;

  for (let i = 0; i < cardCount; i++) {
    const start = now + i * 0.036;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150 + i * 165, start);
    filter.Q.setValueAtTime(2.6, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + 0.065);
  }

  return 'Played Deal Riffle (8 staggered bandpass paper bursts)';
}

function playFeltSnap(ctx) {
  const now = ctx.currentTime;

  // Warm damped felt body thump
  const osc = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(155, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
  thumpGain.gain.setValueAtTime(0.28, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
  osc.connect(thumpGain);
  thumpGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);

  // Crisp paper transient
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(1850, now);
  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.22, now);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
  src.connect(hp);
  hp.connect(snapGain);
  snapGain.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.04);

  return 'Played Felt Snap (damped 155→52 Hz body + crisp card transient)';
}

function playHarpNote(ctx, freq, start, duration, peak = 0.2) {
  const fundamental = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  fundamental.type = 'triangle';
  fundamental.frequency.setValueAtTime(freq, start);

  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(freq * 2, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freq * 6, 7200), start);
  filter.frequency.exponentialRampToValueAtTime(freq * 1.6, start + duration);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.25, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  fundamental.connect(filter);
  overtone.connect(overtoneGain);
  overtoneGain.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  fundamental.start(start);
  overtone.start(start);
  fundamental.stop(start + duration + 0.02);
  overtone.stop(start + duration + 0.02);
}

function playFoundationChime(ctx) {
  const note = CHIME_SCALE[chimeStep];
  chimeStep = (chimeStep + 1) % CHIME_SCALE.length;
  playHarpNote(ctx, note.freq, ctx.currentTime, 0.58, 0.22);

  if (chimeNoteTag) {
    const nextNote = CHIME_SCALE[chimeStep];
    chimeNoteTag.textContent = `Next: ${nextNote.name} Pentatonic`;
  }
  return `Played Foundation Chime (${note.name} · ${note.freq.toFixed(1)} Hz)`;
}

function playVictoryFanfare(ctx) {
  const now = ctx.currentTime;
  const arpeggio = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
  arpeggio.forEach((freq, idx) => {
    const start = now + idx * 0.075;
    playHarpNote(ctx, freq, start, 0.85, idx === arpeggio.length - 1 ? 0.22 : 0.16);
  });
  return 'Played Victory Fanfare (Cmaj9 shimmering harp arpeggio)';
}

for (const pad of document.querySelectorAll('.sound-pad[data-sound]')) {
  pad.addEventListener('click', () => {
    const ctx = getAudioContext();
    let statusMessage = 'Web Audio is unavailable in this browser.';

    if (ctx) {
      const cue = pad.dataset.sound;
      if (cue === 'riffle') statusMessage = playDealRiffle(ctx);
      else if (cue === 'snap') statusMessage = playFeltSnap(ctx);
      else if (cue === 'chime') statusMessage = playFoundationChime(ctx);
      else if (cue === 'fanfare') statusMessage = playVictoryFanfare(ctx);
    }

    if (audioStatus) {
      audioStatus.textContent = statusMessage;
    }

    if (!isMotionPaused()) {
      pad.classList.remove('is-ringing');
      // Restart CSS pulse ring cleanly
      void pad.offsetWidth;
      pad.classList.add('is-ringing');
    }
  });
}

// ============================================================================
// 7. One-Click Copy Buttons for Blood Quick-Start Commands
// ============================================================================

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
  document.body.appendChild(helper);
  helper.select();
  document.execCommand('copy');
  helper.remove();
}

for (const btn of document.querySelectorAll('.copy-btn[data-copy]')) {
  let resetTimer = 0;
  btn.addEventListener('click', async () => {
    const cmd = btn.dataset.copy;
    if (!cmd) return;
    try {
      await copyText(cmd);
      btn.textContent = 'Copied!';
    } catch {
      btn.textContent = 'Copy failed';
    }
    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      btn.textContent = 'Copy';
    }, 1800);
  });
}
