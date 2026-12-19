// Name the interval: which intervals there are, the order they are added in,
// and how a question is chosen and spelled. Pure.

import { accidentalFor, pc, pitchName } from "./spelling.js";
import { pickWeighted, weights } from "./unlock.js";

/**
 * By size in semitones: the German abbreviation and name, and how many
 * letters the interval spans — which is what spelling it needs.
 * @type {Record<number, {short: string, name: string, letters: number}>}
 */
export const INTERVALS = {
  1: { short: "k2", name: "kleine Sekunde", letters: 1 },
  2: { short: "g2", name: "große Sekunde", letters: 1 },
  3: { short: "k3", name: "kleine Terz", letters: 2 },
  4: { short: "g3", name: "große Terz", letters: 2 },
  5: { short: "r4", name: "Quarte", letters: 3 },
  6: { short: "TT", name: "Tritonus", letters: 3 },
  7: { short: "r5", name: "Quinte", letters: 4 },
  8: { short: "k6", name: "kleine Sexte", letters: 5 },
  9: { short: "g6", name: "große Sexte", letters: 5 },
  10: { short: "k7", name: "kleine Septime", letters: 6 },
  11: { short: "g7", name: "große Septime", letters: 6 },
  12: { short: "r8", name: "Oktave", letters: 7 },
};

/** The order intervals are added in: the far-apart ones first. */
export const ORDER = [4, 7, 12, 5, 2, 3, 9, 1, 8, 10, 11, 6];
export const START = 3;

/** @param {number} k how many are in play @returns {number[]} by size */
export const inPlay = (k) => ORDER.slice(0, k).sort((a, b) => a - b);

/**
 * How each pitch class may be spelled as the lower or first note. Two of them
 * have two spellings, because from As or Es some intervals need a double
 * accidental and from Gis or Dis they do not.
 * @type {Record<number, [number, number][]>} letter, accidental
 */
export const ROOTS = {
  0: [[0, 0]], 1: [[0, 1], [1, -1]], 2: [[1, 0]], 3: [[1, 1], [2, -1]], 4: [[2, 0]], 5: [[3, 0]],
  6: [[3, 1], [4, -1]], 7: [[4, 0]], 8: [[4, 1], [5, -1]], 9: [[5, 0]], 10: [[6, -1]], 11: [[6, 0]],
};

/**
 * Spell two notes as the interval between them, or null if this spelling of
 * the first would need a double accidental on the second.
 * @param {number} a first MIDI note @param {number} s semitones @param {1 | -1} sign
 * @param {[number, number]} root letter and accidental of the first
 * @returns {{na: string, nb: string} | null}
 */
export function spell(a, s, sign, [letter, acc]) {
  const b = a + sign * s;
  const letter2 = letter + sign * INTERVALS[s].letters;
  const acc2 = accidentalFor(letter2, b);
  if (Math.abs(acc2) > 1) return null;
  return { na: pitchName(letter, acc, a), nb: pitchName(letter2, acc2, b) };
}

/** Directions as the setting names them. */
export const DIRECTIONS = ["up", "down", "both", "harm", "all"];

/**
 * @param {{progress: import("./unlock.js").Progress, direction: string, last: number | null,
 *   range: [number, number]}} o
 * @param {() => number} rand
 * @returns {{a: number, b: number, s: number, dir: "up" | "down" | "harm", na: string, nb: string} | null}
 */
export function question({ progress, direction, last, range }, rand = Math.random) {
  const items = inPlay(progress.k);
  const s = pickWeighted(items, weights(items, progress, ORDER[progress.k - 1], last, START), rand);
  const pick = (xs) => xs[Math.floor(rand() * xs.length)];
  const dir = direction === "all" ? pick(["up", "down", "harm"]) : direction === "both" ? pick(["up", "down"]) : direction;
  const sign = dir === "down" ? -1 : 1;
  const [lo, hi] = range;
  for (let tries = 0; tries < 50; tries++) {
    const a = (dir === "down" ? lo + s : lo) + Math.floor(rand() * (hi - lo - s + 1));
    const named = spell(a, s, sign, pick(ROOTS[pc(a)]));
    if (named) return { a, b: a + sign * s, s, dir, ...named };
  }
  return null;
}
