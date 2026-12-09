# surya thirukonda - portfolio

Personal portfolio. Vanilla ES modules built with [Vite](https://vite.dev), with a live WebGL scene behind the page: a moonlit garden pond drawn like a woodblock print. Deployed on Vercel (`vercel.json`), which runs `npm run build` and serves `dist/`.

```bash
npm install
npm run dev      # http://localhost:5178
npm run build    # production build into dist/
npm run preview  # serve the build
```

## Layout

- `index.html` - page structure: hero, Work timeline, Built (hackathons and projects), contact, detail sheet, command palette
- `src/data.js` - all content: `WORK`, `PROJECTS`, `AWARDS`, links, and the GitHub settings
- `src/app.js` - theme, timeline, project grid and filters, detail sheets, command palette, live GitHub activity, scroll reveals and progress
- `src/ascii.js` - the hero's "Hi, I'm Surya." in ASCII, drawn on a canvas that the scene reads back for its reflection
- `src/glass.js` - refraction filters for the liquid-glass surfaces (Chromium)
- `src/cursor.js` - the glass-bead cursor
- `src/scene/` - the garden scene: `garden.js` (WebGL 2 setup, the scroll-driven view, pointer, lily-pad, firefly and koi motion) and `garden.glsl.js` (the fragment shader that draws it)
- `src/styles.css` - every style, including the `.lg` liquid-glass system
- `public/assets/projects/<id>/` - screenshots for each project (`01.webp`, `02.webp`, ...) plus a `cover.webp` card image
- `public/assets/` - headshot and résumé PDF

## Editing content

The timeline, cards, win chips and detail sheets all render from `src/data.js`. Roles in `WORK` render in order, and `research: true` adds a Research tag. To add a project, add one object to `PROJECTS` and drop its screenshots in `public/assets/projects/<id>/`. Each `images` entry is `[width, height, caption]` in file order. Projects with an `award` sort first. Projects without screenshots get a generated cover.

Detail sheets are deep-linkable: `/#/wishworld` opens WishWorld directly.

## Live data

The "Latest push" pill and the "Updated" labels on cards come from the public GitHub API at page load, cached in `localStorage` for 10 minutes. Repos listed in `GH_HIDE` (`autoapply`, `autobot`) never appear. If GitHub rate-limits a visitor, the page shows its cached copy; with no cache it falls back to the `SNAPSHOT` in `src/data.js`.

## The scene

One fixed WebGL canvas sits behind the whole page, and scrolling moves through it as one shot. The hero looks across the pond to the pagoda, framed so the waterline sits just above the name: "Hi, I'm Surya." stands on the water and the pond mirrors it. The scene takes the name's canvas as a texture and draws it upside down in the water beneath, bent and broken by the same ripples as the land's reflection, and the lily pads keep clear of that patch. Scrolling tips the view down until the land and its reflection leave the top of the frame, and from there the Work and Built sections drift over the near water, seen from above, with koi under them. Coming up to the contact section the view lifts again, closer in, with a larger moon.

The whole picture is one fragment shader on a full-screen triangle, with no 3D library. Every shape is a signed-distance function drawn as a flat layer of ink with a thin pale keyline, the way a print is built up plate by plate: sky and moon, drifting cloud bands, three tree lines, an island with a five-storey pagoda, an arched bridge, cloud-pruned pines and a stone lantern. The water mirrors the land by drawing it a second time upside down, broken into strips and wobbled by ripples. The near water has its own layer that slides under the page as it scrolls: thin marbled lines like ink floated on water, lily pads placed by a hash of where they are, and six koi. A grain and a vignette go over everything.

It responds to the pointer:

- moving over the water leaves a wake of ripples, and clicking drops a larger ring that shoves the lily pads
- the lily pads sit on springs, drift apart from the pointer and each other, and settle back
- the lotus open as the pointer comes near and close again when it leaves
- the fireflies gather around the pointer, and scatter when you click the sky
- the koi wander on their own, circle the pointer at a distance, and bolt from a click
- the layers shift a little with the pointer for depth, and the moon lags behind the land as you scroll

Night is a deep teal sky with a pale moon and lantern gold; dawn is the same print on cream with a red sun. The two crossfade. The scene loads after first paint in its own chunk, lowers its resolution if the GPU is slow, pauses while a project sheet is open, and falls back to a CSS gradient and moon without WebGL 2. Under reduced motion it holds still and the Work and Built sections sit on flat water.

## Scroll

- sections, timeline rows, win chips and cards fade up as they enter the window, staggered when several arrive together
- section headlines rise word by word from behind a mask, and the vermilion seal beside each label is stamped on
- the timeline's rail is inked in as far as you have read, and each role's node lights as the rail reaches it
- a gold hairline along the menu bar fills with the page
- the hero's copy lifts away a little faster than the page

All of it is switched off under reduced motion.

## Look

A print for the picture and glass for the interface. On a mouse or trackpad the pointer is a small bead of glass that lenses what's under it. It is placed on the pointer's exact position inside the move event, with no easing; speed only stretches it a little. It swells over clickable things and narrows to a caret over text fields; touch devices keep the system pointer. A floating glass menu bar, glass buttons and pills, the hero's description on a pane of glass, the timeline on one pane of glass, project cards of tinted glass, and a Spotlight-style palette (`/` or `⌘K`, `Ctrl K` elsewhere). The glass surfaces blur and saturate what is behind them, with a specular rim and a pointer sheen. On Chromium they also refract their backdrop through an SVG displacement filter.

Night by default; the sun button switches to dawn and remembers the choice. Type is the system sans throughout: SF Pro and SF Mono, which render natively on Apple devices and anywhere they are installed. Apple's license doesn't allow serving SF as a web font, so other systems fall back to Inter (Google Fonts). The hero's "Hi, I'm Surya." is ASCII in that same sans: the words are cut from the heavy weight and filled with the small letters of the full name, over a faint wash of the words so they read at any size. The grid is 160 by 22 characters, or 108 by 15 on a narrow screen. Section labels carry a small vermilion seal, and cards have a keyline and pick up an offset second plate on hover.
