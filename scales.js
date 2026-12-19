// Scales: the twelve major keys in the order they are added, how each is
// spelled and fingered, and when one counts as learned. Pure.

import { accidentalFor, noteName } from "./spelling.js";

/**
 * Circle-of-fifths order, alternating sharp and flat sides, so each new key
 * adds one accidental to a key already in play.
 * @type {{letter: number, accidental: number, pc: number}[]}
 */
export const KEYS = [
  [0, 0, 0], [4, 0, 7], [3, 0, 5], [1, 0, 2], [6, -1, 10], [5, 0, 9],
  [2, -1, 3], [2, 0, 4], [5, -1, 8], [6, 0, 11], [1, -1, 1], [3, 1, 6],
].map(([letter, accidental, pc]) => ({ letter, accidental, pc }));

/** @param {number} i @returns {string} e.g. "B" for B flat major */
export const keyName = (i) => noteName(KEYS[i].letter, KEYS[i].accidental);
/** @param {number} i @returns {string} e.g. "B-Dur" */
export const keyTitle = (i) => keyName(i) + "-Dur";

/** Semitones from the tonic to each note, the octave included. */
export const STEPS = [0, 2, 4, 5, 7, 9, 11, 12];
/** Whole and half steps, ascending. */
export const PATTERN = ["W", "W", "H", "W", "W", "W", "H"];
/** Where the scales are built: C4 to C6. */
export const RANGE = [60, 84];
/** Scales in a round. */
export const ROUND = 8;
/** Keys a player starts with. */
export const START = 3;

const RH_C = [1, 2, 3, 1, 2, 3, 4, 5];
const LH_C = [5, 4, 3, 2, 1, 3, 2, 1];
const LH_FLAT = [3, 2, 1, 4, 3, 2, 1, 3];

/**
 * Ascending, one octave, as the method books give them: right hand then left,
 * per key in KEYS order. The thumb never lands on a black key.
 * @type {[number[], number[]][]}
 */
export const FINGERINGS = [
  [RH_C, LH_C],
  [RH_C, LH_C],
  [[1, 2, 3, 4, 1, 2, 3, 4], LH_C],
  [RH_C, LH_C],
  [[4, 1, 2, 3, 1, 2, 3, 4], LH_FLAT],
  [RH_C, LH_C],
  [[3, 1, 2, 3, 4, 1, 2, 3], LH_FLAT],
  [RH_C, LH_C],
  [[3, 4, 1, 2, 3, 1, 2, 3], LH_FLAT],
  [RH_C, [4, 3, 2, 1, 4, 3, 2, 1]],
  [[2, 3, 1, 2, 3, 4, 1, 2], LH_FLAT],
  [[2, 3, 4, 1, 2, 3, 1, 2], [4, 3, 2, 1, 3, 2, 1, 4]],
];

/**
 * @param {number} i key @param {"up" | "down"} dir @param {"right" | "left"} hand
 * @returns {{i: number, dir: "up" | "down", name: string, notes: number[], names: string[], fingers: number[]}}
 */
export function build(i, dir, hand) {
  const { letter, pc } = KEYS[i];
  const notes = STEPS.map((x) => RANGE[0] + pc + x);
  const names = notes.map((m, j) => noteName(letter + j, accidentalFor(letter + j, m)));
  const fingers = FINGERINGS[i][hand === "left" ? 1 : 0].slice();
  if (dir === "down") {
    notes.reverse();
    names.reverse();
    fingers.reverse();
  }
  return { i, dir, name: keyName(i), notes, names, fingers };
}

/** @param {"up" | "down"} dir */
export const patternFor = (dir) => (dir === "down" ? PATTERN.slice().reverse() : PATTERN);

/** Help levels, most first. */
export const HELP = ["marks", "pattern", "none"];
export const HELP_NAMES = { marks: "Step marks", pattern: "Pattern only", none: "None" };
const HELP_NEXT = { marks: "pattern", pattern: "none" };

/**
 * One try at a key: mistakes, seconds, and the help it was built with.
 * @typedef {{m: number, s: number, h?: string}} Try
 */

/** Tries that count toward secure, and how fast they must be. */
export const SECURE_TRIES = 3;
export const SECURE_SECONDS = 15;

/**
 * The last three tries made without step marks had no mistake and took 15
 * seconds or less. Tries with marks do not count: the marks show the answer.
 * @param {Try[] | undefined} tries
 */
export function secure(tries) {
  const a = (tries ?? []).filter((r) => r.h !== "marks");
  return a.length >= SECURE_TRIES && a.slice(-SECURE_TRIES).every((r) => r.m === 0 && r.s <= SECURE_SECONDS);
}

/**
 * Three in a row without a mistake at the current help level: suggest the
 * next level down, if there is one.
 * @param {Try[]} tries @param {string} help @returns {string | null}
 */
export function suggestHelp(tries, help) {
  const same = tries.filter((r) => (r.h ?? "none") === help).slice(-3);
  return HELP_NEXT[help] && same.length === 3 && same.every((r) => r.m === 0) ? HELP_NEXT[help] : null;
}

/** Every key in play is secure, so the next can be added. */
export function allSecure(k, st) {
  for (let i = 0; i < k; i++) if (!secure(st[i])) return false;
  return true;
}

/**
 * Which key next: insecure keys, keys last built with a mistake and the
 * newest key come up more often; the key just asked much less.
 * @param {number} k @param {Record<number, Try[]>} st @param {number | null} last @param {() => number} rand
 */
export function pickKey(k, st, last, rand = Math.random) {
  const w = [];
  for (let i = 0; i < k; i++) {
    const a = st[i] ?? [];
    const l = a[a.length - 1];
    w.push((1 + (secure(a) ? 0 : 1) + (l && l.m > 0 ? 1 : 0) + (i === k - 1 && k > START ? 1 : 0)) * (last === i && k > 1 ? 0.3 : 1));
  }
  let r = rand() * w.reduce((x, y) => x + y, 0);
  for (let i = 0; i < k; i++) {
    r -= w[i];
    if (r <= 0) return i;
  }
  return k - 1;
}
