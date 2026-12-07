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
};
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

/** A card flipping over (or back), a touch higher or lower each time so repeats don't sound identical. */
export const playFlip = () => playClip('flip', 0.96 + Math.random() * 0.08);

/* Background music: the lofi songs Tommy picked (Pixabay, free for commercial use), in a new random order each time
   the app opens, quietly under everything else. Each song streams through one <audio> element, routed through the
   sound system so its volume can be turned down on iPhones too (they ignore an element's own volume). */
const MUSIC = [
  'lofi-background-music', // dailyvibe
  'lofi-restaurant', // Alex Morgan
  'lofi-late-night-stacks', // Ornave
  'lofi-study-rainy-night', // Alex Morgan
  'lofi-vinyl-teapot', // Ornave
  'lofi-coffee-shop', // Alex Morgan
  'lofi-beat', // ZephiraMusic
  'lofi-relaxing', // VelarioMusic
  'lofi-midnight-club', // Alex Morgan
  'lofi-sentimental-jazzy-love', // Sonican
].map((n) => new URL(`../assets/music/${n}.mp3`, import.meta.url).href);
// The volume bar (hold the speaker button) runs 0–1; full is a gain of 0.4, and the usual quarter is 0.1.
const MUSIC_MAX = 0.4;
let musicLevel = 0.25;
let music = null; // { el, gain, order, at, misses, primed, loud }
let musicWanted = false; // the opening screen is done
let musicMuted = false;

function musicVol(v, ramp = 0) {
  if (!music) return;
  if (!music.gain) {
    music.el.volume = v;
    return;
  }
  const g = music.gain.gain;
  const t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(ramp ? g.value : v, t);
  if (ramp) g.linearRampToValueAtTime(v, t + ramp);
}

function ensureMusic() {
  if (music) return music;
  const el = new Audio();
  el.preload = 'auto';
  const order = MUSIC.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  music = { el, gain: null, order, at: 0, misses: 0, primed: false, loud: false };
  if (ctx && ctx.createMediaElementSource) {
    try {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
      music.gain = gain;
    } catch {
      /* plain volume instead */
    }
  }
  if (!music.gain) el.volume = 0;
  el.addEventListener('ended', nextSong);
  el.addEventListener('error', () => { if (++music.misses < MUSIC.length) nextSong(); }); // a song that won't load is skipped
  el.addEventListener('playing', () => { music.misses = 0; });
  el.src = MUSIC[order[0]];
  return music;
}

function nextSong() {
  music.at = (music.at + 1) % music.order.length;
  music.el.src = MUSIC[music.order[music.at]];
  if (musicWanted && !musicMuted && !document.hidden) music.el.play().catch(() => {});
}

function playMusic(fade) {
  if (!musicWanted || musicMuted || document.hidden) return;
  ensureMusic();
  const loud = () => {
    music.loud = true;
    musicVol(musicLevel * MUSIC_MAX, fade);
  };
  if (!music.el.paused) { // already going (silently, if a tap let it start early): bring it up
    if (!music.loud) loud();
    return;
  }
  quietMusic();
  music.el.play().then(() => { if (musicWanted && !musicMuted && !music.loud) loud(); }).catch(() => {});
}

function quietMusic() {
  music.loud = false;
  musicVol(0);
}

/** The opening screen is done: start the music (where sound isn't allowed yet, it starts at the first tap). */
export function startMusic(muted, level = musicLevel) {
  musicMuted = muted;
  musicLevel = level;
  if (musicWanted) return;
  musicWanted = true;
  unlockAudio(); // starts it, fading in
}

/** The volume bar: 0–1, heard at once (with a moment's smoothing so a drag doesn't crackle). */
export function setMusicVolume(level) {
  musicLevel = Math.min(1, Math.max(0, level));
  if (music && music.loud) musicVol(musicLevel * MUSIC_MAX, 0.05);
}

/** The speaker button: off stops the music at once; on brings it back in where it left off. */
export function setMusicMuted(muted) {
  musicMuted = muted;
  if (muted) {
    if (music) {
      quietMusic();
      music.el.pause();
    }
    return;
  }
  unlockAudio();
}

// Leaving the app (another app, the lock screen) pauses the music; coming back picks it up again.
document.addEventListener('visibilitychange', () => {
  if (!music) return;
  if (document.hidden) {
    quietMusic();
    music.el.pause();
  } else playMusic(1);
});

/** Phones only allow sound after a tap, so unlock audio on the first tap anywhere. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      // Our sounds mix with whatever else is playing (the player's own music keeps going) and follow the silent switch.
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      ctx = new AC();
      loadCall();
      loadDeal();
      Object.keys(CLIPS).forEach(loadClip);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {
    ctx = null;
    return;
  }
  // The music: start it if it's due, or (a tap before the opening screen ends) let this tap allow it to start later.
  if (musicWanted) playMusic(2);
  else if (!musicMuted && navigator.userActivation?.isActive !== false) {
    const m = ensureMusic();
    if (!m.primed) {
      m.primed = true;
      m.el.play().then(() => { if (!musicWanted || musicMuted) m.el.pause(); }).catch(() => { m.primed = false; });
    }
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
