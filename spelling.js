// Note names for any spelling, German style: H for the seventh degree, B for
// H flat, and accidentals as suffixes — Cis, Es, As, Fis. notes.js names the
// naturals the drill asks for; this names everything the ear exercises need,
// which is every pitch, spelled as its key or interval calls for. Pure.

import { LETTERS } from "./notes.js";

/** Pitch class of each letter, C to H. */
export const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];

/** @param {number} m MIDI note @returns {number} 0–11 */
export const pc = (m) => ((m % 12) + 12) % 12;

/**
 * @param {number} letter 0–6, C to H (taken modulo 7)
 * @param {number} accidental -1 flat, 0 natural, 1 sharp
 * @returns {string}
 */
export function noteName(letter, accidental) {
  const l = LETTERS[((letter % 7) + 7) % 7];
  if (l === "H") return accidental === -1 ? "B" : accidental === 1 ? "His" : "H";
  if (accidental === 1) return l + "is";
  if (accidental === -1) return l === "E" ? "Es" : l === "A" ? "As" : l + "es";
  return l;
}

/**
 * The accidental a letter needs to spell a pitch: the signed distance from
 * the letter's natural, folded into -6…6. Outside -1…1 the spelling would
 * want a double accidental.
 * @param {number} letter @param {number} m MIDI note
 */
export function accidentalFor(letter, m) {
  let a = pc(m) - NATURAL_PC[((letter % 7) + 7) % 7];
  if (a > 6) a -= 12;
  if (a < -6) a += 12;
  return a;
}

/**
 * With its octave, which belongs to the letter rather than the pitch: His3 is
 * the same key as C4.
 * @param {number} letter @param {number} accidental @param {number} m MIDI note
 */
export function pitchName(letter, accidental, m) {
  return noteName(letter, accidental) + (Math.floor((m - accidental) / 12) - 1);
}

/** The everyday spelling of each pitch class: the one a keyboard is labelled with. */
const PLAIN = [[0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];

/** @param {number} m MIDI note, e.g. 63 → "Es" */
export const plainName = (m) => noteName(...PLAIN[pc(m)]);

/** @param {number} m MIDI note, e.g. 63 → "Es4" */
export const plainPitch = (m) => plainName(m) + (Math.floor(m / 12) - 1);
