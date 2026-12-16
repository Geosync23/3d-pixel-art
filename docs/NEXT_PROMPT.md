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

## What I want to do next

I think this 3D pixel-art engine is really well executed, and I want to find out what kind of game it suits best. So the next
phase is **prototyping it in several genres**, side by side, before committing to one. Each prototype is a small playable
vignette that shows the look and one core mechanic in that genre. They should be quick to compare, not finished games.

The genres I have in mind:

1. **World War II, narrative-heavy, with cover mechanics.** Foxhole gameplay: digging in, moving between cover, staying low.
   It tells a story; the cover system is what makes it interesting to play.
2. **Tactical entry strategy.** An isometric game about planning and executing an entry into a building, room by room.
3. **Detective.** This is the direction the current demo already points in: you go to crime scenes and poke around, there's a
   story, maybe a small open world. I'd like this one a bit less noir than the demo is now. The trench coat, fedora and
   world-weary monologue are placeholders, and the character should be redesigned.
4. **Maybe something else.** If you see a genre this look would suit especially well, pitch it.

All of them stay isometric and keep the pixel-art look.

For the detective direction specifically, I had already described what a fuller version would be, and it still stands as that
prototype's target: a more complete introduction chapter in which the player walks him along the street, into his building and
all the way into his office, which is fully modelled, and the story continues there, told by where he is and what he does and
not by a timer. A vertical slice and a little more: a hypothetical start to a game. The current story text is placeholder,
though I liked its restraint: an interesting set-up like the opening of a film, not too pulpy. Later that world would grow
upward (more levels) and then outward by a few blocks.

## How I'd like you to start

Don't start building straight away. First come back to me with a short proposal I can react to:

- For each genre, a one-paragraph pitch for its vignette: the setting, what the player does in the first minute, the one
  mechanic it proves, and what it would look like in this engine (palette, lighting, time of day, what the camera sees).
- What can be shared between them and what has to be built per genre. The rendering look in `src/pixel-look.js` is already
  reusable. Almost everything else is tangled into one demo file, `src/city.js`. I expect some groundwork is needed to pull out
  a common base (rendering, character rig and movement, input, camera, sound, story bubbles) so each prototype is a separate
  scene on top of it. Tell me how much, and keep it to what the prototypes need.
- The order you'd build them in and why, in steps I can check one at a time, with what I'll be able to see after each step.
- How I'll compare them: I'd like one page where I can switch between the prototypes, the same way the current demo lets me
  cycle colour looks from a corner button.

Once I've picked, build in those steps and show me each one.

## Things to know

- This engine came out of another project of mine, a tactical soldier game, and `src/model-kit.js` still contains parts from it:
  a posable human with combat stances and two-handed weapon holds, and a rifle builder. The current demo doesn't use them, but
  they are a head start for the WWII and tactical-entry prototypes.
- The current demo should keep working throughout. It is the baseline and the start of the detective prototype.

## Things to hold on to

- The pixel-art look and its art rules in `README.md`. Readability at low resolution comes first. Each genre needs its own
  palette built the way the README describes; the existing ones are tuned for a neon city at night.
- The performance budget in the handoff, especially the limit on real lights. Nobody has measured this on a phone yet; please
  do, or tell me how to, before any scene gets much heavier.
- Check your work by building and looking at screenshots, and tell me plainly what you could not verify. The previous session
  could not hear the audio or see motion, only still frames.
- Any new sound or art from outside must be public domain or similarly free to use, with the source recorded next to it, the way
  `src/audio/CREDITS.md` does it. I strongly dislike synthesised white-noise ambience; use real recordings.
- Keep each build a single self-contained HTML file unless there is a good reason not to.
- I like being able to switch between versions from a corner button and compare, more than having one replaced by another.
- Keep `docs/HANDOFF.md` up to date as you change how things work, so the project can be handed on again.
