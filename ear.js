// The ear-training page: four exercises over one keyboard — higher or lower,
// intervals, scale degrees and scales — with a practice timer and a record of
// past days. What is asked and how it is judged lives in the pure modules;
// this is the round in progress, the controls, and the painting.

import * as synth from "./synth.js";
import { draw } from "./keyboard.js";
import * as stair from "./staircase.js";
import * as iv from "./intervals.js";
import * as dg from "./degrees.js";
import * as sc from "./scales.js";
import { songFor } from "./songs.js";
import { isNew, recordAnswer } from "./unlock.js";
import { plainPitch } from "./spelling.js";
import * as store from "./storage.js";

const $ = (id) => {
  const e = document.getElementById(id);
  if (!e) throw new Error("ear.html has no #" + id);
  return e;
};

/**
 * An element with properties and children. Strings become spans, so a
 * verdict can be built from parts without innerHTML.
 * @param {string} tag @param {Record<string, any>} props @param {...any} kids
 */
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    e.append(typeof kid === "string" ? span(kid) : kid);
  }
  return e;
}
const span = (text, cls) => {
  const s = document.createElement("span");
  if (cls) s.className = cls;
  s.textContent = text;
  return s;
};
/** A line of the verdict: on its own row. */
const line = (...kids) => el("span", { class: "verdict-line" }, ...kids);

let E = store.loadEar();
const save = () => store.saveEar(E);
const view = () => E.settings.view;
const today = () => dayKey(new Date());
const dayKey = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const range = () => store.EAR_RANGES[E.settings.range];
const gapS = () => E.settings.gapMs / 1000;
const DG_RANGE = [48, 79];
const ivName = (s) => iv.INTERVALS[s].name;
const dgLabel = (d) => d + " (" + dg.SOLFEGE[d] + ")";
const stepLabel = (p) => (p === "W" ? "GT" : "HT");
const stepWord = (p) => (p === "W" ? "Ganzton" : "Halbton");

// --- timing and the keyboard -------------------------------------------------

/** @type {number[]} */
let animations = [];
const stopAnim = () => {
  for (const t of animations) clearTimeout(t);
  animations = [];
};
/** Run fn when the audio clock reaches t. */
const at = (t, fn) => animations.push(setTimeout(fn, Math.max(0, (t - synth.now()) * 1000)));

function kbRange() {
  return view() === "sc" ? sc.RANGE : view() === "dg" ? DG_RANGE : range();
}
/** @param {import("./keyboard.js").Marks} o */
const keys = (o = {}) => draw($("keys"), kbRange(), o);

/** The two notes, the first lit when it sounds and both when the second does. */
function showPair(a, b, harm, t) {
  if (harm) return at(t, () => keys({ a, b }));
  at(t, () => keys({ cur: a }));
  at(t + 0.9 + gapS(), () => keys({ a, b }));
}

// --- practice time -----------------------------------------------------------

let lastAct = 0;
let goalShown = false;
const act = () => {
  lastAct = Date.now();
};
/** Counted while you are playing or answering, and for 30 seconds after. */
function tick() {
  if (document.hidden || Date.now() - lastAct > 30000) return;
  const d = today();
  const before = E.time[d] ?? 0;
  E.time[d] = before + 1;
  const days = Object.keys(E.time).sort();
  if (days.length > 90) delete E.time[days[0]];
  if (E.time[d] % 10 === 0) save();
  const g = E.settings.goal * 60;
  if (before < g && E.time[d] >= g && !goalShown) {
    goalShown = true;
    $("verdict").append(line(span(E.settings.goal + " minutes done for today.", "is-good")));
  }
  paintTimer();
}
function paintTimer() {
  const s = E.time[today()] ?? 0;
  const g = E.settings.goal * 60;
  $("timer").textContent = mmss(s) + " of " + mmss(g) + " today";
  $("timer-fill").style.width = Math.min(100, (100 * s) / g) + "%";
}

// --- higher or lower ---------------------------------------------------------

let S;
function holNew() {
  const fixed = E.settings.mode === "fixed" ? E.settings.fixedC : null;
  S = { st: stair.start({ fine: E.settings.fine, level: E.startLevel, fixed }), q: null, phase: "idle", last: null, done: false };
}
function holPrimary() {
  synth.audio();
  act();
  if (S.done) holNew();
  if (S.phase === "asked") return void synth.pair(S.q.a, S.q.b, { gap: gapS() });
  S.q = stair.pairFor(stair.gap(S.st), range(), S.q?.a ?? null);
  S.phase = "asked";
  S.last = null;
  paint();
  synth.pair(S.q.a, S.q.b, { gap: gapS() });
}
function holAnswer(up) {
  if (S.phase !== "asked") return;
  act();
  const ok = up === S.q.up;
  S.st = stair.answer(S.st, ok);
  S.phase = "shown";
  S.last = { up, ok };
  if (S.st.n >= E.settings.len) {
    S.done = true;
    const st = S.st;
    const acc = Math.round((100 * st.right) / st.n);
    if (st.fixed) E.hist.push({ d: today(), mode: "fixed", c: st.fixed, right: st.right, n: st.n, acc });
    else {
      const t = stair.estimate(st);
      if (t != null) E.hist.push({ d: today(), t, acc, n: st.n, fine: st.fine, floor: stair.atFloor(st) });
      E.startLevel = stair.nextStart(st);
    }
    trim();
  }
  save();
  paint();
}
function holDescribe(q) {
  const dir = q.up ? "higher" : "lower";
  if (q.c % 100 === 0) {
    const s = q.c / 100;
    return "It went " + dir + " by " + (iv.INTERVALS[s] ? "a " + ivName(s) : s + " semitones") + ": " + plainPitch(q.a) + " to " + plainPitch(q.b) + ".";
  }
  return "It went " + dir + " by " + q.c + " cents, from " + plainPitch(q.a) + " to slightly " + (q.up ? "above " : "below ") + plainPitch(q.a) + ".";
}
function paintHol() {
  const asked = S.phase === "asked";
  const shown = S.phase === "shown" && S.q;
  keys(shown ? { a: S.q.a, b: Math.round(S.q.b) } : {});
  const [lo, hi] = $("answers").children;
  for (const b of [lo, hi]) {
    b.disabled = !asked;
    b.classList.remove("is-right", "is-wrong");
  }
  if (shown) {
    (S.q.up ? hi : lo).classList.add("is-right");
    if (!S.last.ok) (S.q.up ? lo : hi).classList.add("is-wrong");
  }
  setActions([S.done ? "New round" : asked ? "Replay" : shown ? "Next" : "Play"]);
  const st = S.st;
  if (S.phase === "idle") say("Press Play to hear the first pair. Tap any key to hear that note.");
  else if (asked) say((st.fixed ? "Fixed gap: " : "Gap: ") + stair.formatGap(S.q.c) + ". Higher or lower?");
  else {
    const out = [line(S.last.ok ? span("Right. ", "is-good") : span("Not this time. ", "is-bad"), holDescribe(S.q), " Tap the keys to hear them again.")];
    if (S.done && st.fixed) {
      const adv = stair.fixedAdvice(st.right, st.n);
      out.push(line("Round over: " + st.right + " of " + st.n + " right at " + stair.formatGap(st.fixed) + ". " +
        (adv === "smaller" ? "Try a smaller gap next." : adv === "larger" ? "Try a larger gap next." : "Good level to keep practising at.")));
    } else if (S.done) {
      const t = stair.estimate(st);
      out.push(line("Round over: " + st.right + " of " + st.n + " right" + (stair.atFloor(st)
        ? ". You reached the smallest gap, " + stair.formatGap(stair.gap(st)) + ", without falling back, so your limit is finer than this round can measure." +
          (st.fine ? "" : " Set Finest to 10 cents to find it.")
        : t != null ? ", you hear about " + stair.formatGap(t) + " reliably." : ".")));
    }
    say(out);
  }
  dots(st.res, st.n, E.settings.len, S.done, S.phase);
  const gp = stair.gapParts(stair.gap(st));
  fig(1, gp[0], gp[1], "gap now");
  $("f2box").hidden = Boolean(st.fixed);
  const t = stair.estimate(st);
  if (t != null) {
    const tp = stair.gapParts(t);
    fig(2, (stair.atFloor(st) ? "≤ " : "") + tp[0], tp[1], "smallest gap you hear reliably");
  } else fig(2, "–", "", "smallest gap you hear reliably");
  fig(3, st.n ? Math.round((100 * st.right) / st.n) + "%" : "–", "", "correct");
  $("round-note").textContent = st.fixed
    ? "Every question uses the same gap. Aim for about 85% before choosing a smaller one."
    : "The gap shrinks one step after two right answers in a row and widens one step after a miss, so it settles where you get about 70% right. The estimate is the average gap at the turning points.";
}

