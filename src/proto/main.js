// Entry for the prototypes page: picks the vignette from the URL hash and wires the corner buttons.
// Switching vignettes reloads the page with the new hash: simple, and nothing can leak from one scene into the next.
import { ww2 } from './ww2.js';
import { breach } from './breach.js';
import { whiteout } from './whiteout.js';
import { drop } from './drop.js';
import { fields } from './fields.js';

const VIGNETTES = { ww2, breach, whiteout, drop, fields };
// the hash is the vignette name, optionally followed by options joined with hyphens (ww2-bocage-480-hi): look, lines, detail
const [wanted, ...options] = location.hash.replace('#', '').split('-');
const name = VIGNETTES[wanted] ? wanted : 'ww2';

for (const button of document.querySelectorAll('#ui button[data-go]')) {
  if (button.dataset.go === name) button.classList.add('on');
  button.addEventListener('click', () => {
    if (button.dataset.go === name) return;
    location.hash = button.dataset.go;
  });
}
addEventListener('hashchange', () => location.reload());

try {
  const app = VIGNETTES[name](options);
  app.start();
} catch (e) {
  document.getElementById('err').textContent = String(e && e.stack ? e.stack : e);
  throw e;
}
