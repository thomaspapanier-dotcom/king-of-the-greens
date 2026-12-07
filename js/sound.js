// The eagle call: the recording in assets/eagle.wav (a hawk scream, as heard in films).
// WAV so every phone can play it. If it can't load, a synthesized scream stands in.

let ctx = null;
let call = null; // decoded recording
let loading = null;

const CALL_URL = new URL('../assets/eagle.wav', import.meta.url);
// One card dealt onto the felt (Cards Collected), soft like turning a page: made by tools/make_card_deal_sound.py.
const DEAL_URL = new URL('../assets/card-deal.wav', import.meta.url);
let dealBuf = null;
let dealLoading = null;
// Claps when a set is submitted (Tommy's clips, as given): one at -1 or better, the other at Even.
const CLAPS = { under: new URL('../assets/clap.mp3', import.meta.url), even: new URL('../assets/clap-even.mp3', import.meta.url) };
const clapLoading = {};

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
  const LOUD = [0.62, 0.52, 0.66, 0.55, 0.58];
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

function loadClap(kind) {
  if (!ctx) return Promise.resolve(null);
  if (!clapLoading[kind]) {
    clapLoading[kind] = fetch(CLAPS[kind])
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .catch(() => null);
  }
  return clapLoading[kind];
}

/** A clap for a submitted set: kind 'under' (-1 or better) or 'even'. */
export async function playClap(kind) {
  unlockAudio();
  if (!ctx || !CLAPS[kind]) return;
  const buf = await loadClap(kind);
  if (!buf) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
  } catch {
    /* no sound */
  }
}

/** Phones only allow sound after a tap, so unlock audio on the first tap anywhere. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      loadCall();
      loadDeal();
      loadClap('under');
      loadClap('even');
    }
    if (ctx.state === 'suspended') ctx.resume();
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