// --- intervals ---------------------------------------------------------------

let I;
function ivNew() {
  I = { n: 0, right: 0, q: null, phase: "idle", res: [], done: false, last: null, unlocked: null, k0: E.iv.k };
}
const ivPlayQ = () => I.q && synth.pair(I.q.a, I.q.b, { harm: I.q.dir === "harm", gap: gapS() });
function ivPrimary() {
  synth.audio();
  act();
  if (I.done) ivNew();
  if (I.phase === "asked") return void ivPlayQ();
  I.q = iv.question({ progress: E.iv, direction: E.iv.dir, last: I.q?.s ?? null, range: range() });
  if (!I.q) return;
  I.phase = "asked";
  I.last = null;
  I.unlocked = null;
  paint();
  ivPlayQ();
}
/** Where previews and songs start: the question's first note, or middle C before one. */
const refNote = () => (I.q ? I.q.a : 60);
function ivPreview(s) {
  synth.audio();
  act();
  const dir = I.q ? I.q.dir : "up";
  const base = refNote();
  const b = base + (dir === "down" ? -s : s);
  const harm = dir === "harm";
  const t = synth.now() + 0.06;
  stopAnim();
  showPair(base, b, harm, t);
  synth.pair(base, b, { harm, gap: gapS(), at: t });
}
function playSong(s, down) {
  const g = songFor(s, down);
  if (!g) return;
  synth.audio();
  act();
  const base = refNote();
  stopAnim();
  let t = synth.now() + 0.06;
  for (let i = 0; i < g.p.length; i++) {
    const m = base + g.p[i];
    if (i && g.p[i] === g.p[i - 1]) at(t - 0.07, () => keys({}));
    at(t, () => keys({ cur: m }));
    synth.tone(m, t, Math.max(0.25, g.d[i] * g.b * 0.95));
    t += g.d[i] * g.b;
  }
  at(t + 0.3, () => keys({ a: base, b: base + g.p.find((x) => x !== 0) }));
}
function ivCompare(a, b) {
  synth.audio();
  act();
  const r = refNote();
  const harm = I.q?.dir === "harm";
  stopAnim();
  const t0 = synth.now() + 0.06;
  showPair(r, r + a, harm, t0);
  const t2 = synth.pair(r, r + a, { harm, gap: gapS(), at: t0 }) + 0.5;
  showPair(r, r + b, harm, t2);
  synth.pair(r, r + b, { harm, gap: gapS(), at: t2 });
}
function ivAnswer(s) {
  if (I.phase !== "asked") return ivPreview(s);
  act();
  const q = I.q;
  const ok = s === q.s;
  I.n += 1;
  if (ok) I.right += 1;
  I.res.push(ok);
  I.phase = "shown";
  I.last = { s, ok };
  const { progress, unlocked } = recordAnswer(E.iv, q.s, s, iv.ORDER);
  E.iv = { ...E.iv, ...progress };
  if (unlocked) {
    I.unlocked = unlocked;
    buildAnswers();
  }
  if (I.n >= E.settings.len) {
    I.done = true;
    E.hist.push({ d: today(), mode: "interval", right: I.right, n: I.n, k: I.k0, dir: E.iv.dir });
    trim();
  }
  save();
  paint();
}
function ivDesc(q) {
  return ivName(q.s) + ": " + q.na + (q.dir === "harm" ? " and " + q.nb + " together" : (q.dir === "down" ? " down to " : " up to ") + q.nb);
}
function songButton(s, down, cls = "song") {
  const g = songFor(s, down);
  if (!g) return el("span");
  return el("button", {
    class: cls, type: "button", title: g.n,
    "aria-label": "Play the opening of " + g.n + " (" + (down ? "descending" : "ascending") + ")",
    onclick: () => playSong(s, down),
  }, cls === "song" ? "♪ Play the opening of " + g.n : down ? "♪↓" : "♪↑");
}
function paintIv() {
  const asked = I.phase === "asked";
  const shown = I.phase === "shown" && I.q;
  keys(shown ? { a: I.q.a, b: I.q.b } : {});
  for (const b of $("answers").children) {
    const s = Number(b.getAttribute("data-item"));
    b.classList.remove("is-right", "is-wrong");
    if (shown && s === I.q.s) b.classList.add("is-right");
    if (shown && !I.last.ok && s === I.last.s) b.classList.add("is-wrong");
    const fresh = isNew(s, E.iv, iv.ORDER, iv.START);
    b.classList.toggle("is-new", fresh);
    b.title = fresh ? "Newest interval: outlined until you have answered it 10 times" : "";
  }
  setActions([I.done ? "New round" : asked ? "Replay" : shown ? "Next" : "Play"]);
  if (I.phase === "idle") say("Press Play to hear the first interval. Before you start, tap the interval buttons to hear each one from middle C and see its keys.");
  else if (asked) say("Which interval?");
  else {
    const q = I.q;
    const first = I.last.ok
      ? line(span("Right: ", "is-good"), ivDesc(q) + ".")
      : line(span("It was " + ivDesc(q) + ".", "is-bad"), " You answered " + ivName(I.last.s) + ".");
    const h = E.iv.hints[q.s];
    if (!I.last.ok && h) first.append(span(" Your hint: " + h + "."));
    if (!I.last.ok && songFor(q.s, q.dir === "down")) first.append(span(" "), songButton(q.s, q.dir === "down"));
    if (!I.done && !I.unlocked) first.append(span(" Tap an interval button to hear it and see its keys."));
    const out = [first];
    if (I.done) out.push(line("Round over: " + I.right + " of " + I.n + " right with " + I.k0 + " intervals."));
    if (I.unlocked) out.push(line(span("New interval: " + ivName(I.unlocked) + ".", "is-good"), " Tap its button to hear it. You now have " + E.iv.k + " intervals in play."));
    say(out);
  }
  dots(I.res, I.n, E.settings.len, I.done, I.phase);
  fig(1, String(E.iv.k), "newest: " + ivName(iv.ORDER[E.iv.k - 1]), "intervals in play");
  $("f2box").hidden = E.iv.k >= 12;
  const rc = E.iv.recent;
  fig(2, rc.reduce((x, y) => x + y, 0) + "/" + rc.length, "right of your last " + rc.length, "18 of the last 20 adds the next interval");
  fig(3, I.n ? Math.round((100 * I.right) / I.n) + "%" : "–", "", "correct");
  $("round-note").textContent = "Intervals you miss come up more often. A new interval comes up a little more often until you have heard it a few times.";
  paintItems(iv.inPlay(E.iv.k), E.iv, ivName, (s) => [songButton(s, false, "song-mini"), songButton(s, true, "song-mini")], ivCompare);
}

