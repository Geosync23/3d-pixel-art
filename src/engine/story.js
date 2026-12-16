// A small story runner for a walk-and-examine adventure. It knows nothing about three.js or about this particular story:
// it is handed data (speakers, hotspots, beats; see src/story/proof-of-life.js for the format) and a host object, and it
// owns the speech bubble, the objective line and the title card in the page.
//
// The host (src/city.js) provides:
//   host.anchor(speakerId)      -> { x, y } in screen pixels: where that speaker's head is right now
//   host.zone(name, spawnKey)   -> change location (the host fades, teleports and cuts the camera)
//   host.sit(on)                -> sit the player character down, or stand her up
//   host.ended()                -> the title card is up
//
// The host calls:
//   story.update(t, dt, where)  every frame, where = { zone, x, z } for the player
//   story.tap()                 on any tap while story.busy is true (finishes the line being typed, or moves to the next)
//   story.trigger(hotspotId)    when the player has walked up to a hotspot
//   story.hotspots(zone)        the hotspots that are live in this zone right now (flags applied), each with .seen
const TYPE_SPEED = 38;      // characters a second
const HOLD = 2.6;           // seconds a finished line stays up before it moves on by itself...
const HOLD_PER_CHAR = 0.06; // ...plus this much for every character, so long lines get longer

export function createStory({ speakers, hotspots, beats, title }, host) {
  const el = (id) => document.getElementById(id);
  const ui = { say: el('say'), name: el('sayN'), a: el('sayA'), b: el('sayB'), obj: el('obj'), goal: el('objGoal'), clock: el('objClock'), card: el('card'), cardTitle: el('cardTitle') };
  const flags = new Set();
  const done = new Set();     // ids of beats that have played
  const seen = new Set();     // ids of hotspots that have been examined
  let queue = [];             // actions still to run in the beat that is playing
  let line = null;            // the line on screen: { who, text, t0, full }
  let waitUntil = 0;          // a pause between actions
  let now = 0;
  let ended = false;
  let started = false;

  const flagsOk = (o) => (o.if || []).every((f) => flags.has(f)) && !(o.not || []).some((f) => flags.has(f));
  const playable = (b) => flagsOk(b) && !(b.once && done.has(b.id));

  function play(beat) {
    done.add(beat.id);
    queue = beat.run.slice();
    next();
  }

  // run actions until one of them needs time (a line of speech, a wait, a change of zone)
  function next() {
    line = null;
    while (queue.length) {
      const [kind, a, b] = queue.shift();
      if (kind === 'say') {
        line = { who: a, text: b, t0: now, full: false, shown: -1 };
        showBubble(a);
        return;
      }
      if (kind === 'wait') {
        waitUntil = now + a;
        hideBubble();
        return;
      }
      if (kind === 'zone') {
        waitUntil = now + (host.zone(a, b) || 1.2);
        hideBubble();
        return;
      }
      if (kind === 'flag') flags.add(a);
      if (kind === 'goal') setGoal(a);
      if (kind === 'clock') setClock(a);
      if (kind === 'sit') host.sit(a);
      if (kind === 'card') {
        ended = true;
        queue = [];
        hideBubble();
        showCard();
        return;
      }
    }
    hideBubble();
  }

  function showBubble(who) {
    const sp = speakers[who] || {};
    ui.say.className = 'on' + (who === 'ines' ? '' : sp.paper ? ' paper' : ' npc');
    ui.name.textContent = sp.name || '';
    ui.name.style.display = sp.name ? 'block' : 'none';
  }
  function hideBubble() {
    ui.say.classList.remove('on', 'full');
  }
  function setGoal(text) {
    ui.goal.textContent = text;
    ui.obj.classList.add('on');
    // a short flash so a new objective is noticed
    ui.obj.classList.remove('new');
    void ui.obj.offsetWidth;
    ui.obj.classList.add('new');
  }
  function setClock(text) {
    ui.clock.textContent = text;
    ui.obj.classList.add('on');
  }
  function showCard() {
    ui.cardTitle.textContent = title;
    ui.card.classList.add('on');
    ui.obj.classList.remove('on');
    host.ended && host.ended();
  }

  const story = {
    flags, done, seen,
    get busy() { return !ended && (!!line || queue.length > 0 || now < waitUntil); },
    get ended() { return ended; },
    get line() { return line; },

    // a tap during dialogue: finish typing, or go to the next line
    tap() {
      if (!line) return;
      if (!line.full) line.t0 = now - line.text.length / TYPE_SPEED - 0.01;
      else next();
    },

    trigger(id) {
      if (story.busy || ended) return false;
      const beat = beats.find((b) => b.tap === id && playable(b));
      if (!beat) return false;
      seen.add(id);
      play(beat);
      return true;
    },

    hotspots(zone) {
      return hotspots.filter((h) => h.zone === zone && flagsOk(h));
    },

    update(t, dt, where) {
      now = t;
      if (ended) return;
      if (line) {
        const n = Math.min(line.text.length, Math.floor((t - line.t0) * TYPE_SPEED));
        if (n !== line.shown) {
          line.shown = n;
          ui.a.textContent = line.text.slice(0, n);
          ui.b.textContent = line.text.slice(n);
        }
        if (!line.full && n >= line.text.length) {
          line.full = true;
          line.tFull = t;
          ui.say.classList.add('full');
        }
        if (line.full && t - line.tFull > HOLD + line.text.length * HOLD_PER_CHAR) next();
        place(line.who);
        return;
      }
      if (queue.length) {
        if (t >= waitUntil) next();
        return;
      }
      if (t < waitUntil) return;
      // nothing is playing: see whether something should start by itself
      for (const b of beats) {
        if (b.tap || !playable(b)) continue;
        if (b.zone && b.zone !== where.zone) continue;
        if (b.start) {
          if (started || t < 1.6) continue;
          started = true;
        } else if (b.area) {
          const [x0, x1, z0, z1] = b.area;
          if (where.x < x0 || where.x > x1 || where.z < z0 || where.z > z1) continue;
        } else if (!b.auto) continue;
        play(b);
        return;
      }
    },

    // testing hooks: jump straight to a state
    setFlags(list) { for (const f of list) flags.add(f); },
    skip() { while (story.busy && !ended) { if (line) next(); else if (queue.length) next(); else waitUntil = 0; } },
  };

  // put the bubble above the speaker's head, keep it on screen, and point its tail at them
  function place(who) {
    const p = host.anchor(who);
    const w = ui.say.offsetWidth;
    const h = ui.say.offsetHeight;
    const bx = Math.min(Math.max(p.x + w * 0.18, w / 2 + 10), innerWidth - w / 2 - 12);
    const by = Math.min(Math.max(h + 58, p.y - 16), innerHeight - 70);
    ui.say.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -100%) rotate(${who === 'ines' ? -1.2 : 0.8}deg)`;
    ui.say.style.setProperty('--tx', `${Math.min(Math.max(p.x - bx + w / 2, 18), w - 18).toFixed(1)}px`);
  }

  return story;
}
