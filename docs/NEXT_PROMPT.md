# Starting prompt for the next session

Paste everything below the line into a new session that has this repository attached. It is written in the owner's voice from
what was said at the end of the last session. Edit anything in it first.

---

I'm picking up a project from another account. It's a browser tech demo: a rainy near-future city street rendered in real 3D
with three.js and shown as pixel art. You walk a man in a trench coat down the street while his thoughts type out in speech
bubbles, with traffic, a bus, shops you can see into, generated music and recorded rain.

Everything is in this repository on the branch `claude/admiring-dirac-wpvvlo` (there is no `main` yet). Before you do anything
else, read `docs/HANDOFF.md` in full, then `README.md`, then skim `src/city.js`. The handoff explains how the world is laid out,
how every system works, what the performance limits are, and what is rough. `CLAUDE.md` has the short list of rules that are easy
to break. Then build it and look at it (`npm install`, `npm run build`, `node tools/shot.js`), and publish the current build as a
page I can open, so we are both looking at the same starting point. The page from the old account did not come with the repo.
Please also create a `main` branch from the current work and tell me, so future work has somewhere normal to branch from.

## The plan, in order

**First: turn the demo into the opening of a detective game, with a new look and feel.**
**After that: prototype the same engine in other genres.**

## Part 1: the detective introduction (do this first)

What exists is a look-and-feel demo. I want it to become the hypothetical opening of a game: an introduction chapter that is a
vertical slice and a little more. It may not end up being how the real game starts, so treat it as a strong theoretical start,
not a commitment. The game it points at: a detective who goes to crime scenes and pokes around, with a story, and maybe a small
open world.

Three things change.

**A different look and feel, not classic noir.** The demo leans on noir: trench coat, fedora, cigarette, a world-weary
monologue. I like the city and the pixel look and want to keep both, but I want to get away from the classic noir thing. I have
not decided what replaces it, so I want you to propose directions.

**A redesigned detective.** The trench-coat man is a placeholder. I want a new character who fits the new feel and still reads
clearly at about 20 pixels tall, with a walk that has as much personality as the current one. The current walk is slow and
plodding; the new one should suit whoever the new character is.

**A real introduction that ends inside the office.** Right now he can only walk along the street, and the story is two
placeholder monologues on a timer. I want the player to walk the detective along the street, into the building and all the way
into the office, which is fully modelled, with the story continuing there. Write new story text. The existing lines are
placeholders and can go, though I liked their restraint: an interesting set-up like the opening of a film, not too pulpy.

Later this world will grow upward (more levels), then outward by a few blocks. Not now; just don't paint us into a corner.

### How I'd like you to start

Don't start building straight away. First come back to me with a short proposal I can react to:

- Two or three directions for the new look and feel. For each: a one-paragraph pitch for the introduction in that feel (who the
  detective is, what happens between the street and sitting down in the office, the hook it ends on), a sketch of the character
  in words (silhouette, colours, one distinguishing feature, how they move), and what changes on screen (palette, light, weather,
  music).
- Your plan for the build, in steps I can check one at a time, with what I'll be able to see at the end of each step.
- Anything in the current code that has to be reworked first. The handoff lists the previous session's recommendations
  (splitting `src/city.js`, adding separate interior spaces, replacing the timed monologue with story beats triggered by where he
  is, giving the character pathfinding). I'm open to that groundwork where it pays for itself, and it should be done with Part 2
  in mind, but I want to see the introduction taking shape early, not a long refactor first.

Once I pick a direction, build it in those steps and show me each one.

### What the finished introduction should have

- One continuous playable sequence from a starting point on the street to the office building, inside, and into the office. How
  the trip between the front door and the office is handled (stairs, a lift, a cut) is yours to propose.
- The office is a modelled interior at the same level of care as the shop interiors, or better. The character can walk around in
  it, and it says something about who they are.
- The story is told through the journey: lines triggered by where the character is and what they do, not by a clock. It
  continues inside, and ends on something that makes you want the next scene.
- The camera handles going indoors gracefully. The orbiting sweep in the demo was only there to show the scene is 3D; keep,
  change or drop it.
- Sound still starts on the first tap. The music was written as noir-synth and should change with the feel. The rain recording
  is public domain and I like it; use it where it still fits, and think about how it sounds from indoors.
- The switchable looks and the resolution toggle stay available while we're exploring, unless they get in the way. I'd like to
  be able to switch between the old feel and the new one from a corner button to compare.

## Part 2: other genres (after Part 1)

I think this 3D pixel-art engine is really well executed, and I want to find out what else it suits. Once the detective
introduction is in good shape, I want to prototype it in other genres, side by side. Each prototype is a small playable vignette
that shows the look and one core mechanic. Quick to compare, not finished games. All stay isometric and keep the pixel-art look.

1. **World War II, narrative-heavy, with cover mechanics.** Foxhole gameplay: digging in, moving between cover, staying low. It
   tells a story; the cover system is what makes it interesting to play.
2. **Tactical entry strategy.** An isometric game about planning and executing an entry into a building, room by room.
3. **Maybe something else.** If you see a genre this look would suit especially well, pitch it.

Don't build these yet. When we get there, I'll want a pitch per genre, what can be shared with the detective work, and one page
where I can switch between prototypes. Useful to know now: this engine came out of another project of mine, a tactical soldier
game, and `src/model-kit.js` still has parts from it (a posable human with combat stances and two-handed weapon holds, and a
rifle builder). The demo doesn't use them, but they are a head start for both of these.

## Things to hold on to

- The pixel-art look and its art rules in `README.md`. Readability at low resolution comes first. A new feel needs its own
  palette built the way the README describes; the existing ones are tuned for a neon city at night.
- The performance budget in the handoff, especially the limit on real lights. Nobody has measured this on a phone yet; please do,
  or tell me how to, before the scene gets much heavier.
- Check your work by building and looking at screenshots, and tell me plainly what you could not verify. The previous session
  could not hear the audio or see motion, only still frames.
- Any new sound or art from outside must be public domain or similarly free to use, with the source recorded next to it, the way
  `src/audio/CREDITS.md` does it. I strongly dislike synthesised white-noise ambience; use real recordings.
- Keep the build a single self-contained HTML file unless there is a good reason not to.
- I like being able to switch between versions from a corner button and compare, more than having one replaced by another.
- Keep `docs/HANDOFF.md` up to date as you change how things work, so the project can be handed on again.
