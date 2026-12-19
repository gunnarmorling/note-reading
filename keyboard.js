// The ear exercises' keyboard: an SVG strip of keys over a range, with the
// marks each exercise puts on it. Built with createElementNS like staff.js,
// so it draws outside a browser too.

import { plainName, plainPitch, pc } from "./spelling.js";

const SVG = "http://www.w3.org/2000/svg";
const W = 24;
const H = 120;
const BW = 14;
const BH = 76;

/** @param {number} m */
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(pc(m));

/**
 * @typedef {{a?: number | null, b?: number | null, cur?: number | null, lit?: number[],
 *   bad?: number | null, fingers?: Record<number, number>, tags?: Record<number, string>,
 *   names?: boolean}} Marks
 *   a, b: the two notes of a question, numbered 1 and 2; cur: the note
 *   sounding now; lit: a set of notes, such as a scale; bad: a wrong key;
 *   tags: a short label above a key; names: every white key named, not just C.
 */

/** @param {string} tag @param {Record<string, string | number>} attrs */
function node(tag, attrs) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/**
 * Draw the keys from lo to hi (both white) into svg. Notes outside the range
 * are left out without complaint: a song can wander off the keyboard.
 * @param {SVGElement} svg @param {[number, number]} range @param {Marks} o
 */
export function draw(svg, [lo, hi], o = {}) {
  const pos = {};
  const whites = [];
  let x = 0;
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) {
    pos[m] = x;
    whites.push(m);
    x += W;
  }
  for (let m = lo; m <= hi; m++) if (isBlack(m)) pos[m] = pos[m - 1] + W - BW / 2;
  const lit = new Set(o.lit ?? []);
  const mark = (m) =>
    m === o.bad ? " is-bad" : m === o.cur ? " is-b" : lit.has(m) ? " is-a"
      : o.a == null ? "" : m === o.a ? " is-a" : m === o.b ? " is-b" : "";
  const out = [];
  for (const m of whites) {
    out.push(node("rect", { class: "kb-white" + mark(m), "data-m": m, x: pos[m], y: 0, width: W, height: H, rx: 3 }));
    if (pc(m) === 0 || o.names) {
      const t = node("text", { class: "kb-label", x: pos[m] + W / 2, y: H - 8 });
      t.textContent = pc(m) === 0 ? plainPitch(m) : plainName(m);
      out.push(t);
    }
  }
  for (let m = lo; m <= hi; m++) if (isBlack(m)) {
    out.push(node("rect", { class: "kb-black" + mark(m), "data-m": m, x: pos[m], y: 0, width: BW, height: BH, rx: 2 }));
  }
  const centre = (m, wy, by) => ({ cx: pos[m] + (isBlack(m) ? BW : W) / 2, cy: isBlack(m) ? by : wy });
  const circled = (m, cls, label, wy, by, r) => {
    if (pos[m] == null) return;
    const { cx, cy } = centre(m, wy, by);
    out.push(node("circle", { class: cls, cx, cy, r }));
    const t = node("text", { class: cls + "-text" + (String(label).length > 1 ? " is-small" : ""), x: cx, y: cy + 4 });
    t.textContent = String(label);
    out.push(t);
  };
  if (o.a != null) {
    circled(o.a, "kb-badge", 1, H - 30, BH - 14, 9);
    if (o.b != null && o.b !== o.a) circled(o.b, "kb-badge", 2, H - 30, BH - 14, 9);
  }
  for (const [k, v] of Object.entries(o.tags ?? {})) circled(Number(k), "kb-tag", v, H - 52, BH - 34, 9);
  for (const [k, v] of Object.entries(o.fingers ?? {})) circled(Number(k), "kb-finger", v, H - 26, BH - 12, 8);
  svg.setAttribute("viewBox", `0 0 ${x} ${H}`);
  svg.replaceChildren(...out);
}