// --- scale degrees -----------------------------------------------------------

let D;
function dgNew() {
  const prev = D ? D.key : null;
  D = { n: 0, right: 0, q: null, phase: "idle", res: [], done: false, last: null, unlocked: null, k0: E.dg.k,
    key: dg.pickKey(E.dg.key, prev), lastKey: D ? D.lastKey : null };
}
const dgShow = (key, m) => {
  const t = dg.tonic(key);
  const tags = {};
  sc.STEPS.forEach((x, j) => (tags[t + x] = j === 7 ? "1" : String(j + 1)));
  keys({ lit: dg.scaleOf(key), cur: m, tags });
};
function dgCadence(t0, t, full) {
  let x = t0;
  for (const c of dg.cadence(t, full)) {
    for (const m of c) synth.tone(m, x, 0.7, true);
    at(x, () => keys({ lit: c }));
    x += 0.8;
  }
  return x;
}
function dgPlayQ(withKey, full = true) {
  const q = D.q;
  if (!q) return;
  synth.audio();
  stopAnim();
  keys({});
  let t = synth.now() + 0.06;
  if (withKey) {
    t = dgCadence(t, q.t, full) + 0.25 + gapS();
    at(t - 0.15, () => keys({}));
  }
  synth.tone(q.m, t, 1.4);
  D.lastKey = q.key;
  if (D.phase === "shown") at(t + 1.2, () => dgShow(q.key, q.m));
}
function dgResolve(key, m, d, up, t0) {
  const t = dg.tonic(key);
  let x = t0;
  at(x, () => dgShow(key, m));
  synth.tone(m, x, 0.7);
  x += 0.55;
  for (const off of dg.resolution(d, up)) {
    const n = t + off;
    at(x, () => dgShow(key, n));
    synth.tone(n, x, off % 12 === 0 ? 1.1 : 0.5);
    x += 0.5;
  }
  at(x + 0.5, () => dgShow(key, m));
}
function dgPrimary() {
  synth.audio();
  act();
  if (D.done) dgNew();
  if (D.phase === "asked") return void dgPlayQ(false);
  const key = E.dg.key === "q" ? dg.pickKey("q", D.q ? D.q.key : D.lastKey) : D.key;
  D.q = dg.question({ progress: E.dg, last: D.q?.d ?? null, key });
  D.phase = "asked";
  D.last = null;
  D.unlocked = null;
  const withKey = E.dg.cad !== "change" || D.q.key !== D.lastKey;
  paint();
  dgPlayQ(withKey, E.dg.cad !== "tonic");
}
function dgHearKey() {
  synth.audio();
  act();
  if (D.q) return void dgPlayQ(true, true);
  stopAnim();
  const x = dgCadence(synth.now() + 0.06, dg.tonic(D.key), true);
  at(x + 0.2, () => keys({}));
}
function dgPreview(d) {
  synth.audio();
  act();
  stopAnim();
  const key = D.q ? D.q.key : D.key;
  const t = dg.tonic(key);
  const x = dgCadence(synth.now() + 0.06, t, false) + 0.15;
  dgResolve(key, t + sc.STEPS[d - 1], d, false, x);
}
function dgCompare(a, b) {
  synth.audio();
  act();
  stopAnim();
  const key = D.q ? D.q.key : D.key;
  const t = dg.tonic(key);
  let x = synth.now() + 0.06;
  for (const d of [a, b]) {
    x = dgCadence(x, t, false) + 0.15;
    const m = t + sc.STEPS[d - 1];
    at(x, () => dgShow(key, m));
    synth.tone(m, x, 1.1);
    x += 1.6;
  }
}
function dgAnswer(a) {
  if (D.phase !== "asked") return dgPreview(a);
  act();
  const q = D.q;
  const ok = a === q.d;
  D.n += 1;
  if (ok) D.right += 1;
  D.res.push(ok);
  D.phase = "shown";
  D.last = { a, ok };
  const { progress, unlocked } = recordAnswer(E.dg, q.d, a, dg.ORDER);
  E.dg = { ...E.dg, ...progress };
  if (unlocked) {
    D.unlocked = unlocked;
    buildAnswers();
  }
  if (D.n >= E.settings.len) {
    D.done = true;
    E.hist.push({ d: today(), mode: "degree", right: D.right, n: D.n, k: D.k0, key: E.dg.key });
    trim();
  }
  save();
  paint();
  if (E.dg.resolve) dgResolve(q.key, q.m, q.d, q.up, synth.now() + 0.3);
}
function paintDg() {
  const asked = D.phase === "asked";
  const shown = D.phase === "shown" && D.q;
  const q = D.q;
  const key = q ? q.key : D.key;
  const names = sc.build(key, "up", "right").names;
  if (shown) dgShow(q.key, q.m);
  else keys({});
  for (const b of $("answers").children) {
    const d = Number(b.getAttribute("data-item"));
    b.classList.remove("is-right", "is-wrong");
    if (shown && d === q.d) b.classList.add("is-right");
    if (shown && !D.last.ok && d === D.last.a) b.classList.add("is-wrong");
    const fresh = isNew(d, E.dg, dg.ORDER, dg.START);
    b.classList.toggle("is-new", fresh);
    b.title = fresh ? "Newest degree: outlined until you have answered it 10 times" : "";
    b.children[1].textContent = dg.SOLFEGE[d] + " · " + names[d - 1];
  }
  setActions([D.done ? "New round" : asked ? "Replay the note" : shown ? "Next" : "Play", "Hear the key"]);
  const title = sc.keyTitle(key);
  if (D.phase === "idle") say("Press Play. Chords set the key (" + title + (E.dg.key === "C" ? "" : " to start") + "), then one note plays. Which step of the scale is it? Before you start, tap the degree buttons to hear each one resolve to the tonic.");
  else if (asked) say("Key: " + sc.keyTitle(q.key) + ". Which degree?");
  else {
    const name = sc.build(q.key, "up", "right").names[q.d - 1];
    const first = D.last.ok
      ? line(span("Right: ", "is-good"), dgLabel(q.d) + ", " + name + " in " + sc.keyTitle(q.key) + ".")
      : line(span("It was " + dgLabel(q.d) + ", " + name + " in " + sc.keyTitle(q.key) + ".", "is-bad"), " You answered " + dgLabel(D.last.a) + ".");
    if (!D.last.ok) first.append(span(" The " + q.d + " sounds " + dg.FEEL[q.d] + "."));
    if (q.up) first.append(span(" This was the 1 an octave up."));
    if (!D.done && !D.unlocked) first.append(span(" Tap a degree button to hear it resolve to the tonic."));
    const out = [first];
    if (D.done) out.push(line("Round over: " + D.right + " of " + D.n + " right with " + D.k0 + " degrees."));
    if (D.unlocked) out.push(line(span("New degree: " + dgLabel(D.unlocked) + ".", "is-good"), " Tap its button to hear it. You now have " + E.dg.k + " degrees in play."));
    say(out);
  }
  dots(D.res, D.n, E.settings.len, D.done, D.phase);
  fig(1, String(E.dg.k), "newest: " + dgLabel(dg.ORDER[E.dg.k - 1]), "degrees in play");
  $("f2box").hidden = E.dg.k >= 7;
  const rc = E.dg.recent;
  fig(2, rc.reduce((x, y) => x + y, 0) + "/" + rc.length, "right of your last " + rc.length, "18 of the last 20 adds the next degree");
  fig(3, D.n ? Math.round((100 * D.right) / D.n) + "%" : "–", "", "correct");
  $("round-note").textContent = "Degrees are added in this order: 1, 3, 5, 2, 7, 4, 6. Degrees you miss come up more often, and the 1 is sometimes played an octave up. After each answer the keys of the scale light up with their numbers.";
  paintItems(dg.inPlay(E.dg.k), E.dg, dgLabel, (d) => [el("button", { class: "song-mini", type: "button", title: "Hear it resolve", "aria-label": "Hear " + d + " resolve to the tonic", onclick: () => dgPreview(d) }, "♪")], dgCompare);
}

