import { initApp } from './app.js';
import { initAscii } from './ascii.js';
import { initGlass } from './glass.js';
import { initCursor } from './cursor.js';

initApp();
initAscii();
initGlass();
initCursor();

/* The 3D scene loads after the page is up, so content never waits on three.js. */
const canvas = document.getElementById('gl');
const supportsWebGL2 = (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
})();
if (canvas && supportsWebGL2) {
  const start = () => import('./scene/scene.js')
    .then((m) => { window.__scene = m.startScene(canvas); })
    .catch((err) => {
      console.warn('3D scene unavailable:', err);
      document.documentElement.classList.add('no-webgl');
    });
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 600 });
  else setTimeout(start, 120);
} else {
  document.documentElement.classList.add('no-webgl');
}
