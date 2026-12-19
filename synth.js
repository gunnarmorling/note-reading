// The ear exercises' piano: a handful of slightly inharmonic partials that
// decay faster the higher they are, a short noise burst for the hammer, and a
// compressor over the lot so chords do not clip. Synthesised rather than
// sampled, so nothing is downloaded.
//
// Never used while the microphone listens: the detector would hear it.

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let master = null;
/** @type {AudioBuffer | null} */
let hammer = null;

/** How far a piano string's partials sit above whole multiples. */
const INHARMONICITY = 0.0004;
const PARTIALS = 8;
const HIGHEST_HZ = 9000;

/**
 * The context, made on first use so it is made inside the gesture that
 * asked for a sound.
 * @returns {AudioContext}
 */
export function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(comp);
    comp.connect(ctx.destination);
    hammer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
    const d = hammer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

/** The audio clock, in seconds. */
export const now = () => audio().currentTime;

/**
 * One note.
 * @param {number} m MIDI note @param {number} t start, on the audio clock
 * @param {number} dur seconds until the damper @param {boolean} soft for chords
 */
export function tone(m, t, dur, soft = false) {
  const c = audio();
  const f = 440 * 2 ** ((m - 69) / 12);
  const out = c.createGain();
  out.connect(master);
  // Low notes louder, as the ear needs them to be; the decay longer too.
  const vol = 0.22 * (1 + Math.max(0, 60 - m) / 36) * (soft ? 0.7 : 1);
  const tau = Math.max(0.25, 1.1 - (m - 36) * 0.015);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(vol, t + 0.004);
  out.gain.setTargetAtTime(vol * 0.25, t + 0.004, tau);
  out.gain.setTargetAtTime(0, t + dur, 0.09);
  for (let n = 1; n <= PARTIALS; n++) {
    const fn = f * n * Math.sqrt(1 + INHARMONICITY * n * n);
    if (fn > HIGHEST_HZ) break;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = fn;
    g.gain.setValueAtTime((n === 1 ? 1 : n === 2 ? 0.55 : 0.5 / n ** 1.1) * (m < 48 && n > 1 ? 1.4 : 1), t);
    g.gain.setTargetAtTime(0, t, (tau * 1.6) / n ** 0.8);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.6);
  }
  const src = c.createBufferSource();
  const bp = c.createBiquadFilter();
  const hg = c.createGain();
  src.buffer = hammer;
  bp.type = "bandpass";
  bp.frequency.value = Math.min(6000, f * 6);
  bp.Q.value = 1.2;
  hg.gain.value = 0.05;
  src.connect(bp);
  bp.connect(hg);
  hg.connect(out);
  src.start(t);
}

/**
 * Two notes one after the other, or together.
 * @param {number} a @param {number} b @param {{harm?: boolean, gap?: number, at?: number}} o
 *   gap: seconds between the notes
 * @returns {number} when the second has finished sounding
 */
export function pair(a, b, { harm = false, gap = 0.6, at = now() + 0.06 } = {}) {
  if (harm) {
    tone(a, at, 1.6, true);
    tone(b, at, 1.6, true);
    return at + 1.8;
  }
  tone(a, at, 0.9);
  tone(b, at + 0.9 + gap, 1.2);
  return at + 2.1 + gap;
}

/** A metronome tick; the accented one higher. @param {number} t @param {boolean} accent */
export function click(t, accent) {
  const c = audio();
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = accent ? 1800 : 1200;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(accent ? 0.25 : 0.15, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 0.06);
}
