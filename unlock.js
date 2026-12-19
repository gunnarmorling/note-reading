// Which items are in play, and which comes next: shared by the interval and
// the degree exercises, which both start with three items and add one in a
// fixed order. Pure; every function returns a new record.

/** Answers looked at, and how many of them must be right, to add the next item. */
export const WINDOW = 20;
export const NEEDED = 18;

/**
 * One exercise's progress.
 * @typedef {{k: number, recent: number[], st: Record<string, number[]>,
 *   miss: Record<string, number>, conf: Record<string, number>}} Progress
 */

/** @param {number[]} recent 1 right, 0 wrong, oldest first */
export function unlocks(recent) {
  return recent.length >= WINDOW && recent.reduce((x, y) => x + y, 0) >= NEEDED;
}

/** @param {number[]} xs @param {number} v @param {number} n keep the last n */
function pushed(xs, v, n) {
  return [...xs, v].slice(-n);
}

/**
 * Record one answer. A miss weighs the item up by one and a right answer
 * down by a half, so an item that was missed comes back until it has been
 * answered twice for each miss. `unlocked` is the item just added, if this
 * answer added one.
 *
 * @param {Progress} p
 * @param {number} asked
 * @param {number} answered
 * @param {number[]} order the order items are added in
 * @returns {{progress: Progress, unlocked: number | null}}
 */
export function recordAnswer(p, asked, answered, order) {
  const ok = asked === answered;
  const st = { ...p.st, [asked]: pushed(p.st[asked] ?? [], ok ? 1 : 0, WINDOW) };
  const miss = { ...p.miss, [asked]: ok ? Math.max(0, (p.miss[asked] ?? 0) - 0.5) : Math.min(4, (p.miss[asked] ?? 0) + 1) };
  const conf = ok ? p.conf : { ...p.conf, [`${asked}>${answered}`]: (p.conf[`${asked}>${answered}`] ?? 0) + 1 };
  let recent = pushed(p.recent, ok ? 1 : 0, WINDOW);
  let k = p.k;
  let unlocked = null;
  if (unlocks(recent) && k < order.length) {
    k += 1;
    recent = [];
    unlocked = order[k - 1];
  }
  return { progress: { ...p, k, recent, st, miss, conf }, unlocked };
}

/**
 * Weight for each item in play: misses count up, the newest item counts one
 * more while it is new, and the one just asked counts half less.
 * @param {number[]} items @param {Progress} p @param {number} newest @param {number | null} last
 * @param {number} start how many items an exercise starts with
 */
export function weights(items, p, newest, last, start) {
  return items.map((s) => Math.max(0.2, 1 + (p.miss[s] ?? 0) + (s === newest && p.k > start ? 1 : 0) - (s === last ? 0.5 : 0)));
}

/** @template T @param {T[]} items @param {number[]} w @param {() => number} rand @returns {T} */
export function pickWeighted(items, w, rand = Math.random) {
  let r = rand() * w.reduce((x, y) => x + y, 0);
  for (let i = 0; i < items.length; i++) {
    r -= w[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** Whether an item is still new enough to be marked as such: fewer than ten answers. */
export function isNew(item, p, order, start) {
  return item === order[p.k - 1] && p.k > start && (p.st[item] ?? []).length < 10;
}

/** @param {number} k @returns {Progress} */
export function newProgress(k) {
  return { k, recent: [], st: {}, miss: {}, conf: {} };
}
