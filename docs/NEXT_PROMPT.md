# Starting prompt for the next session

Paste everything below the line into a new session that has this repository attached. Edit anything in it first: it is written
in the owner's voice from what was said at the end of the last session, and the bracketed notes mark choices that were left open.

---

I'm picking up a project from another account. It's a browser tech demo: a rainy near-future city street rendered in real 3D
with three.js and shown as pixel art. You walk a man in a trench coat down the street while his thoughts type out in speech
bubbles, with traffic, a bus, shops you can see into, generated music and recorded rain.

Everything is in this repository on the branch `claude/admiring-dirac-wpvvlo` (there is no `main` yet). Before you do anything
else, read `docs/HANDOFF.md` in full, then `README.md`, then skim `src/city.js`. The handoff explains how the world is laid out,
how every system works, what the performance limits are, and what is rough. `CLAUDE.md` has the short list of rules that are easy
to break. Then build it and look at it (`npm install`, `npm run build`, `node tools/shot.js`), and publish the current build as a
page I can open, so we are both looking at the same starting point. The page from the old account did not come with the repo.

## Where we're going

What exists is a look-and-feel demo. I want to turn it into the hypothetical opening of a game: an introduction chapter that is
a vertical slice and a little more. It may not end up being how the real game starts, so treat it as a strong theoretical
start, not a commitment.

Three things are changing.

**1. Tone: less noir.** The demo leans on noir: trench coat, fedora, cigarette, rain, a world-weary monologue. I like the city
and the pixel look and want to keep both, but I want the feel to move away from noir pastiche. I have not decided what it moves
toward. [Owner: say here what you want instead if you know, for example warmer, stranger, funnier, more hopeful, more sci-fi.
Otherwise leave this and let the session propose.]

**2. A redesigned main character.** The trench-coat man is a placeholder. I want a new design that fits the new tone and still
reads clearly at about 20 pixels tall, with a walk that has as much personality as the current one. The current walk is slow
and plodding; the new one should suit whoever the new character is.

**3. A real introduction, ending inside his office.** Right now he can only walk along the street and the story is two
placeholder monologues on a timer. I want a more complete introduction in which the player walks him along the street, to his
building, and all the way into his office, which is fully modelled, and the story continues there. Write new story text for
this. The existing lines are placeholders and can go, though I liked their restraint: an interesting set-up like the opening of
a film, not too pulpy.

Later, after the introduction works, we will grow the city: first upward (more vertical, more levels), then outward by a few
blocks. That is not part of this first step. Don't build toward it yet beyond not painting us into a corner.

## How I'd like you to start

Don't start building straight away. First come back to me with a short proposal I can react to:

- Two or three directions for the new tone, each with a one-paragraph pitch for the introduction chapter in that tone: who he
  is, what happens between the street and sitting down in the office, and the hook it ends on.
- For each, a sketch of the character redesign in words (silhouette, colours, one distinguishing feature, how he moves).
- Your plan for the build, in steps I can check one at a time, with what I'll be able to see at the end of each step.
- Anything in the current code you think has to be reworked before this can be built well. The handoff lists the previous
  session's own recommendations (splitting `src/city.js`, adding a notion of separate interior spaces, replacing the timed
  monologue with trigger-driven story beats, giving the character real pathfinding). I'm open to that groundwork if you can
  show it pays for itself, but I want to see the introduction taking shape early, not a long refactor first.

Once I pick a direction, build it in those steps and show me each one.

## What the finished introduction should have

- The player can walk from a starting point on the street to the office building, go in, and reach the office, in one
  continuous playable sequence. How the trip between the front door and the office is handled (stairs, a lift, a cut) is yours
  to propose.
- The office is a modelled interior at the same level of care as the shop interiors, or better, and the character can walk
  around inside it. It should say something about who he is.
- The story is told through that journey: lines triggered by where he is and what he does, not by a clock. It continues once he
  is inside, and ends on something that makes you want the next scene.
- The camera handles the move indoors gracefully. The orbiting sweep in the demo was only there to show off that the scene is
  3D; keep, change or drop it as suits the introduction.
- Sound still works, starting on the first tap. The music was written as noir-synth and will probably need to shift with the
  tone. The rain recording is public domain and I like it; use it where it still fits, and think about how it should sound
  from indoors.
- The three switchable looks and the resolution toggle stay available while we're still exploring, unless they get in the way.

## Things to hold on to

- The pixel-art look and its art rules in `README.md`. Readability at low resolution comes first.
- The performance budget in the handoff, especially the limit on real lights. Nobody has measured this on a phone yet; please
  do, or tell me how to, before the scene gets much heavier.
- Check your work by building and looking at screenshots, and tell me plainly what you could not verify. The previous session
  could not hear the audio or see motion, only still frames.
- Any new sound or art from outside must be public domain or similarly free to use, with the source recorded next to it, the way
  `src/audio/CREDITS.md` does it.
- Keep the build a single self-contained HTML file unless there is a good reason not to.
- Keep `docs/HANDOFF.md` up to date as you change how things work, so the project can be handed on again.

One housekeeping item: please create a `main` branch from the current work and tell me, so future work has somewhere normal to
branch from.