// --- scales ------------------------------------------------------------------

let C;
let showIntro = false;
function scNew() {
  C = { n: 0, res: [], q: null, phase: "idle", done: false, pos: 0, mistakes: 0, hint: -1, bad: null, last: null, unlocked: null, suggest: null, k0: E.sc.k, t0: 0 };
}
function scPrimary() {
  synth.audio();
  act();
  if (C.done) scNew();
  if (C.phase === "asked") return void synth.tone(C.q.notes[0], synth.now() + 0.05, 1.2);
  const dir = E.sc.dir === "both" ? pick(["up", "down"]) : E.sc.dir;
  C.q = sc.build(sc.pickKey(E.sc.k, E.sc.st, C.q ? C.q.i : null), dir, E.sc.hand);
  Object.assign(C, { phase: "asked", pos: 0, mistakes: 0, hint: -1, bad: null, last: null, unlocked: null, t0: Date.now() });
  synth.tone(C.q.notes[0], synth.now() + 0.05, 1.2);
  paint();
}
function scTap(m) {
  if (C.phase !== "asked") return void synth.tone(m, synth.now() + 0.02, 1);
  act();
  const want = C.q.notes[C.pos];
  if (((m - want) % 12 + 12) % 12 === 0) {
    synth.tone(want, synth.now() + 0.02, 0.8);
    C.pos += 1;
    C.hint = -1;
    C.bad = null;
    if (C.pos >= 8) scComplete();
    else paint();
  } else {
    synth.tone(m, synth.now() + 0.02, 0.5);
    C.mistakes += 1;
    C.bad = m;
    paint();
    setTimeout(() => {
      if (C.bad === m) {
        C.bad = null;
        if (view() === "sc") drawSc();
      }
    }, 450);
  }
}
function scShowNext() {
  if (C.phase !== "asked" || C.hint === C.pos) return;
  act();
  C.mistakes += 1;
  C.hint = C.pos;
  paint();
}
function scComplete() {
  const secs = Math.round((Date.now() - C.t0) / 100) / 10;
  const tries = [...(E.sc.st[C.q.i] ?? []), { m: C.mistakes, s: secs, h: E.sc.help }].slice(-10);
  E.sc.st = { ...E.sc.st, [C.q.i]: tries };
  C.suggest = sc.suggestHelp(tries, E.sc.help);
  C.n += 1;
  C.res.push(C.mistakes === 0);
  C.phase = "shown";
  C.last = { m: C.mistakes, s: secs };
  if (sc.allSecure(E.sc.k, E.sc.st) && E.sc.k < 12) {
    E.sc.k += 1;
    C.unlocked = E.sc.k - 1;
    paintControls();
  }
  if (C.n >= sc.ROUND) {
    C.done = true;
    E.hist.push({ d: today(), mode: "scale", n: C.n, m: C.res.filter((x) => !x).length, k: C.k0 });
    trim();
  }
  save();
  paint();
  setTimeout(() => {
    if (view() === "sc" && C.phase === "shown") scPlayScale(false);
  }, 500);
}
function scFingers(n) {
  const f = {};
  if (E.sc.fing === "off" || !C.q) return f;
  for (let j = 0; j < n; j++) f[C.q.notes[j]] = C.q.fingers[j];
  return f;
}
function drawSc() {
  const q = C.q;
  if (!q) return keys({});
  const shown = C.phase === "shown";
  const n = shown ? 8 : C.pos;
  const marks = E.sc.help === "marks" && !shown;
  const tags = {};
  let cur = C.hint === C.pos && !shown ? q.notes[C.pos] : null;
  if (marks && C.pos === 0) cur = q.notes[0];
  if (marks && C.pos > 0) {
    const l = q.notes[C.pos - 1];
    const sg = q.dir === "down" ? -1 : 1;
    tags[l + sg] = stepLabel("H");
    tags[l + 2 * sg] = stepLabel("W");
  }
  keys({ lit: q.notes.slice(0, n), fingers: E.sc.fing === "while" || shown ? scFingers(n) : {}, cur, bad: C.bad, tags, names: E.sc.help === "marks" });
}
function scPlayScale(along) {
  const q = C.q;
  if (!q) return;
  synth.audio();
  act();
  stopAnim();
  const down = q.dir === "down";
  const up = down ? q.notes.slice().reverse() : q.notes.slice();
  const fu = down ? q.fingers.slice().reverse() : q.fingers.slice();
  const seq = along ? up.concat(up.slice(0, 7).reverse()) : q.notes;
  const fs = along ? fu.concat(fu.slice(0, 7).reverse()) : q.fingers;
  const beat = along ? 60 / E.sc.tempo : 0.32;
  const show = E.sc.fing !== "off";
  let t = synth.now() + 0.08;
  if (along) for (let i = 0; i < 4; i++) {
    synth.click(t, i === 0);
    t += beat;
  }
  for (let j = 0; j < seq.length; j++) {
    const m = seq[j];
    const f = show ? { [m]: fs[j] } : {};
    at(t, () => keys({ cur: m, fingers: f }));
    synth.tone(m, t, Math.max(0.25, beat * 0.9));
    if (along) synth.click(t, j % 4 === 0);
    t += beat;
  }
  at(t + 0.2, () => drawSc());
}
function paintSc() {
  drawSc();
  const q = C.q;
  const asked = C.phase === "asked";
  const shown = C.phase === "shown";
  setActions(["Show next note", C.done ? "New round" : asked ? "Hear the first note" : shown ? "Next scale" : "Start", "Play along"], [!asked, false, !shown], 1);
  if (C.phase === "idle") say("Press Start. A major scale is named: tap its notes in order on the keyboard, starting on its first note.");
  else if (asked) {
    let t = "Build " + sc.keyTitle(q.i) + ", " + (q.dir === "down" ? "descending from the top" : "ascending") + ". Note " + (C.pos + 1) + " of 8" +
      (C.pos ? ": " + q.names.slice(0, C.pos).join(" ") : "") + (C.mistakes ? " · " + C.mistakes + (C.mistakes === 1 ? " mistake" : " mistakes") : "") + ".";
    if (E.sc.help === "marks") t += C.pos === 0 ? " Start on the lit key, " + q.names[0] + "." : " Next: " + stepWord(sc.patternFor(q.dir)[C.pos - 1]) + " " + (q.dir === "down" ? "down" : "up") + " from " + q.names[C.pos - 1] + ".";
    say(t);
  } else {
    const out = [line(C.last.m ? span(C.last.m + (C.last.m === 1 ? " mistake. " : " mistakes. "), "is-bad") : span("No mistakes. ", "is-good"),
      sc.keyTitle(q.i) + ": " + q.names.join(" ") + " · steps " + sc.patternFor(q.dir).map(stepLabel).join(" ") + " · " + C.last.s + " s. Play along to practise it at the piano.")];
    if (C.suggest) out.push(line("You built " + sc.keyTitle(q.i) + " 3 times in a row without a mistake at this help level. Try “" + sc.HELP_NAMES[C.suggest] + "” under Help."));
    if (C.done) out.push(line("Round over: " + C.res.filter((x) => x).length + " of " + C.n + " scales without a mistake."));
    if (C.unlocked != null) out.push(line(span("New key: " + sc.keyTitle(C.unlocked) + ".", "is-good")));
    say(out);
  }
  dots(C.res, C.n, sc.ROUND, C.done, C.phase);
  const k = E.sc.k;
  let secure = 0;
  for (let i = 0; i < k; i++) if (sc.secure(E.sc.st[i])) secure += 1;
  fig(1, String(k), "newest: " + sc.keyTitle(k - 1), "keys in play");
  $("f2box").hidden = false;
  fig(2, secure + "/" + k, "keys secure", "secure: the last 3 tries without step marks had no mistake and took 15 s or less");
  fig(3, C.n ? Math.round((100 * C.res.filter((x) => x).length) / C.n) + "%" : "–", "", "scales without a mistake");
  $("sc-bar").hidden = false;
  const pat = q ? sc.patternFor(q.dir) : sc.PATTERN;
  $("sc-pattern").hidden = E.sc.help === "none";
  $("sc-pattern").replaceChildren(...pat.map((p, j) =>
    span(stepLabel(p), q && (shown || j < C.pos - 1) ? "is-done" : q && asked && j === C.pos - 1 ? "is-now" : "")));
  $("sc-intro").hidden = !showIntro;
  $("round-note").textContent = "A round is " + sc.ROUND + " scales. When every key in play is secure, the next one is added, in circle-of-fifths order: " +
    sc.KEYS.map((_, i) => sc.keyName(i)).join(", ") + ". Keys that are not yet secure come up more often. GT is a Ganzton, HT a Halbton.";
  // One row per key: the latest time, green once secure.
  $("items-head").textContent = "Your keys";
  $("items").replaceChildren(...sc.KEYS.slice(0, k).map((_, i) => {
    const a = E.sc.st[i] ?? [];
    const l = a[a.length - 1];
    return el("div", { class: "item-row is-scale" },
      span(sc.keyTitle(i), "item-name"),
      el("span", { class: "item-track" }, el("span", { class: "item-fill" + (sc.secure(a) ? " is-good" : l && l.m ? " is-bad" : ""), style: "width:" + (l ? Math.min(100, Math.round((100 * l.s) / 30)) : 0) + "%" })),
      span(l ? l.s + " s" + (l.m ? ", " + l.m + " wrong" : "") : "not yet", "item-value"));
  }));
  $("items-key").textContent = "Each bar is your latest time for that scale, up to 30 seconds; filled amber once secure.";
  $("mix-box").hidden = true;
}

