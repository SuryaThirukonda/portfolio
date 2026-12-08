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
- `src/scene/` - the three.js scene (`scene.js`) and its GLSL (`shaders.js`)
- `src/styles.css` - every style, including the `.lg` liquid-glass system
- `public/assets/projects/<id>/` - screenshots for each project (`01.webp`, `02.webp`, ...) plus a `cover.webp` card image
- `public/dock/` - the dock icons
- `public/assets/` - headshot and résumé PDF

## Editing content

The timeline, cards, win chips and detail sheets all render from `src/data.js`. Roles in `WORK` render in order, and `research: true` adds a Research tag. To add a project, add one object to `PROJECTS` and drop its screenshots in `public/assets/projects/<id>/`. Each `images` entry is `[width, height, caption]` in file order. Projects with an `award` sort first. Projects without screenshots get a generated cover.

Detail sheets are deep-linkable: `/#/wishworld` opens WishWorld directly.

## Live data

The "Latest push" pill and the "Updated" labels on cards come from the public GitHub API at page load, cached in `localStorage` for 10 minutes. Repos listed in `GH_HIDE` (`autoapply`, `autobot`) never appear. If GitHub rate-limits a visitor, the page shows its cached copy; with no cache it falls back to the `SNAPSHOT` in `src/data.js`.

## The scene

One fixed WebGL canvas sits behind the page. The hero and the closing contact section are windows onto it; the Work and Built sections slide over it on an opaque panel, and the scene stops rendering while the panel covers the screen.

- **Ribbons** are flat strips swept along spline curves, twisted about their own axis and rolled by a travelling wave, so they show their face and edge like satin. They are lit with wrapped diffuse, an anisotropic highlight and a Fresnel rim. They bend around the cursor and ripple where you click.
- **The glass drop** is a displaced sphere that springs after the cursor and stretches with speed. It refracts the rendered ribbons with chromatic dispersion and reflects a softbox.
- **Post** is bloom, then a finish pass with lens dispersion, a highlight shoulder, vignette and grain.

The palette comes from a macOS ribbon wallpaper: white-hot through yellow, orange and red, a thin teal line and a magenta edge. Light mode is the cream variant and dark mode the wallpaper on black; the two crossfade. The scene loads after first paint in its own chunk, lowers its pixel ratio on slow devices, holds still under reduced motion, and falls back to CSS gradients without WebGL2.

## Look

macOS-style throughout. A floating glass menu bar, a magnifying dock with squircle icons, glass buttons and pills, and a Spotlight-style palette (`/` or `⌘K`, `Ctrl K` elsewhere). The glass surfaces blur and saturate what is behind them, with a specular rim and a pointer sheen. On Chromium they also refract their backdrop through an SVG displacement filter.

Light mode by default; the moon button switches to dark and remembers the choice. Type is SF Pro Display / SF Pro Text / SF Mono, which render natively on Apple devices and anywhere they are installed. Apple's license doesn't allow serving SF as a web font, so other systems fall back to Inter.
