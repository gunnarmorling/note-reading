// Boot the ear-training page against the fiction in browser-stub.js, then
// play one question of each exercise and check the page and the record
// follow. Like smoke.js, it cannot see CSS or hear anything: it catches an id
// the page no longer has, a function an edit broke, a paint that throws.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { install } from "./browser-stub.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dom = install(readFileSync(join(root, "ear.html"), "utf8"));

const problems = [];
let checked = 0;
const check = (what, ok, detail = "") => {
  checked += 1;
  if (!ok) problems.push(detail ? `${what}  — ${detail}` : what);
};

/** All the text under an element, as the stub keeps it: in spans. */
function text(node) {
  if (!node) return "";
  return (node.textContent ?? "") + node.children.map(text).join("");
}
const say = () => text(dom.el("verdict"));
const click = (id) => dom.el(id).dispatch("click");
const record = () => JSON.parse(dom.store["sightread.p.1.ear.v1"] ?? "null");

await import("../ear.js");

check("the page starts up", !say().startsWith("Could not start"), say());
check("the keyboard is drawn", dom.el("keys").children.length > 0);
check("higher or lower is on show", dom.el("deck-hol").getAttribute("aria-pressed") === "true");
check("it has two answers", dom.el("answers").children.length === 2);
check("which wait for a question", dom.el("answers").children.every((b) => b.disabled));
check("the player is named", text(dom.el("player-name")).length > 0);

// Higher or lower: play, answer, and the round moves on.
const sounded = dom.sounded.length;
click("action-1");
check("Play sounds the pair", dom.sounded.length > sounded);
check("and asks", say().includes("Higher or lower?"), say());
dom.el("answers").children[1].dispatch("click");
check("an answer is judged", /^(Right|Not this time)/.test(say()), say());
check("and the gap is described", say().includes("It went"), say());
check("one dot is filled", dom.el("dots").children.filter((d) => /is-(good|bad)/.test(d.className)).length === 1);

// Intervals: three to start with, one answered and recorded.
click("deck-iv");
check("intervals start with three", dom.el("answers").children.length === 3, `${dom.el("answers").children.length}`);
check("named in German", text(dom.el("answers")).includes("Oktave"), text(dom.el("answers")));
click("action-1");
check("an interval is asked", say() === "Which interval?", say());
dom.el("answers").children[0].dispatch("click");
check("and judged", /^(Right|It was)/.test(say()), say());
const iv = record()?.iv;
check("the answer is recorded", iv && Object.values(iv.st).flat().length === 1, JSON.stringify(iv?.st));
check("each interval has a row", dom.el("items").children.length === 3);
check("the song hints are shown", !dom.el("hints-box").hidden && dom.el("hints").children.length === 3);

// Degrees: 1, 3 and 5, in C.
click("deck-dg");
check("degrees start with three", dom.el("answers").children.length === 3);
check("labelled with the key's notes", text(dom.el("answers")).includes("do · C"), text(dom.el("answers")));
click("action-1");
check("a degree is asked in C-Dur", say().includes("C-Dur"), say());
check("after the cadence", dom.sounded.length > 0);
dom.el("answers").children[2].dispatch("click");
check("and judged", /^(Right|It was)/.test(say()), say());
check("the scale is lit with its degrees", dom.el("keys").children.some((c) => c.getAttribute("class") === "kb-tag"));

// Scales: start, and the first note — lit in step-mark mode — moves it on.
click("deck-sc");
check("scales ask for no buttons", dom.el("answers").children.length === 0);
check("the step pattern is shown", dom.el("sc-pattern").children.length === 7);
click("action-2");
check("a scale is named", say().startsWith("Build"), say());
const first = dom.el("keys").children.find((c) => (c.getAttribute("class") ?? "").includes("is-b"));
check("its first key is lit", Boolean(first));
dom.el("keys").dispatch("pointerdown", { target: first });
check("tapping it moves on", say().includes("Note 2 of 8"), say());

// The record survives a second.
dom.tickIntervals();
check("the timer is painted", text(dom.el("timer")).includes("today"), text(dom.el("timer")));
check("the past days are listed", dom.el("days").children.length > 0);

for (const p of problems) console.log(`FAIL ${p}`);
console.log(`${checked - problems.length} passed, ${problems.length} failed  (ear page boot)`);
process.exit(problems.length ? 1 : 0);