// --- shared painting ---------------------------------------------------------

/** @param {string | Element | Element[]} what */
function say(what) {
  const v = $("verdict");
  if (typeof what === "string") v.replaceChildren(line(what));
  else v.replaceChildren(...[what].flat());
}
function fig(n, value, unit, label) {
  $("f" + n).textContent = value;
  $("f" + n + "u").textContent = unit || " ";
  if (label) $("f" + n + "l").textContent = label;
}
function dots(res, n, len, done, phase) {
  $("dots").replaceChildren(...Array.from({ length: len }, (_, i) =>
    el("i", { class: (i < res.length ? (res[i] ? "is-good" : "is-bad") : "") + (i === n && !done && phase !== "idle" ? " is-now" : "") })));
}
/**
 * The action buttons under the answers: up to three, labelled per exercise,
 * the one Space presses lit.
 * @param {string[]} labels @param {boolean[]} disabled @param {number} primaryAt
 */
function setActions(labels, disabled = [], primaryAt = 0) {
  ["action-1", "action-2", "action-3"].forEach((id, i) => {
    const b = $(id);
    b.hidden = labels[i] == null;
    if (labels[i] != null) b.textContent = labels[i];
    b.disabled = Boolean(disabled[i]);
    b.classList.toggle("is-primary", i === primaryAt);
  });
}
/**
 * One row per item in play — share right of its last 20, how many — and the
 * six commonest mix-ups, each with a button that plays the two in turn.
 */
