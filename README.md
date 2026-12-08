# surya thirukonda - portfolio

Personal portfolio, plain static HTML/CSS/JS with no build step. Deploys anywhere that serves static files.

- `index.html` - the whole site: layout, styles, content data, project detail sheets, command palette, live GitHub activity, and theme toggle
- `assets/projects/<id>/` - screenshots for each project (`01.webp`, `02.webp`, ...) plus a `cover.webp` card image
- `assets/` - headshot and resume PDF

## Editing content

Every card, role, award, result and detail sheet renders from the `WORK`, `PROJECTS`, `AWARDS` and `RESULTS` lists in the script in `index.html`. Each `RESULTS` entry is one figure in the Results section, with optional comparison `bars` and the small print, and links to the project or role it came from. Roles marked `research: true` in `WORK` appear under Research instead of Experience. To add a project, add one object there and drop its screenshots in `assets/projects/<id>/`. Each `images` entry is `[width, height, caption]` in file order. Projects without screenshots get a generated cover.

Detail sheets are deep-linkable: `/#/tempo` opens Tempo directly.

## Live data

The "Latest push" button, the Activity section, and the "Updated" labels on cards come from the public GitHub API at page load (4 requests, cached in `localStorage` for 10 minutes). Repos listed in `GH_HIDE` (`autoapply`, `autobot`) never appear. If GitHub rate-limits a visitor, the page shows its cached copy; with no cache it falls back to the `SNAPSHOT` baked into `index.html`.

## Look

The palette and the hero come from a macOS ribbon wallpaper: white-hot through yellow, orange and red, a thin teal line and a magenta-to-violet edge. The ribbons are drawn live by a WebGL fragment shader (`RIBBON_FS`) in the hero and the closing scene, bend around the cursor, ripple on click, and drift as you scroll. They pause when off screen, hold still under reduced motion, and fall back to CSS gradients without WebGL. The layout follows ardia.dev: each scene opens with a small kicker and a heavy headline.

Light mode by default (the wallpaper's cream variant); the moon button switches to dark (the wallpaper on black) and remembers the choice. Sections are reached from the magnifying dock at the bottom on desktop. Type is SF Pro Display / SF Pro Text / SF Mono, which render natively on Apple devices and anywhere they are installed. Apple's license doesn't allow serving SF as a web font, so other systems fall back to Inter.

Press `/` or `⌘K` (`Ctrl K`) to search projects, sections and actions.
