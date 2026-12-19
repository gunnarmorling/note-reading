// Scale degrees: chords set a key, one note plays, and the answer is its
// degree. What is asked, how the key is set, and where each degree resolves.
// Pure.

import { KEYS, STEPS } from "./scales.js";
import { pickWeighted, weights } from "./unlock.js";

/** The order degrees are added in: the tonic chord first. */
export const ORDER = [1, 3, 5, 2, 7, 4, 6];
export const START = 3;
export const SOLFEGE = ["", "do", "re", "mi", "fa", "sol", "la", "ti"];

/** How each degree sounds against the key, said when it is missed. */
export const FEEL = {
  1: "settled, like home: nothing pulls",
  2: "restless, it wants to step down to 1",
  3: "stable and bright, part of the home chord",
  4: "leaning, it wants to fall to 3",
  5: "stable but open, part of the home chord",
  6: "soft, a little sad; it falls to 5 or climbs through 7 to 1",
  7: "tense, it pulls hard up to 1",
};

/** @param {number} k @returns {number[]} in scale order */
export const inPlay = (k) => ORDER.slice(0, k).sort((a, b) => a - b);

/**
 * The tonic as a MIDI note, kept between Fis3 and F4 so the scale above it
 * stays on the keyboard drawn.
 * @param {number} key index into KEYS
 */
export function tonic(key) {
  const p = KEYS[key].pc;
  return p <= 5 ? 60 + p : 48 + p;
}

/** @param {number} key @returns {number[]} the eight notes from the tonic up */
export const scaleOf = (key) => STEPS.map((x) => tonic(key) + x);

/**
 * I–IV–V–I with the root in the bass and the right hand moving as little as
 * it can, or the tonic chord alone.
 * @param {number} t tonic @param {boolean} full @returns {number[][]}
 */
export function cadence(t, full) {
  const I = [t - 12, t, t + 4, t + 7];
  return full ? [I, [t - 7, t, t + 5, t + 9], [t - 5, t - 1, t + 2, t + 7], I] : [I];
}

/**
 * The steps from a degree to the nearest tonic, as semitones above the lower
 * tonic: 2, 3 and 4 go down to 1, 5, 6 and 7 up to the 1 above. The tonic
 * itself goes nowhere.
 * @param {number} d @param {boolean} up whether the 1 was the upper one
 */
export function resolution(d, up = false) {
  const r = [];
  if (up || d === 1) return r;
  const i = d - 1;
  if (i <= 3) for (let j = i - 1; j >= 0; j--) r.push(STEPS[j]);
  else for (let j = i + 1; j <= 7; j++) r.push(STEPS[j]);
  return r;
}

/** Key settings: always C, a new key each round, a new key each question. */
export const KEY_MODES = ["C", "round", "q"];

/** @param {string} mode @param {number | null} prev @param {() => number} rand */
export function pickKey(mode, prev, rand = Math.random) {
  if (mode === "C") return 0;
  let k;
  do k = Math.floor(rand() * KEYS.length);
  while (k === prev);
  return k;
}

/**
 * @param {{progress: import("./unlock.js").Progress, last: number | null, key: number}} o
 * @param {() => number} rand
 * @returns {{d: number, key: number, t: number, up: boolean, m: number}}
 */
export function question({ progress, last, key }, rand = Math.random) {
  const items = inPlay(progress.k);
  const d = pickWeighted(items, weights(items, progress, ORDER[progress.k - 1], last, START), rand);
  const t = tonic(key);
  const up = d === 1 && rand() < 0.5;
  return { d, key, t, up, m: t + (up ? 12 : STEPS[d - 1]) };
}
