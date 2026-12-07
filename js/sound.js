// The eagle call: the recording in assets/eagle.wav (a hawk scream, as heard in films).
// WAV so every phone can play it. If it can't load, a synthesized scream stands in.

let ctx = null;
let call = null; // decoded recording
let loading = null;

const CALL_URL = new URL('../assets/eagle.wav', import.meta.url);
// One card dealt onto the felt (Cards Collected): Tommy's clip, as given. Its snap is 70 ms in.
const DEAL_URL = new URL('../assets/card-deal.mp3', import.meta.url);
export const DEAL_SNAP_MS = 70;
let dealBuf = null;
let dealLoading = null;
// Tommy's clip, as given: the flip of a card in Cards Collected.
const CLIPS = {
  flip: new URL('../assets/card-flip.mp3', import.meta.url),
  // Opening Conquests: "Royal fanfare with a synth" (Pixabay / Freesound community, free for commercial use),
  // cut to its first 3.5 s. Its big hits land at 1.6 s and 2.0 s and the final chord at 2.4 s.
  fanfare: new URL('../assets/fanfare.mp3', import.meta.url),
  // Opening K.O.G. Ranked: "Cinematic hit door" (Pixabay / soundreality, free for commercial use), cut to the 2.5 s
  // from just before its hit, so it lands on the tap and rings out as the menu opens.
  rankedHit: new URL('../assets/ranked-hit.mp3', import.meta.url),
  // Opening the app: Tommy's pick, "Dungeon sound effect" (Pixabay, free for commercial use), cut to its first 10 s.
  opening: new URL('../assets/opening.mp3', import.meta.url),
};
// The opening sound sits under the splash at background level, then fades out by 10 s.
const OPEN_VOL = 0.55, OPEN_HOLD = 6, OPEN_END = 10;
let openGain = null;
let openDone = false;
let menuGain = null;
const clipLoading = {};

function loadCall() {
  if (!ctx) return Promise.resolve(null);
  if (!loading) {
    loading = fetch(CALL_URL)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .then((buf) => (call = buf))
      .catch(() => null);
  }
  return loading;
}

function loadDeal() {
  if (!ctx) return Promise.resolve(null);
  if (!dealLoading) {
    dealLoading = fetch(DEAL_URL)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .then((buf) => (dealBuf = buf))
      .catch(() => null);
  }
  return dealLoading;
}

/**
 * Card-dealing sounds, one per card, `delays` milliseconds from now. Each is a touch higher or lower and
 * louder or softer than the last so a run of four doesn't sound mechanical. A sound that would come too
 * late (the recording still loading) is skipped rather than played out of step with its card.
 */
export async function playDeals(delays) {
  unlockAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const buf = dealBuf || (await loadDeal());
  if (!buf) return;
  const now = ctx.currentTime;
  const PITCH = [1, 0.95, 1.04, 0.97, 1.02];
  const LOUD = [0.95, 0.84, 1, 0.88, 0.92];
  delays.forEach((ms, i) => {
    const when = t0 + ms / 1000;
    if (when < now - 0.04) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = PITCH[i % PITCH.length] * (0.985 + Math.random() * 0.03);
      const gain = ctx.createGain();
      gain.gain.value = LOUD[i % LOUD.length] * (0.94 + Math.random() * 0.12);
      src.connect(gain).connect(ctx.destination);
      src.start(Math.max(when, now));
    } catch {
      /* no sound: the cards still deal */
    }
  });
}

function loadClip(kind) {
  if (!ctx) return Promise.resolve(null);
  if (!clipLoading[kind]) {
    clipLoading[kind] = fetch(CLIPS[kind])
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .catch(() => null);
  }
  return clipLoading[kind];
}

async function playClip(kind, rate = 1) {
  unlockAudio();
  if (!ctx || !CLIPS[kind]) return;
  const buf = await loadClip(kind);
  if (!buf) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    src.connect(ctx.destination);
    src.start();
  } catch {
    /* no sound */
  }
}

/** A menu's opening sound ('fanfare' for Conquests, 'rankedHit' for Ranked), fading out over its last `fade` seconds
 *  so the cut doesn't show. `at` (a performance.now() time) starts it later, on the dot even if the file is still
 *  loading; a skip before then (fadeMenuSound) keeps it from playing at all. */
let menuId = 0;
/** How far into ranked-hit.mp3 its boom lands. */
export const RANKED_BOOM_MS = 170;
export async function playMenuSound(kind, fade = 0.5, at = performance.now()) {
  unlockAudio();
  if (!ctx) return;
  quietOpening();
  const id = ++menuId;
  const buf = await loadClip(kind);
  if (!buf || id !== menuId) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + Math.max(0, at - performance.now()) / 1000;
    const end = t0 + buf.duration;
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.setValueAtTime(0.9, end - fade);
    gain.gain.linearRampToValueAtTime(0.0001, end);
    src.connect(gain).connect(ctx.destination);
    src.start(t0);
    menuGain = gain;
  } catch {
    /* no sound */
  }
}
/** Skipped a menu's opening: let its sound die away quickly. */
export function fadeMenuSound() {
  menuId++; // one still loading won't start
  if (!ctx || !menuGain) return;
  const g = menuGain.gain;
  const t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(0.0001, t + 0.3);
  menuGain = null;
}

