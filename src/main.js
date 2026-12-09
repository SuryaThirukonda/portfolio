import { initApp } from './app.js';
import { initAscii } from './ascii.js';
import { initGlass } from './glass.js';
import { initCursor } from './cursor.js';

initApp();
initAscii();
initGlass();
initCursor();

/* The garden scene loads after the page is up, in its own chunk. */
const canvas = document.getElementById('gl');
const supportsWebGL2 = (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
})();
if (canvas && supportsWebGL2) {
  const start = () => import('./scene/garden.js')
    .then((m) => { window.__scene = m.startScene(canvas); })
    .catch((err) => {
      console.warn('Scene unavailable:', err);
      document.documentElement.classList.add('no-webgl');
    });
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 600 });
  else setTimeout(start, 120);
} else {
  document.documentElement.classList.add('no-webgl');
}
