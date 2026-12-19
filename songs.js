// The opening notes of a song that starts with each interval, for when one is
// missed. Offsets in semitones from the first note, durations in beats, and
// a beat in seconds. Openings only: a few notes, enough to recognise.

/** @typedef {{n: string, p: number[], d: number[], b: number}} Song */

/** @type {Record<number, Song>} by semitones, ascending */
export const UP = {
  1: { n: "Jaws theme", p: [0, 1, 0, 1, 0, 1], d: [1.5, 0.5, 1.5, 0.5, 0.5, 0.5], b: 0.5 },
  2: { n: "Happy Birthday", p: [0, 0, 2, 0, 5, 4], d: [0.75, 0.25, 1, 1, 1, 2], b: 0.42 },
  3: { n: "Greensleeves", p: [0, 3, 5, 7, 8, 7, 5], d: [1, 2, 1, 1.5, 0.5, 1, 2], b: 0.3 },
  4: { n: "When the Saints Go Marching In", p: [0, 4, 5, 7], d: [1, 1, 1, 3], b: 0.4 },
  5: { n: "Here Comes the Bride", p: [0, 5, 5, 5], d: [1, 0.75, 0.25, 2], b: 0.55 },
  7: { n: "Twinkle, Twinkle, Little Star", p: [0, 0, 7, 7, 9, 9, 7], d: [1, 1, 1, 1, 1, 1, 2], b: 0.4 },
  9: { n: "My Bonnie Lies over the Ocean", p: [0, 9, 7, 5, 7, 5, 2, 0, -3], d: [1, 1.5, 0.5, 1, 1, 1, 1, 2, 1], b: 0.38 },
  12: { n: "Somewhere over the Rainbow", p: [0, 12, 11, 7, 9, 11, 12], d: [2, 2, 1, 0.5, 0.5, 1, 1], b: 0.45 },
};

/** @type {Record<number, Song>} by semitones, descending */
export const DOWN = {
  1: { n: "Für Elise", p: [0, -1, 0, -1, 0, -5, -2, -4, -7], d: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], b: 0.4 },
  2: { n: "Mary Had a Little Lamb", p: [0, -2, -4, -2, 0, 0, 0], d: [1.5, 0.5, 1, 1, 1, 1, 2], b: 0.32 },
  3: { n: "This Old Man", p: [0, -3, 0, 0, -3, 0], d: [1, 1, 2, 1, 1, 2], b: 0.35 },
  4: { n: "Beethoven’s Fifth Symphony", p: [0, 0, 0, -4, -2, -2, -2, -5], d: [0.5, 0.5, 0.5, 3, 0.5, 0.5, 0.5, 3], b: 0.32 },
  5: { n: "Eine kleine Nachtmusik", p: [0, -5, 0, -5, 0, -5, 0, 4, 7], d: [1.5, 0.5, 1.5, 0.5, 0.5, 0.5, 0.5, 0.5, 2], b: 0.3 },
  7: { n: "The Flintstones (“Flint-stones”)", p: [0, -7], d: [1, 1.5], b: 0.45 },
};

/** @param {number} s @param {boolean} down @returns {Song | undefined} */
export const songFor = (s, down) => (down ? DOWN : UP)[s];
