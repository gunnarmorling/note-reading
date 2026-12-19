# Note reading

A sight-reading drill for the treble and bass clefs. It shows a short line of
notes, times how long you take to name each one, and brings the slow ones back
sooner.

Note names are German: the seventh degree is H, not B. Naturals only, so B —
which in that naming means B flat — is never an answer, and the B key is
unbound rather than taken as a synonym for H.

![The drill: one note on the grand staff with the answer keys under it, and
the day's record beside it — a bar per note against the slowest, with the
fastest two inside the second being aimed at.](screenshot.png)

No dependencies, no build step. The clef and notehead outlines come from
[Bravura](https://github.com/steinbergmedia/bravura) (Steinberg, SIL OFL 1.1),
inlined in `staff.js`. How it works: [ARCHITECTURE.md](ARCHITECTURE.md).

## Running it

Module imports need an origin, so `file://` won't do. Any static server works:

```
jwebserver -p 8000        # JDK 18+
python3 -m http.server    # if you'd rather
```

Open `http://localhost:8000/`. **It has to be loopback**: over `http://` at a
hostname or an IP address the microphone is not refused but absent —
`navigator.mediaDevices` is undefined and no prompt ever appears. Use
`localhost`, or put a certificate in front of it.

Tests run two ways, and check the same things:

```
node tests/run.js         # in a terminal
```

or open `/tests.html` in the browser and read the page. No packages are
installed for either — see [ARCHITECTURE.md](ARCHITECTURE.md#tests).

## The two decks

**Name the notes** takes letters; **Play the notes** takes a MIDI keyboard or
an acoustic piano through the microphone, and checks the octave too.

They are separate records: separate weights, separate history, and separate
targets — a second for naming, a second and a half for playing. Pooled, a note
you can name but cannot find reads as mastered, and that gap is the one worth
seeing. The letter keys are dimmed on the playing deck, where they have
nothing to answer: a letter cannot say which octave. A key played on a MIDI
keyboard while naming takes you to the playing deck, on a fresh line.

Worth following: **one deck per sitting.** The same stimulus with two response
mappings carries a real switching cost. Changing deck starts a fresh session.

## What gets asked

Each deck asks its own question, so each has its own controls, and changing
them on one leaves the other alone.

**Playing: which position.** `Position` is where your hands sit — two
five-finger spans, one per hand, the four a method book teaches:

| | left hand | right hand |
| --- | --- | --- |
| Middle C | F3–C4 | C4–G4, the thumbs sharing C4 |
| C | C3–G3 | C4–G4 |
| G | G2–D3 | G3–D4 |
| F | F2–C3 | F3–C4 |

`Octave` moves the same shape up or down, and each choice is named by the
notes it covers. `Reach` is how far outside the hands a note may fall: `Under
the fingers` is reading with no travel, `1 step` and `2 steps` a stretch or a
small shift, `Anywhere` the whole keyboard. C, G and F position leave two
notes between the hands; under the fingers they are skipped, and one step of
reach brings them in.

Times at different reach settings are not comparable — past the fingers, they
have moving your hand in them — and the drill cannot see whether a hand moved
or which finger played. It chooses what to ask; it does not watch what you
did.

`Custom`, at the end of the `Position` list, gives the playing deck the four
controls below instead, with limits of its own.

**Naming: which staff, and how far past it.** Three controls compose. `Clef`
picks one or both. `Ledger lines` adds lines either side of each staff, which
sets how far the drill can reach at all. `Lowest` and `Highest` clip that by
pitch — early on, `Lowest: C4` is most of what you want.

The limits offer only the notes the other two settings can draw: E2–A5 with
one ledger line, C2–C6 with two, G2–F5 with none (and a gap in the middle,
since neither staff reaches A3–E4 unaided). Change the clef or the ledger
lines and the limits follow as closely as the new set allows.

They can contradict each other without saying so: both clefs with nothing
below C4 is every note at or above middle C, all of them on the treble staff,
which leaves the bass staff empty and looks like a broken clef setting.

`Line`, on both decks, sets how many notes are on the staff at once, one to
four; three by default. Reading is mostly reading from the note before, a
third up, a step down, and a note shown on its own never has one. `One note`
is the drill as it always was.

## Answering

Answer the notes of a line left to right; the tinted band is on the one being
asked, and moves on as you answer. Click the keys or press C through H. A MIDI keyboard in Chrome or Edge takes
over as the input (Safari has no Web MIDI); an acoustic piano works through
the microphone.

Get one wrong and the line stops on that note until you answer it correctly.
It has already been scored — the first answer is the measurement, later
attempts change nothing and are not timed — so the wait is for the one moment
the name you have just been told and the note in front of you are both in
view.

**The first note of a line is not timed**, nor the note after a miss. Every
other note is timed from your answer to the one before it, which is the time
worth having: reading a note in context, not finding a line on a blank page. If a note
turns out to be unanswerable, changing any setting moves the drill on.

`Hear the note when I answer`, in the settings menu (the cog next to the
player), sounds what you typed at the octave nearest the note on screen, or
the key you pressed on a MIDI keyboard — most make no sound of their own. Off
by default, and never while the microphone is open: that would be a loop.

## Playing into a microphone

Choose `Microphone` in the playing deck's menu. Nothing is uploaded — there is
no network code in this app at all.

- **One note at a time**, letting the key come up in between. Two notes
  together are periodic at a third pitch and will be reported as that,
  confidently; with the pedal down, a note struck over a ringing one can come
  out as something neither of you played. Steady sounds are harmless: a note
  is only looked for on a rise in level, so a fan will never answer a trial.
- **Watch the meter** under the staff (it is on the microphone's row too).
  The mark is what the next strike has to clear: set by the room, and pushed
  up for a moment by every note you play, sinking back as that note decays.
  If the bar never reaches the mark, the microphone is closer to the room
  than to the piano.
- **Read the strike log** under the meter, newest first. Every strike the
  microphone noticed is there, including the ones that answered nothing:

  | | |
  | --- | --- |
  | `E4` | heard, amber if it was the right note and red if not |
  | `too quiet` | the level rose, but not past the room's threshold |
  | `no attack` | loud enough, but it rose over several frames rather than at once — most often a note struck while the last one was still ringing |
  | `overtaken` | the next note came before this one could be named |
  | `unclear`, `unsteady` | an attack, then no single clear pitch |
  | `between notes` | too near halfway between two semitones to call |
  | `E4 early` | heard fine, before there was a note to answer |

  Hover a strike for the numbers behind it. Legato is fine: a note struck
  while the last one still rings is heard by what it adds to the sound, not
  by how much louder the sound gets. The bass is where that is weakest —
  neighbouring low notes share most of their partials — so a missed strike
  there is most likely a quiet one next to a note still ringing.

`Test with four notes` puts C4 D4 E4 F4 on the staff for you to play over and
over, legato or not, and counts what the microphone made of each: heard,
missed, or heard as something else. A note that is not heard does not hold
the line up — play the next one and it is marked missed. Nothing is
recorded, and the drill waits until you stop. It is the way to tell a
detector problem from a reading one: with the notes known, every miss is the
microphone's.

`Record for debugging` records the microphone until you press `Stop and save`
under the staff (or five minutes pass), and saves one WAV file: the audio
exactly as it arrived, with a log inside it of everything the page did with
it — every frame the detector ran, every strike, every line and answer. It
plays in any audio player. To report a misheard note, record a stretch where
it happens and put the file in `tools/dsp/samples/`; `node
tools/dsp/replay.mjs <file>` plays it back through the detector. The
recording stays on your machine unless you send it somewhere.

`Tune to my piano` asks for five notes, three strikes each, and reports how
far off concert pitch you are. A piano untuned for years can sit half a
semitone flat, and past 50 cents every reading comes out a half step wrong —
which looks like a broken detector rather than a flat piano. Under 20 cents it
reports concert pitch and stores nothing.

## The record

Everything is in this browser's `localStorage`, one set per player, and
nowhere else. `Export` writes it to a file and `Import` reads one back, which
is also how a player moves between machines; import matches players by name
and replaces them wholesale rather than merging.

A **session** starts when you arrive at the page and ends when you arrive
again, change deck, or go half an hour without answering. There is nothing to
start or finish by hand. **The first answer of a session is never timed** — the
clock would be measuring you finding the keys.

The panel reads the record back over four spans: session, today, 7 days, 30
days. Rolling days, not calendar weeks. A few things about the rows are not
obvious:

- **A bar is that note's median against the slowest note in the same panel**,
  with a line at the speed to aim for; amber means inside it. Comparable
  within a panel, meaningless between two.
- **A bar and a time need a measurement, an accuracy needs only a trial**, so
  a note that was asked and answered wrongly shows `0%` and no time. `×n` is
  how many times it came up — a couple of tries makes a rough median, so the
  longer spans hold the real numbers.
- **The session line splits the median by hand** in a position — a note both
  thumbs share counts for both — and at middle C otherwise.
- **Faded rows are notes the range no longer asks for.** A span keeps what you
  practised over it, so narrowing the range leaves rows the drill will not
  come back to — and, being the ones you had least practice at, they sort to
  the top and read as your worst problems. They are faded rather than dropped,
  the way the cheat sheet fades what the limits exclude.
- **A note opens to how far the note before it was.** Click a row to split its
  times by the jump from the previous note in the line: staff steps when
  naming, semitones when playing. It separates *cannot read it* from *cannot
  get to it*, as far as distance can stand in for either — it cannot see a
  hand move. Notes on their own and first notes of a line have nothing before
  them, so with `Line` at one note there is nothing to show.

## Cheat sheet

The row under both columns shows the notes in play, named, on one grand staff;
on the playing deck it adds the same range on a keyboard. In a position the
keys under your hands are numbered with their fingers, 1 at each thumb, and
the keys in reach are tinted — that is the one place the drill says where to
put your hands. The toggle is remembered.

Middle C appears twice, in one column: piano music writes it either below the
treble staff or above the bass, depending on which hand takes it, and both are
lines you will meet. The drill draws it on either, at random — and likewise
A3 to E4 at two ledger lines.

**Answers you look up still count.** A note read off the cheat sheet comes
back fast and correct, which the scheduler takes for fluency and stops showing
you. Use it between trials, not during one — or `Start over` in the player
menu after a session spent with it open.

## Ear training

`Ear training` in the bar opens a second page, for hearing rather than
reading — run it the same way, at `http://localhost:8000/ear.html`. Four
exercises, all on a synthesised piano, so use headphones if you can:

- **Higher or lower.** Two notes; which way did it go? The gap follows your
  answers down to a semitone, or to 10 cents with `Finest`, and the round ends
  with the smallest gap you hear reliably. Or fix the gap and practise at it.
- **Intervals.** Two notes; name the interval — große Terz, Quinte and Oktave
  to start, one more each time you get 18 of the last 20. Ascending,
  descending, together, or all three. A missed interval offers the opening of
  a song that starts with it, and the panel lists which intervals you mix up.
- **Degrees.** Chords set a key, one note plays; which degree is it? 1, 3 and
  5 to start. After each answer the note steps to the nearest tonic, which is
  what each degree sounds like it wants to do.
- **Scales.** A major key is named; build its scale on the keyboard, with the
  fingering for either hand and `Play along` to practise it at the piano.
  Keys are added round the circle of fifths once each one in play is built
  cleanly in under 15 seconds three times without the step marks.

Note names are German here too, and so are the interval names. The record is
the chosen player's, kept beside the drill's. Neither page's microphone or
MIDI input is used for ear training yet.

## Developing with Claude

`docker-compose.yaml` runs [Claude Code](https://claude.com/claude-code) in a
container with this repository mounted at `/workspace`:

```
GH_TOKEN=… docker compose up -d --wait github-proxy
docker compose run --no-deps --rm --build claude
```

The proxy keeps running in the background, so later sessions need only the
second line, and no token in that shell.

If the proxy isn't coming up, `docker compose logs github-proxy` says why —
usually an unset `GH_TOKEN`.

Claude's settings and login persist in the `claude-config` volume.
