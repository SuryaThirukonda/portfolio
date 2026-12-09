# surya thirukonda - portfolio

Personal portfolio. Vanilla ES modules built with [Vite](https://vite.dev), with a live [three.js](https://threejs.org) scene behind the page. Deployed on Vercel (`vercel.json`), which runs `npm run build` and serves `dist/`.

```bash
npm install
npm run dev      # http://localhost:5178
npm run build    # production build into dist/
npm run preview  # serve the build
```

## Layout

- `index.html` - page structure: hero, Work timeline, Built (hackathons and projects), contact, dock, detail sheet, command palette
- `src/data.js` - all content: `WORK`, `PROJECTS`, `AWARDS`, links, and the GitHub settings
- `src/app.js` - theme, timeline, project grid and filters, detail sheets, command palette, live GitHub activity, dock
- `src/ascii.js` - the spinning ASCII "SURYA"
- `src/glass.js` - refraction filters for the liquid-glass surfaces (Chromium)
- `src/cursor.js` - the glass-bead cursor
- `src/scene/` - the three.js scene (`scene.js`), the glass name (`word.js`, with its distance field from `sdf.js`) and the GLSL (`shaders.js`)
- `src/styles.css` - every style, including the `.lg` liquid-glass system
- `public/assets/projects/<id>/` - screenshots for each project (`01.webp`, `02.webp`, ...) plus a `cover.webp` card image
- `src/dock/` - the dock icons, bundled into the page as data URIs
- `public/assets/` - headshot and résumé PDF

## Editing content

The timeline, cards, win chips and detail sheets all render from `src/data.js`. Roles in `WORK` render in order, and `research: true` adds a Research tag. To add a project, add one object to `PROJECTS` and drop its screenshots in `public/assets/projects/<id>/`. Each `images` entry is `[width, height, caption]` in file order. Projects with an `award` sort first. Projects without screenshots get a generated cover.

Detail sheets are deep-linkable: `/#/wishworld` opens WishWorld directly.

## Live data

The "Latest push" pill and the "Updated" labels on cards come from the public GitHub API at page load, cached in `localStorage` for 10 minutes. Repos listed in `GH_HIDE` (`autoapply`, `autobot`) never appear. If GitHub rate-limits a visitor, the page shows its cached copy; with no cache it falls back to the `SNAPSHOT` in `src/data.js`.

## The scene

One fixed WebGL canvas sits behind the page. The hero and the closing contact section are windows onto it; the Work and Built sections slide over it on an opaque panel, and the scene stops rendering while the panel covers the screen.

- **Ribbons** are strips of tinted glass swept along spline curves. Their centre lines drift through a slow noise field, so sweeps of each ribbon bend and travel down its length like a screensaver; each strip also twists about its own axis. The shading rounds the strip's cross-section like a lens and adds Fresnel reflections of a studio, sharp highlights, and polished edges with a faint spectral fringe. In light mode a second multiply pass filters whatever lies behind each ribbon through its colour, so overlapping ribbons deepen like stacked glass. They bend around the cursor and ripple where you click.
- **The glass name** is SURYA in liquid glass, floating in front of the ribbons beside the hero copy. The text is drawn to a canvas, turned into a signed distance field (Felzenszwalb's exact transform, then softened so strokes inflate into smooth tubes) and ray-marched inside a box, so the letters are real 3D glass. What lies behind is refracted through them from a copy of the ribbon render, with a little dispersion, plus studio reflections, highlights, a lit rim on dark and a soft drop shadow on light. It turns toward the cursor; a letter under the cursor lifts and swells, a click makes it jump and sends a wave through the glass, and it can be grabbed and turned, springing back when let go. Phones leave it out, since the hero copy fills the screen there.
- **Post** is bloom, then a finish pass with lens dispersion, a highlight shoulder, vignette and grain.

The palette comes from a macOS ribbon wallpaper: white-hot through yellow, orange and red, a thin teal line and a magenta edge. Light mode is the cream variant and dark mode the wallpaper on black; the two crossfade. The scene loads after first paint in its own chunk, lowers its pixel ratio on slow devices, holds still under reduced motion, and falls back to CSS gradients without WebGL2.

## Look

macOS-style throughout. On a mouse or trackpad the pointer is a small bead of glass that lenses what's under it, trails the pointer like a drop, swells over clickable things and narrows to a caret over text fields; touch devices keep the system pointer. A floating glass menu bar, a magnifying dock with squircle icons, glass buttons and pills, and a Spotlight-style palette (`/` or `⌘K`, `Ctrl K` elsewhere). The glass surfaces blur and saturate what is behind them, with a specular rim and a pointer sheen. On Chromium they also refract their backdrop through an SVG displacement filter.

Light mode by default; the moon button switches to dark and remembers the choice. Type is SF Pro Display / SF Pro Text / SF Mono, which render natively on Apple devices and anywhere they are installed. Apple's license doesn't allow serving SF as a web font, so other systems fall back to Inter.