/** The app's opening sound, timed from when the app loaded. Phones don't allow sound before the first tap, so where
 *  it can't start right away it joins at that tap, picking up where it would be by then (a moment of fade-in so it
 *  doesn't jump in), or not at all once it would have finished. */
export async function playOpening() {
  const loaded = performance.now();
  unlockAudio();
  if (!ctx) return;
  const buf = await loadClip('opening');
  if (!buf) return;
  const start = (fromTop) => {
    const late = fromTop ? 0 : (performance.now() - loaded) / 1000;
    if (openDone || late > OPEN_END - 0.5) return;
    openDone = true;
    const level = (t) => (t < OPEN_HOLD ? OPEN_VOL : OPEN_VOL * Math.max(0, (OPEN_END - t) / (OPEN_END - OPEN_HOLD)));
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const g = gain.gain;
      if (late < 0.1) g.setValueAtTime(OPEN_VOL, now);
      else { g.setValueAtTime(0.0001, now); g.linearRampToValueAtTime(level(late + 0.3), now + 0.3); }
      if (late + 0.3 < OPEN_HOLD) g.setValueAtTime(OPEN_VOL, now + OPEN_HOLD - late);
      g.linearRampToValueAtTime(0.0001, now + OPEN_END - late);
      src.connect(gain).connect(ctx.destination);
      src.start(now, late);
      openGain = gain;
    } catch {
      /* no sound */
    }
  };
  if (ctx.state === 'running') return start(true); // allowed right away: from the top, once it has loaded
  const wake = () => {
    if (ctx.state !== 'running') return;
    ctx.removeEventListener('statechange', wake);
    start(false);
  };
  ctx.addEventListener('statechange', wake);
}
/** A menu's own sound is about to play: the opening sound gives way (or won't start at all). */
function quietOpening() {
  openDone = true;
  if (!openGain) return;
  const g = openGain.gain;
  const t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(0.0001, t + 0.4);
  openGain = null;
}

/** A card flipping over (or back), a touch higher or lower each time so repeats don't sound identical. */
export const playFlip = () => playClip('flip', 0.96 + Math.random() * 0.08);

/** Phones only allow sound after a tap, so unlock audio on the first tap anywhere. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      loadCall();
      loadDeal();
      Object.keys(CLIPS).forEach(loadClip);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}

export async function playHawk() {
  unlockAudio();
  if (!ctx) return;
  await loadCall();
  if (call) {
    const src = ctx.createBufferSource();
    src.buffer = call;
    src.connect(ctx.destination);
    src.start();
    return;
  }
  synthHawk();
}

/** Backup: a high, raspy scream that rises sharply then falls away. */
function synthHawk() {
  const t0 = ctx.currentTime + 0.03;
  const dur = 1.7;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.exponentialRampToValueAtTime(0.32, t0 + 0.07);
  master.gain.setValueAtTime(0.32, t0 + 0.75);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  master.connect(ctx.destination);

  // Shape the tone like a beak and throat: a moving resonance.
  const throat = ctx.createBiquadFilter();
  throat.type = 'bandpass';
  throat.Q.value = 3.5;
  throat.frequency.setValueAtTime(3300, t0);
  throat.frequency.exponentialRampToValueAtTime(2100, t0 + dur);
  throat.connect(master);

  // Two slightly detuned voices: "kee" rising, then "eeee-arr" falling.
  for (const detune of [0, 23]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(2500 + detune, t0);
    o.frequency.exponentialRampToValueAtTime(3200 + detune, t0 + 0.16);
    o.frequency.exponentialRampToValueAtTime(2600 + detune, t0 + 0.7);
    o.frequency.exponentialRampToValueAtTime(1750 + detune, t0 + dur);
    // Fast wobble gives the scream its rasp.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 42 + detune / 4;
    const depth = ctx.createGain();
    depth.gain.value = 110;
    wobble.connect(depth);
    depth.connect(o.frequency);
    o.connect(throat);
    o.start(t0);
    o.stop(t0 + dur);
    wobble.start(t0);
    wobble.stop(t0 + dur);
  }

  // A breath of noise on top.
  const frames = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const air = ctx.createGain();
  air.gain.value = 0.22;
  noise.connect(air);
  air.connect(throat);
  noise.start(t0);
  noise.stop(t0 + dur);
}