function paintItems(items, p, name, extras, compare) {
  $("items-head").textContent = view() === "iv" ? "Your intervals" : "Your degrees";
  $("items").replaceChildren(...items.map((s) => {
    const a = p.st[s] ?? [];
    const pct = a.length ? Math.round((100 * a.reduce((x, y) => x + y, 0)) / a.length) : null;
    return el("div", { class: "item-row" },
      span(name(s), "item-name"),
      el("span", { class: "item-track" }, el("span", { class: "item-fill" + (pct == null ? "" : pct >= 85 ? " is-good" : pct < 65 ? " is-bad" : ""), style: "width:" + (pct ?? 0) + "%" })),
      span(pct == null ? "not yet" : pct + "% of " + a.length, "item-value"),
      ...extras(s));
  }));
  $("items-key").textContent = view() === "iv"
    ? "♪↑ plays the opening of a song that starts with the interval going up, ♪↓ one going down. Songs and interval buttons start on the question's first note, or on middle C before a round."
    : "♪ plays the tonic chord, then the degree stepping to the nearest tonic: 2, 3 and 4 go down to 1; 5, 6 and 7 up to the 1 above.";
  $("mix-box").hidden = false;
  const ms = Object.entries(p.conf).sort((x, y) => y[1] - x[1]).slice(0, 6);
  $("mixes").replaceChildren(...(ms.length ? ms.map(([k, n]) => {
    const [a, b] = k.split(">").map(Number);
    return el("div", { class: "mix-row" }, span(name(a) + " heard as " + name(b) + " · " + n + "×"),
      el("button", { class: "toggle", type: "button", onclick: () => compare(a, b) }, "Compare"));
  }) : [el("p", { class: "panel-key", text: "No mix-ups yet." })]));
}
const trim = () => {
  E.hist = E.hist.slice(-400);
};
function paintDays() {
  const days = {};
  const bucket = (d) => (days[d] ??= { a: [], f: [], i: [], s: [], g: [] });
  for (const r of E.hist) bucket(r.d)[r.mode === "fixed" ? "f" : r.mode === "interval" ? "i" : r.mode === "scale" ? "s" : r.mode === "degree" ? "g" : "a"].push(r);
  for (const d in E.time) if (E.time[d] >= 60) bucket(d);
  const keysD = Object.keys(days).sort().slice(-14).reverse();
  if (!keysD.length) {
    $("days").replaceChildren(el("p", { class: "panel-key", text: "Finish a round to start your history." }));
    $("streak").textContent = "";
    return;
  }
  const pct = (rs) => Math.round((100 * rs.reduce((s, r) => s + r.right, 0)) / rs.reduce((s, r) => s + r.n, 0)) + "%";
  $("days").replaceChildren(...keysD.map((d) => {
    const x = days[d];
    const sub = [];
    let width = 0;
    let v = "";
    if (x.a.length) {
      const t = Math.round(x.a.reduce((s, r) => s + r.t, 0) / x.a.length);
      width = Math.max(3, Math.round((100 * Math.log2(1 + t / 10)) / Math.log2(121)));
      v = (x.a.every((r) => r.floor) ? "≤ " : "") + stair.formatGap(t);
      sub.push(x.a.length + (x.a.length === 1 ? " round" : " rounds"));
    }
    const fx = {};
    for (const r of x.f) {
      const e = (fx[r.c] ??= { k: 0, n: 0 });
      e.k += r.right;
      e.n += r.n;
    }
    for (const c of Object.keys(fx).map(Number).sort((p, q) => q - p)) sub.push(stair.formatGap(c) + " fixed: " + Math.round((100 * fx[c].k) / fx[c].n) + "%");
    if (x.i.length) sub.push("intervals (" + Math.max(...x.i.map((r) => r.k)) + "): " + pct(x.i));
    if (x.g.length) sub.push("degrees (" + Math.max(...x.g.map((r) => r.k)) + "): " + pct(x.g));
    if (x.s.length) {
      const n = x.s.reduce((s, r) => s + r.n, 0);
      const m = x.s.reduce((s, r) => s + r.m, 0);
      sub.push("scales (" + Math.max(...x.s.map((r) => r.k)) + " keys): " + (n - m) + " of " + n + " without a mistake");
    }
    const min = Math.round((E.time[d] ?? 0) / 60);
    if (min) sub.push(min + " min");
    return el("div", { class: "day-row" },
      span(d.slice(5).replace("-", "/"), "day-date"),
      el("span", { class: "item-track" }, el("span", { class: "item-fill", style: "width:" + width + "%" })),
      span(v, "item-value"),
      span(sub.join(" · "), "day-sub"));
  }));
  let n = 0;
  const d = new Date();
  if (!days[today()]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  const adaptive = E.hist.filter((r) => !r.mode);
  const out = [];
  if (n) out.push(n + (n === 1 ? " day" : " days") + " in a row");
  if (adaptive.length) out.push("best higher-or-lower round: " + stair.formatGap(Math.min(...adaptive.map((r) => r.t))));
  out.push(E.hist.length + (E.hist.length === 1 ? " round" : " rounds"));
  $("streak").textContent = out.join(" · ");
}

// --- controls ----------------------------------------------------------------

const VIEWS = { hol: "deck-hol", iv: "deck-iv", dg: "deck-dg", sc: "deck-sc" };
/** Which bar fields each exercise shows. */
const FIELDS = {
  hol: ["mode", "fixed", "fine", "range", "pause", "len"],
  iv: ["ivdir", "ivk", "range", "pause", "len"],
  dg: ["dgkey", "dgcad", "dgres", "dgk", "pause", "len"],
  sc: ["schelp", "scdir", "schand", "scfing", "sck", "sctempo"],
};
const ALL_FIELDS = [...new Set(Object.values(FIELDS).flat())];

/** @param {HTMLElement} select @param {[string | number, string][]} options */
function fill(select, options) {
  select.replaceChildren(...options.map(([v, t]) => el("option", { value: String(v), text: t })));
}

function paintControls() {
  for (const f of ALL_FIELDS) $("field-" + f).hidden = !FIELDS[view()].includes(f) || (f === "fixed" && E.settings.mode !== "fixed") || (f === "fine" && E.settings.mode === "fixed");
  const s = E.settings;
  $("mode").value = s.mode;
  $("fixed").value = String(s.fixedC);
  $("fine").value = s.fine ? "fine" : "coarse";
  $("range").value = s.range;
  $("pause").value = String(s.gapMs);
  $("len").value = String(s.len);
  $("goal").value = String(s.goal);
  $("ivdir").value = E.iv.dir;
  $("ivk").value = String(E.iv.k);
  $("dgkey").value = E.dg.key;
  $("dgcad").value = E.dg.cad;
  $("dgres").value = E.dg.resolve ? "on" : "off";
  $("dgk").value = String(E.dg.k);
  $("schelp").value = E.sc.help;
  $("scdir").value = E.sc.dir;
  $("schand").value = E.sc.hand;
  $("scfing").value = E.sc.fing;
  $("sck").value = String(E.sc.k);
  $("sctempo").value = String(E.sc.tempo);
}

/** The answer buttons for the exercise on show. */
function buildAnswers() {
  const v = view();
  const box = $("answers");
  box.className = "ear-answers is-" + v;
  if (v === "hol") {
    box.replaceChildren(
      el("button", { class: "answer-button", type: "button", onclick: () => holAnswer(false) }, "▼ Lower"),
      el("button", { class: "answer-button", type: "button", onclick: () => holAnswer(true) }, "Higher ▲"));
  } else if (v === "iv") {
    box.replaceChildren(...iv.inPlay(E.iv.k).map((s) => el("button", {
      class: "answer-button", type: "button", "data-item": String(s), "aria-label": ivName(s), onclick: () => ivAnswer(s),
    }, iv.INTERVALS[s].short, span(ivName(s), "answer-sub"))));
  } else if (v === "dg") {
    box.replaceChildren(...dg.inPlay(E.dg.k).map((d) => el("button", {
      class: "answer-button", type: "button", "data-item": String(d), "aria-label": "Degree " + d + ", " + dg.SOLFEGE[d], onclick: () => dgAnswer(d),
    }, String(d), span(dg.SOLFEGE[d], "answer-sub"))));
  } else box.replaceChildren();
  $("hints").replaceChildren(...iv.inPlay(E.iv.k).map((s) => {
    const input = el("input", { type: "text", id: "hint-" + s, placeholder: "a song you know" });
    input.value = E.iv.hints[s] ?? "";
    input.addEventListener("input", () => {
      const t = input.value.trim();
      if (t) E.iv.hints[s] = t;
      else delete E.iv.hints[s];
      save();
    });
    return el("label", { class: "hint-row", for: "hint-" + s }, span(ivName(s)), input);
  }));
}

function setView(v) {
  E.settings.view = v;
  if (v === "sc" && !E.sc.introSeen) showIntro = true;
  save();
  stopAnim();
  buildAnswers();
  paintControls();
  paint();
}

const HINT_KEYS = {
  hol: "Keys: Space plays, replays or moves on · ↓ lower · ↑ higher · R replays",
  iv: "Keys: Space plays, replays or moves on · 1–9, 0, - and = answer, left to right · R replays · between questions, an interval button plays that interval",
  dg: "Keys: Space plays, replays the note or moves on · 1–7 answer · R replays the note · K plays the key chords again · between questions, a degree button plays it resolving to the tonic",
  sc: "Tap the notes on the keyboard · Space starts or moves on · H shows the next note (counts as a mistake)",
};

function paint() {
  stopAnim();
  const v = view();
  for (const [k, id] of Object.entries(VIEWS)) $(id).setAttribute("aria-pressed", String(k === v));
  $("key-hints").textContent = HINT_KEYS[v];
  $("hints-box").hidden = v !== "iv";
  if (v !== "sc") {
    $("sc-bar").hidden = true;
    $("sc-intro").hidden = true;
  }
  if (v === "hol") {
    $("items-box").hidden = true;
    paintHol();
  } else {
    $("items-box").hidden = false;
    if (v === "iv") paintIv();
    else if (v === "dg") paintDg();
    else paintSc();
  }
  paintDays();
  paintTimer();
}

function primary() {
  const v = view();
  if (v === "hol") holPrimary();
  else if (v === "iv") ivPrimary();
  else if (v === "dg") dgPrimary();
  else scPrimary();
}

function wire() {
  for (const [v, id] of Object.entries(VIEWS)) $(id).addEventListener("click", () => setView(v));
  $("action-1").addEventListener("click", () => (view() === "sc" ? scShowNext() : primary()));
  $("action-2").addEventListener("click", () => {
    const v = view();
    if (v === "sc") scPrimary();
    else if (v === "dg") dgHearKey();
  });
  $("action-3").addEventListener("click", () => view() === "sc" && scPlayScale(true));

  fill($("fixed"), stair.FIXED.map((c) => [c, stair.formatGap(c)]));
  fill($("ivk"), iv.ORDER.map((s, i) => [i + 1, i + 1 + " (adds " + ivName(s) + ")"]).slice(2));
  fill($("dgk"), dg.ORDER.map((d, i) => [i + 1, i + 1 + " (adds " + dgLabel(d) + ")"]).slice(2));
  fill($("sck"), sc.KEYS.map((_, i) => [i + 1, i + 1 + " (up to " + sc.keyTitle(i) + ")"]));
  /** @param {string} id @param {(v: string) => void} fn */
  const on = (id, fn) => $(id).addEventListener("change", (e) => {
    fn(e.target.value);
    save();
    paintControls();
    paint();
  });
  on("mode", (v) => {
    E.settings.mode = v;
    holNew();
  });
  on("fixed", (v) => {
    E.settings.fixedC = Number(v);
    holNew();
  });
  on("fine", (v) => {
    E.settings.fine = v === "fine";
    if (!E.settings.fine) E.startLevel = Math.min(E.startLevel, stair.COARSE.length - 1);
    holNew();
  });
  on("range", (v) => {
    E.settings.range = v;
    holNew();
    ivNew();
  });
  on("pause", (v) => (E.settings.gapMs = Number(v)));
  on("len", (v) => (E.settings.len = Number(v)));
  on("goal", (v) => {
    E.settings.goal = Number(v);
    goalShown = (E.time[today()] ?? 0) >= E.settings.goal * 60;
  });
  on("ivdir", (v) => {
    E.iv.dir = v;
    ivNew();
  });
  on("ivk", (v) => {
    E.iv.k = Number(v);
    E.iv.recent = [];
    buildAnswers();
    ivNew();
  });
  on("dgkey", (v) => {
    E.dg.key = v;
    dgNew();
  });
  on("dgcad", (v) => (E.dg.cad = v));
  on("dgres", (v) => (E.dg.resolve = v === "on"));
  on("dgk", (v) => {
    E.dg.k = Number(v);
    E.dg.recent = [];
    buildAnswers();
    dgNew();
  });
  on("schelp", (v) => (E.sc.help = v));
  on("scdir", (v) => {
    E.sc.dir = v;
    scNew();
  });
  on("schand", (v) => {
    E.sc.hand = v;
    if (C.q) C.q = sc.build(C.q.i, C.q.dir, v);
  });
  on("scfing", (v) => (E.sc.fing = v));
  on("sck", (v) => {
    E.sc.k = Number(v);
    scNew();
  });
  on("sctempo", (v) => (E.sc.tempo = Number(v)));

  $("intro-open").addEventListener("click", () => {
    showIntro = !showIntro;
    paint();
  });
  $("intro-ok").addEventListener("click", () => {
    showIntro = false;
    E.sc.introSeen = true;
    save();
    paint();
  });
  let nh = 0;
  let nw = 0;
  const hear = (pairs, i) => {
    const [a, b] = pairs[i % 3];
    synth.audio();
    act();
    stopAnim();
    keys({ a, b });
    synth.pair(a, b, { gap: gapS() });
  };
  $("hear-h").addEventListener("click", () => hear([[64, 65], [65, 66], [71, 72]], nh++));
  $("hear-w").addEventListener("click", () => hear([[60, 62], [64, 66], [70, 72]], nw++));

  $("keys").addEventListener("pointerdown", (e) => {
    const m = Number(e.target?.getAttribute?.("data-m"));
    if (!Number.isFinite(m) || !e.target.getAttribute("data-m")) return;
    synth.audio();
    act();
    if (view() === "sc") return scTap(m);
    if (view() === "hol" && S.phase === "shown" && S.q && S.q.c < 100 && m === S.q.a) {
      synth.tone(S.q.a, synth.now() + 0.02, 0.9);
      synth.tone(S.q.b, synth.now() + 0.95, 0.9);
      return;
    }
    synth.tone(m, synth.now() + 0.02, 1);
  });

  let armed = false;
  $("reset").addEventListener("click", () => {
    if (!armed) {
      armed = true;
      $("reset").textContent = "Click again to clear the ear-training record";
      setTimeout(() => {
        armed = false;
        $("reset").textContent = "Clear the ear-training record";
      }, 3000);
      return;
    }
    armed = false;
    const settings = E.settings;
    E = store.parseEar({ settings, iv: { dir: E.iv.dir, hints: E.iv.hints }, dg: { key: E.dg.key, cad: E.dg.cad, resolve: E.dg.resolve },
      sc: { dir: E.sc.dir, hand: E.sc.hand, fing: E.sc.fing, tempo: E.sc.tempo, help: E.sc.help, introSeen: E.sc.introSeen } });
    save();
    $("reset").textContent = "Clear the ear-training record";
    holNew();
    ivNew();
    dgNew();
    scNew();
    buildAnswers();
    paintControls();
    paint();
  });

  document.addEventListener("keydown", (e) => {
    const tag = e.target?.tagName;
    if (tag === "SELECT" || tag === "INPUT" || e.metaKey || e.ctrlKey || e.altKey) return;
    const go = e.key === " " || e.key === "Enter";
    if (go && tag === "BUTTON" && e.key === "Enter") return;
    const v = view();
    if (go) {
      e.preventDefault?.();
      return void primary();
    }
    if (v === "sc") {
      if (e.key === "h" || e.key === "H") scShowNext();
      return;
    }
    if (e.key === "r" || e.key === "R") {
      synth.audio();
      act();
      if (v === "hol" && S.q) synth.pair(S.q.a, S.q.b, { gap: gapS() });
      else if (v === "iv") ivPlayQ();
      else if (v === "dg") dgPlayQ(false);
      return;
    }
    if (v === "hol") {
      if (e.key === "ArrowUp") {
        e.preventDefault?.();
        holAnswer(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault?.();
        holAnswer(false);
      }
    } else if (v === "iv") {
      const i = "1234567890-=".indexOf(e.key);
      const a = iv.inPlay(E.iv.k);
      if (i >= 0 && i < a.length) ivAnswer(a[i]);
    } else if (v === "dg") {
      if (e.key === "k" || e.key === "K") return void dgHearKey();
      const d = Number(e.key);
      if (d >= 1 && d <= 7 && dg.inPlay(E.dg.k).includes(d)) dgAnswer(d);
    }
  });
}

function introText() {
  $("intro-text").replaceChildren(
    el("p", {}, span("Halbton (HT): ", "is-strong"), "from a key to the very next key, black or white. E–F, F–Fis and H–C are half steps."),
    el("p", {}, span("Ganzton (GT): ", "is-strong"), "two half steps, so one key is skipped. C–D, E–Fis and B–C are whole steps."),
    el("p", {}, "Every major scale goes GT GT HT GT GT GT HT from its first note. Each letter appears once, so the 7th note of G-Dur is Fis, not Ges."));
}

function init() {
  $("player-name").textContent = store.activePlayerName();
  holNew();
  ivNew();
  dgNew();
  scNew();
  goalShown = (E.time[today()] ?? 0) >= E.settings.goal * 60;
  if (view() === "sc" && !E.sc.introSeen) showIntro = true;
  introText();
  wire();
  buildAnswers();
  paintControls();
  paint();
  setInterval(tick, 1000);
  window.addEventListener("pagehide", save);
}

try {
  init();
} catch (err) {
  const v = document.getElementById("verdict");
  if (v) v.textContent = "Could not start: " + (err?.message ?? err);
  throw err;
}
