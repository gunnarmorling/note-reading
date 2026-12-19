# Ear training

Brings the ear trainer that was prototyped as a single page (`ear-legacy.html`,
copied in unchanged) into this app, and then lets it answer from the piano.

The prototype has five exercises:

- **Higher or lower**: an adaptive 2-down-1-up staircase down to 10 cents, or a fixed gap.
- **Name the interval**: starts with three intervals and adds one at 18 of the last 20 right, ascending, descending or harmonic. It also has mix-ups, song openings for each interval, and your own song hints.
- **Scale degrees**: an I–IV–V–I cadence, then one note; you name its degree and hear it resolve to the tonic.
- **Scales**: build major scales on the on-screen keys in circle-of-fifths order, with three help levels and fingering for either hand.
- **A daily practice timer and history.**

It is one 55 KB file of globals, with its own synth, keyboard drawing and storage, and no tests.

## Agreed

- **A separate page first.** `ear.html` is linked from the bar, and the reading drill is left alone until stage 2.
- **The ear items run on `scheduler.js`** (stage 3). The "18 of the last 20" rule decides which items are in play; the scheduler decides which of those is asked next.
- **No history is carried over** from the prototype.
- **The repo's existing rules apply:** no dependencies, no build step, no network, German note names, the existing palette, pure modules with assertions in `tests/assertions.js`, and a boot test in `tests/smoke.js`.

## Stage 1: port the prototype as modules

The behaviour stays the same. Only the structure, the look and the tests change.

| Module | What moves into it | Pure |
| --- | --- | --- |
| `intervals.js` | interval table, spelling (letter steps, root alternatives so no double accidentals), weighted pick, unlock rule | yes |
| `staircase.js` | coarse and fine gap ladders, 2-down-1-up, reversals, estimate, floor detection, fixed-gap advice | yes |
| `degrees.js` | degree order, cadence voicings, resolution paths, the feel of each degree | yes |
| `scales.js` | the twelve keys in circle-of-fifths order, spellings, fingerings, step pattern, "secure" rule, help levels | yes |
| `songs.js` | song openings, ascending and descending, as offsets and durations | yes |
| `synth.js` | the piano tone: partials with inharmonicity, hammer noise, compressor; chords; a click | no |
| `keyboard.js` | the on-screen keyboard: lit keys, the two numbered notes, step tags, finger numbers, timed lighting | builds SVG, like `staff.js` |
| `ear.js` | the page: tabs, rounds, feedback, controls, timer, record | no |

**Dropped:**
- the artifact host's hot reload and search metadata
- Google Fonts
- the English/German switch: names are German only, using `notes.js`'s convention and extended with Cis, Es, B and so on

**Storage:** `sightread.p.<id>.ear.v1` for the active player, read through `storage.js`, so the player menu covers it.

**Look:** the palette and type rules from `style.css` and ARCHITECTURE.md's "The look"; the keyboard is drawn on the cream sheet.

**Tests:**
- every interval spelled from every root in both directions, with no double accidentals
- the staircase's reversals, estimate and floor on fixed answer sequences
- the unlock rule at 17 and at 18 of 20
- the fingering tables (eight fingers per key and hand; the thumb lands where the method books put it)
- the resolution paths, and that every degree ends on a tonic
- the scale "secure" rule ignoring tries made with step marks
- a smoke boot of `ear.html` answering one question in each exercise

**Docs:** an "Ear training" section in ARCHITECTURE.md, and a paragraph and a run note in README.md.

`ear-legacy.html` stays in the repo as a reference for the prototype's look: its colours and its large, rounded buttons.

## Stage 2: one shell

**The look** takes two things from the prototype (`ear-legacy.html`):
- **Answer buttons:** everything you answer with uses the prototype's large, rounded, filled buttons. That covers the drill's letter keys and every ear exercise's answers. Settings keep the quiet tinted style.
- **A third hue:** blue, used only for the first note or the reference. Red stays for wrong and amber for right or current. ARCHITECTURE.md's "The look" is updated to match.

- **The bar** gets an area switch: Read · Hear · Scales. Each area has its own decks (Read: Name / Play; Hear: Higher or lower / Interval / Degree; Scales), and the controls of the deck on show, through `paintControls` as now.
- **Shared across areas:** the player menu, the settings cog and the MIDI/microphone split button.
- **The staff** shows the answer to an interval or degree question beside the keyboard.
- **The keyboard:** `staff.js` `keyMap` and `keyboard.js` become one.
- **`ear.html`** is removed once everything on it is in `index.html`. No redirect is kept for it.

## Stage 3: cards and the record panel

- Every ear item becomes a card, keyed by how it was answered as reading cards are: `heard:iv-up-7`, `heard:deg-5`, `played:iv-down-3`, `played:scale-G`.
- Answers are timed from the end of the stimulus. The scheduler's weighting (latency plus errors) replaces the prototype's miss counts.
- Higher or lower stays outside the cards. Its staircase is already the measurement.
- The record panel's spans and rows show ear decks too: one row per interval, degree or key.

## Stage 4: answering from the piano

**Decks:**
- Play the interval back: the first note is given, the answer is the second note, octave included.
- Play the scale: follows the strikes like `followLine`, and reports how even the timing was.
- Find the degree.

MIDI works for all three without the problem below.

**`audio.js` must not take the app's own sound for an answer.** A strike whose attack falls inside a playback window, or inside its release, is dropped and reported as `own`. The page suggests headphones. Tested with synthesised notes over synthesised playback.

**Out of scope:** singing. The detector wants a hammer attack, and a sung note is a `gradual` swell. A slower pitch tracker for the voice would be its own piece of work.

## Open

- Whether higher or lower belongs on the record panel at all, or only in its own history line.
