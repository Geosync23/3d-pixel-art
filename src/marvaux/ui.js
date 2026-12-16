// What the talk looks like: speaker bubbles, Reece's captions, the reply tap targets, the objective line, and toasts.
// All of it is HTML over the canvas (text is only legible there), positioned every frame from the scene.
//
// Bubbles: small, one or two lines, tagged with the speaker's name in his colour, pinned just above his head and nudged
// off the player's figure and off the centre of the screen. At most two show: the current line and the one before, fading.
// Captions (Reece's unspoken narration) are not a bubble: they sit in a strip under the objective.
import * as THREE from 'three';

const el = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  (parent || document.body).appendChild(e);
  return e;
};

/** opts: who (id -> { name, color }), anchor(speakerId, out) -> bool (false: nowhere to pin it), player(out). */
export function createTalkUI(app, opts) {
  const layer = document.getElementById('talk');
  const captionEl = document.getElementById('caption');
  const objectiveEl = document.getElementById('objective');
  const toastEl = document.getElementById('toast');
  const repliesEl = document.getElementById('replies');
  const ui = {};
  const head = new THREE.Vector3();
  const mine = new THREE.Vector3();
  // bubbles on screen: { node, entry, until, speaker, prev }
  let bubbles = [];
  let captionUntil = 0;
  let toastUntil = 0;

  ui.line = (entry, dur) => {
    const now = app.time;
    if (entry.speaker === 'caption') {
      captionEl.textContent = entry.text;
      captionEl.classList.add('on');
      captionUntil = now + dur + 0.4;
      return;
    }
    // the line before this one stays a moment, faded; anything older goes
    for (const b of bubbles) {
      if (b.prev) b.node.remove();
      else {
        b.prev = true;
        b.until = Math.min(b.until, now + 0.9);
        b.node.classList.add('prev');
      }
    }
    bubbles = bubbles.filter((b) => b.node.isConnected);
    const w = opts.who[entry.speaker] || { name: entry.speaker, color: '#fff' };
    const node = el('div', `bub ${entry.kind} ${entry.speaker === 'reece' ? 'me' : ''}`, layer);
    node.style.setProperty('--c', w.color);
    const who = el('b', '', node);
    who.textContent = w.name;
    if (entry.tag) el('i', '', node).textContent = entry.tag;
    el('span', '', node).textContent = entry.text;
    bubbles.push({ node, entry, until: now + dur + 0.35, speaker: entry.speaker, prev: false, placed: null });
  };
  ui.cut = (entry) => {
    for (const b of bubbles) if (b.entry === entry) b.until = app.time;
    if (entry.speaker === 'caption') captionUntil = app.time;
  };
  // The objective shows when it changes, then fades after a few seconds so it does not sit over the scene
  // (the owner: "at some point, pretty quickly, it needs to fade"). The text stays for the debug handle.
  let objectiveFade = 0;
  ui.objective = (text) => {
    objectiveEl.textContent = text;
    objectiveEl.classList.remove('pop', 'gone');
    void objectiveEl.offsetWidth;
    objectiveEl.classList.add('pop');
    clearTimeout(objectiveFade);
    objectiveFade = setTimeout(() => objectiveEl.classList.add('gone'), 4500);
  };
  ui.toast = (text, seconds = 3) => {
    toastEl.textContent = text;
    toastEl.classList.add('on');
    toastUntil = app.time + seconds;
  };

  // ---------- small words that hang in the scene for a moment: "click", "click-clack" ----------
  let floats = [];
  ui.float = (text, pos, seconds = 1.4) => {
    const node = el('div', 'float', layer);
    node.textContent = text;
    floats.push({ node, pos, until: app.time + seconds });
  };

  // ---------- reply tap targets ----------
  // A short stack beside Reece, on the side away from whoever asked. Each target is at least 44 px high and carries the
  // attitude as a small tag and the reply itself. A thin bar runs down the time left. Tapping one is never a move.
  let reply = null;
  ui.replyUI = {
    open(r, onChoose) {
      repliesEl.innerHTML = '';
      const bar = el('div', 'bar', repliesEl);
      el('u', '', bar);
      for (const o of r.options) {
        const btn = el('button', r.pressure ? 'big' : '', repliesEl);
        btn.dataset.key = o.key;
        el('i', '', btn).textContent = o.tag;
        el('span', '', btn).textContent = o.text;
        const pick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          onChoose(o.key);
        };
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', pick);
      }
      repliesEl.classList.add('on');
      reply = { r, bar: bar.firstChild };
    },
    close() {
      repliesEl.classList.remove('on');
      reply = null;
    },
    progress(k) {
      if (reply) reply.bar.style.width = `${Math.round(THREE.MathUtils.clamp(k, 0, 1) * 20) * 5}%`;
    },
    isOpen: () => !!reply,
  };

  // ---------- placing things, every frame ----------
  const place = () => {
    const now = app.time;
    if (now > captionUntil) captionEl.classList.remove('on');
    if (now > toastUntil) toastEl.classList.remove('on');
    for (const f of floats) {
      if (now > f.until) {
        f.node.remove();
        continue;
      }
      const s = app.toScreen(f.pos[0], f.pos[1], f.pos[2]);
      f.node.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`;
    }
    floats = floats.filter((f) => f.node.isConnected);
    opts.player(mine);
    const me = app.toScreen(mine.x, mine.y, mine.z);
    const top = 96;
    for (const b of bubbles) {
      if (now > b.until) {
        b.node.remove();
        continue;
      }
      if (!opts.anchor(b.speaker, head)) {
        // nowhere to pin it (a voice off screen): it sits under the caption strip
        head.set(mine.x, mine.y + 2.4, mine.z);
      }
      const s = app.toScreen(head.x, head.y + 0.42, head.z);
      const w = b.node.offsetWidth;
      const h = b.node.offsetHeight;
      let x = s.x - w / 2;
      let y = s.y - h - 8;
      if (b.speaker !== 'reece') {
        // keep it off the player's figure: slide it to the speaker's side of him
        const side = s.x >= me.x ? 1 : -1;
        const overlapX = x < me.x + 34 && x + w > me.x - 34;
        const overlapY = y < me.y + 20 && y + h > me.y - 96;
        if (overlapX && overlapY) x = side > 0 ? me.x + 38 : me.x - 38 - w;
      }
      // and off the dead centre of the screen, where the eye is on the ground ahead
      const cx = innerWidth / 2;
      const cy = innerHeight / 2;
      if (b.speaker !== 'reece' && Math.abs(x + w / 2 - cx) < 40 && Math.abs(y + h / 2 - cy) < 40) y = cy - 44 - h;
      // the line before, fading, steps up out of the way of the new one
      if (b.prev) y -= h + 6;
      x = THREE.MathUtils.clamp(x, 8, innerWidth - w - 8);
      y = THREE.MathUtils.clamp(y, top, innerHeight - h - 130);
      b.node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      b.placed = { x, y, w, h };
    }
    bubbles = bubbles.filter((b) => b.node.isConnected);
    if (reply) {
      // beside him, on the side away from the man who asked
      const asked = opts.anchor(reply.r.asks, head) ? app.toScreen(head.x, head.y, head.z) : { x: me.x - 1 };
      const w = repliesEl.offsetWidth;
      const h = repliesEl.offsetHeight;
      const right = asked.x <= me.x;
      let x = right ? me.x + 46 : me.x - 46 - w;
      if (x < 8 || x + w > innerWidth - 8) x = right ? me.x - 46 - w : me.x + 46;
      x = THREE.MathUtils.clamp(x, 8, innerWidth - w - 8);
      let y = THREE.MathUtils.clamp(me.y - h * 0.75, top, innerHeight - h - 130);
      // on a narrow screen there is no room beside him without covering the question: the stack goes under his feet
      if (innerWidth < 600) {
        x = THREE.MathUtils.clamp(me.x - w / 2, 8, innerWidth - w - 8);
        y = THREE.MathUtils.clamp(me.y + 92, top, innerHeight - h - 130);
      }
      repliesEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  };
  app.onTick(place);
  ui.bubbles = () => bubbles.map((b) => ({ speaker: b.speaker, text: b.entry.text, prev: b.prev, ...b.placed }));
  ui.clear = () => {
    for (const b of bubbles) b.node.remove();
    bubbles = [];
    captionEl.classList.remove('on');
  };
  return ui;
}

/** The stepped fade between sandboxes. fade.through(mid) darkens in four steps, runs mid() in the dark, and lifts. */
export function createFade(app, color) {
  const node = document.getElementById('fade');
  node.style.background = color;
  const fade = { t: -1, mid: null, half: 0.32, busy: false };
  fade.through = (mid) => {
    fade.t = 0;
    fade.mid = mid;
    fade.busy = true;
  };
  app.onTick((t, dt) => {
    if (fade.t < 0) return;
    const before = fade.t;
    fade.t += dt;
    if (before < fade.half && fade.t >= fade.half && fade.mid) {
      node.style.opacity = 1;
      const m = fade.mid;
      fade.mid = null;
      m();
    }
    const k = fade.t < fade.half ? fade.t / fade.half : 1 - (fade.t - fade.half - 0.12) / fade.half;
    node.style.opacity = Math.round(THREE.MathUtils.clamp(k, 0, 1) * 4) / 4;
    if (fade.t > fade.half * 2 + 0.12) {
      fade.t = -1;
      fade.busy = false;
      node.style.opacity = 0;
    }
  });
  return fade;
}
