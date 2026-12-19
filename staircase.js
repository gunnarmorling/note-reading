// Higher or lower: the gaps, and the staircase that walks them. Pure; each
// function returns a new state.
//
// Two right in a row make the gap one step smaller, one miss makes it one
// step larger. That settles where about 71% of answers are right (√0.5 for a
// pair), and the estimate is the mean gap at the last six turning points.

/** In cents. Coarse is whole semitones and more; fine continues below one. */
export const COARSE = [1200, 1000, 800, 700, 500, 400, 300, 200, 100];
export const FINE = [85, 70, 60, 50, 42, 35, 30, 25, 20, 15, 10];
/** The gaps a fixed-gap round can be set to. */
export const FIXED = [300, 200, 100, 85, 70, 60, 50, 42, 35, 30, 25, 20, 15, 10];
/** Turning points the estimate averages. */
export const REVERSALS = 6;

/** @param {boolean} fine */
export const ladder = (fine) => (fine ? COARSE.concat(FINE) : COARSE);

/**
 * @typedef {{fine: boolean, fixed: number | null, level: number, run: number,
 *   dir: "up" | "down" | null, rev: number[], n: number, right: number,
 *   res: boolean[], minOk: number | null}} Staircase
 * @param {{fine?: boolean, level?: number, fixed?: number | null}} o
 * @returns {Staircase}
 */
export function start({ fine = false, level = 0, fixed = null } = {}) {
  return {
    fine, fixed, level: Math.max(0, Math.min(level, ladder(fine).length - 1)),
    run: 0, dir: null, rev: [], n: 0, right: 0, res: [], minOk: null,
  };
}

/** The gap now, in cents. @param {Staircase} s */
export const gap = (s) => s.fixed ?? ladder(s.fine)[s.level];

/** @param {Staircase} s @param {boolean} ok @returns {Staircase} */
export function answer(s, ok) {
  const c = gap(s);
  const next = { ...s, n: s.n + 1, right: s.right + (ok ? 1 : 0), res: [...s.res, ok],
    minOk: ok ? (s.minOk == null ? c : Math.min(s.minOk, c)) : s.minOk };
  if (s.fixed) return next;
  const last = ladder(s.fine).length - 1;
  let move = null;
  if (ok) {
    next.run = s.run + 1;
    if (next.run >= 2) {
      next.run = 0;
      if (s.level < last) {
        next.level = s.level + 1;
        move = "down";
      }
    }
  } else {
    next.run = 0;
    if (s.level > 0) next.level = s.level - 1;
    move = "up";
  }
  if (move) {
    if (s.dir && move !== s.dir) next.rev = [...s.rev, c];
    next.dir = move;
  }
  return next;
}

/**
 * The smallest gap heard reliably: the mean of the last turning points, or
 * before there are two, the smallest gap answered right.
 * @param {Staircase} s @returns {number | null}
 */
export function estimate(s) {
  if (s.rev.length >= 2) {
    const r = s.rev.slice(-REVERSALS);
    return Math.round(r.reduce((x, y) => x + y, 0) / r.length);
  }
  return s.minOk;
}

/**
 * At the smallest gap and never fell back: the limit is finer than the round
 * could measure, so the estimate is an upper bound.
 * @param {Staircase} s
 */
export function atFloor(s) {
  return !s.fixed && s.rev.length < 2 && s.level === ladder(s.fine).length - 1 && s.res.length > 0 && s.res[s.res.length - 1];
}

/**
 * Where the next round starts: two steps coarser than this one's estimate,
 * so the first answers are easy ones.
 * @param {Staircase} s
 */
export function nextStart(s) {
  const L = ladder(s.fine);
  const t = estimate(s);
  let i = L.findIndex((c) => c <= (t ?? 1200));
  if (i < 0) i = L.length - 1;
  return Math.max(0, i - 2);
}

/** After a fixed-gap round. @returns {"smaller" | "larger" | "keep"} */
export function fixedAdvice(right, n) {
  const p = right / n;
  return p >= 0.85 ? "smaller" : p < 0.65 ? "larger" : "keep";
}

/**
 * Two notes the gap apart inside the range, the first not where the last
 * question's was.
 * @param {number} c cents @param {[number, number]} range MIDI
 * @param {number | null} lastA @param {() => number} rand
 * @returns {{a: number, b: number, up: boolean, c: number}}
 */
export function pairFor(c, [lo, hi], lastA, rand = Math.random) {
  const up = rand() < 0.5;
  const st = c / 100;
  const span = hi - lo - Math.ceil(st);
  let a;
  let tries = 0;
  do {
    a = lo + Math.floor(rand() * (span + 1)) + (up ? 0 : Math.ceil(st));
  } while (a === lastA && span > 2 && ++tries < 20);
  return { a, b: a + (up ? st : -st), up, c };
}

/** A gap for reading: "1 semitone", "1.5 semitones", "42 cents". */
export function formatGap(c) {
  const [v, u] = gapParts(c);
  return `${v} ${u}`;
}

/** @returns {[string, string]} value and unit, for a figure */
export function gapParts(c) {
  if (c < 100) return [String(c), "cents"];
  return [String(c % 100 ? (c / 100).toFixed(1) : c / 100), c === 100 ? "semitone" : "semitones"];
}
