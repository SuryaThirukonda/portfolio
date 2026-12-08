import {
  EMAIL, WORK, PROJECTS, AWARDS, KINDS, LINKS,
  GH_USER, GH_HIDE, GH_TTL, LANG, REPO_ITEM, repoTitle, SNAPSHOT
} from './data.js';
import { $, $$, root, esc, icon, ext, reduced, isDark } from './util.js';

const ITEMS = new Map();
WORK.forEach((w) => ITEMS.set(w.id, { ...w, group: 'work' }));
PROJECTS.forEach((p) => ITEMS.set(p.id, { ...p, group: 'project' }));

const imgDir = (it) => it.imgDir || it.id;
const imgSrc = (it, i) => `assets/projects/${imgDir(it)}/${String(i + 1).padStart(2, '0')}.webp`;
/* Work entries may borrow a subset of a project's screenshots (imgPick holds file indexes). */
const slidesOf = (it) => {
  const imgs = (it.images || []).map((m, i) => {
    const file = it.imgPick ? it.imgPick[i] : i;
    return { type: 'img', src: imgSrc(it, file), w: m[0], h: m[1], cap: m[2] };
  });
  const vid = it.video ? [{ type: 'video', id: it.video, cap: 'Demo video' }] : [];
  return imgs.length ? imgs.concat(vid) : vid;
};
const genCover = (it) => `<div class="gen"><span class="gen-t">${esc(it.title)}</span><span class="gen-l">${esc(it.coverLine || it.event || '')}</span></div>`;
const coverHTML = (it) => it.images && it.images.length
  ? `<img src="assets/projects/${imgDir(it)}/cover.webp" alt="" width="800" height="500" loading="lazy" decoding="async">`
  : genCover(it);

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}
async function copyEmail() {
  try { await navigator.clipboard.writeText(EMAIL); toast('Email copied to clipboard'); }
  catch (e) { location.href = 'mailto:' + EMAIL; }
}

export function initApp() {
  $$('[data-copy-email]').forEach((b) => b.addEventListener('click', copyEmail));

  /* ---------- theme ---------- */
  const themeBtn = $('#themeBtn');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTheme(mode, save) {
    if (mode === 'dark') root.dataset.theme = 'dark'; else delete root.dataset.theme;
    themeBtn.setAttribute('aria-label', mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    themeMeta.setAttribute('content', mode === 'dark' ? '#000000' : '#faf6f1');
    if (save) { try { localStorage.setItem('surya-theme', mode); } catch (e) {} }
    document.dispatchEvent(new CustomEvent('theme-change'));
  }
  setTheme(isDark() ? 'dark' : 'light', false);
  const toggleTheme = () => setTheme(isDark() ? 'light' : 'dark', true);
  themeBtn.addEventListener('click', toggleTheme);

  /* ---------- work: one timeline, research included ---------- */
  $('#timeline').innerHTML = WORK.map((w) => `
    <li class="tl-item reveal${/present/i.test(w.date) ? ' now' : ''}">
      <a class="tl-row" href="#/${w.id}">
        <span class="tl-date">${esc(w.date)}</span>
        <span class="tl-node" aria-hidden="true"></span>
        <span class="tl-main">
          <span class="tl-role">${esc(w.role)}</span>
          <span class="tl-org"><span>${esc(w.title)}${w.org ? ' · ' + esc(w.org) : ''}</span>${w.research ? '<span class="tl-tag">Research</span>' : ''}${w.award ? `<span class="tl-tag award">${icon('i-trophy', 'sm')}${esc(w.award)}</span>` : ''}</span>
          <span class="tl-sum">${esc(w.tagline)}</span>
        </span>
        ${icon('i-right', 'chev')}
      </a>
    </li>`).join('');

  /* ---------- wins ---------- */
  $('#wins').innerHTML = AWARDS.map((a) => {
    const inner = `${icon('i-trophy', 'sm')}<b>${esc(a.title)}</b><small>${esc(a.event)}</small>`;
    return `<li>${a.id ? `<a href="#/${a.id}">${inner}</a>` : `<span class="w-static">${inner}</span>`}</li>`;
  }).join('');

  /* ---------- projects: wins first, then newest first ---------- */
  const ordered = PROJECTS.filter((p) => p.award).concat(PROJECTS.filter((p) => !p.award));
  const grid = $('#projectGrid');
  grid.innerHTML = ordered.map((p) => {
    const lk = Object.entries(p.links || {}).filter(([k]) => k !== 'site').slice(0, 3)
      .map(([k, u]) => `<a href="${esc(u)}" ${ext} aria-label="${esc(p.title)} on ${LINKS[k][0]}" title="${LINKS[k][0]}">${icon(LINKS[k][1])}</a>`).join('');
    return `
    <article class="card reveal" data-id="${p.id}" data-kind="${p.kind}" style="view-transition-name: card-${p.id}">
      <div class="media">
        ${coverHTML(p)}
        ${p.award ? `<span class="badge">${icon('i-trophy', 'sm')}${esc(p.award)}</span>` : ''}
        ${p.video ? `<span class="vid-flag">${icon('i-play')}Demo</span>` : ''}
      </div>
      <div class="card-body">
        <p class="card-meta"><span class="kind">${KINDS[p.kind]}</span><span>·</span><span>${esc(p.event)}</span><span>·</span><span>${esc(p.date)}</span></p>
        <h3><a class="card-link" href="#/${p.id}">${esc(p.title)}</a></h3>
        <p class="card-tag">${esc(p.tagline)}</p>
        <ul class="chips">${p.stack.slice(0, 4).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <div class="card-foot">
          <span class="upd" ${p.repo ? `data-repo="${esc(p.repo)}"` : ''}></span>
          <span class="card-links">${lk}</span>
        </div>
      </div>
    </article>`;
  }).join('');
  $('#projCount').textContent = PROJECTS.length + ' builds';

  const counts = PROJECTS.reduce((m, p) => (m[p.kind] = (m[p.kind] || 0) + 1, m), {});
  const FILTERS = [['all', 'All', PROJECTS.length], ['hackathon', 'Hackathons', counts.hackathon], ['research', 'Research', counts.research], ['app', 'Apps', counts.app]];
  const filtersEl = $('#filters');
  filtersEl.innerHTML = FILTERS.map(([k, label, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === 'all'}">${label}<span>${n}</span></button>`).join('');
  let kind = 'all';
  function applyFilter() {
    $$('.card', grid).forEach((card) => {
      const ok = kind === 'all' || card.dataset.kind === kind;
      card.hidden = !ok;
      if (ok) card.classList.add('in');
    });
  }
  filtersEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    kind = b.dataset.kind;
    $$('button', filtersEl).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (document.startViewTransition && !reduced()) document.startViewTransition(applyFilter);
    else applyFilter();
  });

  /* Cards lean toward the cursor a little, like a pane of glass in a 3D space. */
  if (window.matchMedia('(hover: hover)').matches) {
    grid.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.card');
      if (!card || reduced()) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (x * 5).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg');
    });
    grid.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.card');
      if (card && !card.contains(e.relatedTarget)) { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); }
    });
  }

  /* ---------- detail sheet ---------- */
  const detail = $('#detail');
  const body = $('#detailBody');
  const BASE_TITLE = document.title;
  let cameFromPage = false;
  let lastFocus = null;
  const gal = { slides: [], i: 0 };

  function linkButtons(it) {
    const out = [];
    Object.entries(it.links || {}).forEach(([k, u], n) => {
      const cls = n === 0 ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
      out.push(`<a class="${cls}" href="${esc(u)}" ${ext}>${icon(LINKS[k][1], 'sm')}${LINKS[k][0]}${icon('i-ext', 'sm')}</a>`);
    });
    if (it.video) out.push(`<button class="btn btn-ghost btn-sm" type="button" data-watch>${icon('i-play', 'sm')}Watch demo</button>`);
    return out.join('');
  }

  function renderDetail(it) {
    const list = it.group === 'work' ? WORK : ordered;
    const idx = list.findIndex((x) => x.id === it.id);
    const prev = list[(idx - 1 + list.length) % list.length];
    const next = list[(idx + 1) % list.length];
    const rel = it.related && ITEMS.get(it.related);
    const eyebrow = it.group === 'work'
      ? `<span>${esc(it.date)}</span><span>·</span><span>${esc(it.where)}</span>`
      : `<span class="kind">${KINDS[it.kind]}</span><span>·</span><span>${esc(it.event)}</span><span>·</span><span>${esc(it.date)}</span>`;
    gal.slides = slidesOf(it);
    gal.i = 0;

    const media = gal.slides.length ? `
      <section class="gallery" aria-label="Screenshots">
        <div class="viewer">
          <div class="stage" id="gStage"></div>
          ${gal.slides.length > 1 ? `
            <button class="nav-btn prev" type="button" data-step="-1" aria-label="Previous screenshot">${icon('i-left')}</button>
            <button class="nav-btn next" type="button" data-step="1" aria-label="Next screenshot">${icon('i-right')}</button>
            <span class="count" id="gCount"></span>` : ''}
        </div>
        <p class="cap" id="gCap"></p>
        ${gal.slides.length > 1 ? `<div class="thumbs" id="gThumbs">${gal.slides.map((s, n) => `
          <button class="thumb" type="button" data-go="${n}" aria-label="${s.type === 'video' ? 'Demo video' : 'Screenshot ' + (n + 1)}">
            <img src="${s.type === 'video' ? `https://i.ytimg.com/vi/${s.id}/mqdefault.jpg` : s.src}" alt="" loading="lazy">
            ${s.type === 'video' ? icon('i-play') : ''}
          </button>`).join('')}</div>` : ''}
      </section>` : `<div class="banner">${genCover(it)}</div>`;

    const linkList = Object.entries(it.links || {}).map(([k, u]) => `<a href="${esc(u)}" ${ext}>${icon(LINKS[k][1], 'sm')}${LINKS[k][0]}</a>`).join('');

    body.innerHTML = `
      <header class="d-head">
        <p class="d-eyebrow">${eyebrow}</p>
        <h2 id="dTitle">${esc(it.title)}</h2>
        ${it.role ? `<p class="d-role">${esc(it.role)}${it.org ? ' · ' + esc(it.org) : ''}</p>` : ''}
        <p class="d-tag">${esc(it.tagline)}</p>
        ${(it.award || it.repo) ? `<div class="d-badges">
          ${it.award ? `<span class="badge">${icon('i-trophy', 'sm')}${esc(it.award)}</span>` : ''}
          ${it.repo ? `<span class="upd" data-repo="${esc(it.repo)}"></span>` : ''}
        </div>` : ''}
        <div class="d-links">${linkButtons(it)}</div>
      </header>
      ${media}
      <div class="d-body">
        <div>
          ${it.summary ? `<p class="d-summary">${esc(it.summary)}</p>` : ''}
          <h3>${it.group === 'work' ? 'What I did' : 'Highlights'}</h3>
          <ul class="d-list">${it.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
        </div>
        <aside class="d-side">
          <dl>
            <div><dt>When</dt><dd>${esc(it.date)}</dd></div>
            <div><dt>Stack</dt><dd><ul class="chips">${it.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></dd></div>
            <div><dt>Links</dt><dd class="lnk">${linkList || `<span>${esc(it.note || 'No public links yet.')}</span>`}</dd></div>
            ${rel ? `<div><dt>Related</dt><dd class="lnk"><a href="#/${rel.id}" data-swap>${icon('i-arrow', 'sm')}${esc(rel.group === 'work' ? rel.role + ', ' + rel.title : rel.title)}</a></dd></div>` : ''}
          </dl>
        </aside>
      </div>
      <footer class="d-nav">
        <a class="prev" href="#/${prev.id}" data-swap><small>Previous</small>${esc(prev.title)}</a>
        <a class="next" href="#/${next.id}" data-swap><small>Next</small>${esc(next.title)}</a>
      </footer>`;

    if (gal.slides.length) showSlide(0);
    paintRepoLabels(body);
  }

  function showSlide(n, autoplay) {
    const stage = $('#gStage');
    if (!stage) return;
    const len = gal.slides.length;
    gal.i = (n + len) % len;
    const s = gal.slides[gal.i];
    if (s.type === 'img') {
      stage.innerHTML = `<a href="${s.src}" ${ext} aria-label="Open full-size screenshot"><img src="${s.src}" alt="${esc(s.cap)}" width="${s.w}" height="${s.h}"></a>`;
      const img = $('img', stage);
      if (img.complete) img.classList.add('loaded'); else img.addEventListener('load', () => img.classList.add('loaded'));
    } else if (autoplay) {
      stage.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&rel=0&modestbranding=1" title="Demo video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    } else {
      stage.innerHTML = `<button class="poster" type="button" data-play><img src="https://i.ytimg.com/vi/${s.id}/hqdefault.jpg" alt=""><span class="play">${icon('i-play')}Play demo video</span></button>`;
    }
    const cap = $('#gCap'); if (cap) cap.textContent = s.cap;
    const count = $('#gCount'); if (count) count.textContent = `${gal.i + 1} / ${len}`;
    $$('#gThumbs .thumb').forEach((t, k) => t.setAttribute('aria-current', String(k === gal.i)));
    /* Keep the active thumbnail in view by scrolling the strip only, never the sheet. */
    const strip = $('#gThumbs');
    const active = $(`#gThumbs .thumb[data-go="${gal.i}"]`);
    if (strip && active) {
      const left = active.offsetLeft - strip.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
      strip.scrollTo({ left, behavior: reduced() ? 'auto' : 'smooth' });
    }
    /* Warm the next screenshot so stepping through feels instant. */
    const nx = gal.slides[(gal.i + 1) % len];
    if (nx && nx.type === 'img') { const pre = new Image(); pre.src = nx.src; }
  }

  body.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) return showSlide(gal.i + Number(step.dataset.step));
    const go = e.target.closest('[data-go]');
    if (go) return showSlide(Number(go.dataset.go));
    if (e.target.closest('[data-play]')) return showSlide(gal.i, true);
    if (e.target.closest('[data-watch]')) {
      const v = gal.slides.findIndex((s) => s.type === 'video');
      $('.gallery', body)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
      return showSlide(v, true);
    }
    /* Moving between items replaces the history entry, so one Back (or close) always returns to the page. */
    const swap = e.target.closest('a[data-swap]');
    if (swap) { e.preventDefault(); location.replace(swap.getAttribute('href')); }
  });

  /* Swipe between screenshots on touch screens. */
  let swipeX = null;
  body.addEventListener('pointerdown', (e) => { if (e.target.closest('#gStage') && e.pointerType !== 'mouse') swipeX = e.clientX; });
  body.addEventListener('pointerup', (e) => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX; swipeX = null;
    if (Math.abs(dx) > 45) showSlide(gal.i + (dx < 0 ? 1 : -1));
  });

  detail.addEventListener('keydown', (e) => {
    if (!gal.slides.length || /input|textarea/i.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); showSlide(gal.i + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); showSlide(gal.i - 1); }
  });
  detail.addEventListener('click', (e) => {
    if (e.target === detail || e.target.closest('[data-close]')) detail.close();
  });
  detail.addEventListener('close', () => {
    root.classList.remove('lock');
    body.innerHTML = '';
    document.title = BASE_TITLE;
    if (/^#\//.test(location.hash)) {
      if (cameFromPage) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    cameFromPage = false;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  });

  function openDetail(id) {
    const it = ITEMS.get(id);
    if (!it) return;
    if (!detail.open) lastFocus = document.activeElement;
    renderDetail(it);
    if (!detail.open) { detail.showModal(); root.classList.add('lock'); }
    $('.sheet-scroll', detail).scrollTop = 0;
    $('.sheet-close', detail).focus({ preventScroll: true });
    document.title = `${it.title} · Surya Thirukonda`;
  }
  function route(e) {
    const m = location.hash.match(/^#\/([\w-]+)$/);
    if (m && ITEMS.has(m[1])) {
      if (e && !/#\//.test(e.oldURL || '')) cameFromPage = true;
      openDetail(m[1]);
    } else if (detail.open) {
      cameFromPage = false;
      detail.close();
    }
  }
  window.addEventListener('hashchange', route);

  /* ---------- live GitHub data: the latest-push pill, card labels and the footer ---------- */
  async function gh(path, force, pick) {
    const key = 'gh:' + path;
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    if (cached && !force && Date.now() - cached.t < GH_TTL) return { d: cached.d, t: cached.t, from: 'cache' };
    try {
      const r = await fetch('https://api.github.com' + path, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'rate-limited' : 'HTTP ' + r.status);
      const d = pick(await r.json());
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
      return { d, t: Date.now(), from: 'live' };
    } catch (err) {
      if (cached) return { d: cached.d, t: cached.t, from: 'stale', err };
      throw err;
    }
  }

  const safeUrl = (u) => (typeof u === 'string' && u.startsWith('https://github.com/') ? u : 'https://github.com/' + GH_USER);
  const state = { repos: [], commits: {}, t: 0, source: 'loading' };

  async function loadActivity(force) {
    try {
      const res = await gh(`/users/${GH_USER}/repos?sort=pushed&per_page=100`, force, (list) => list
        .filter((r) => !r.fork && !r.private && !GH_HIDE.has(r.name))
        .map((r) => ({ name: r.name, url: r.html_url, pushed: r.pushed_at, lang: r.language, stars: r.stargazers_count })));
      const repos = res.d.slice().sort((a, b) => String(b.pushed).localeCompare(String(a.pushed)));
      const commits = {};
      const got = await Promise.all(repos.slice(0, 3).map((r) =>
        gh(`/repos/${GH_USER}/${r.name}/commits?per_page=1`, force, (cs) => cs.slice(0, 1).map((c) => ({
          sha: c.sha, msg: String(c.commit.message || '').split('\n')[0],
          date: (c.commit.author && c.commit.author.date) || (c.commit.committer && c.commit.committer.date), url: c.html_url
        }))).then((x) => [r.name, x.d[0], x.from]).catch(() => [r.name, null, 'none'])));
      got.forEach(([name, c]) => { if (c) commits[name] = c; });
      Object.assign(state, { repos, commits, t: res.t, source: res.from, count: repos.length, err: res.err });
    } catch (err) {
      Object.assign(state, { repos: SNAPSHOT.repos, commits: SNAPSHOT.commits, t: SNAPSHOT.t, source: 'snapshot', count: SNAPSHOT.count, err });
    }
    paintActivity();
    if (force) toast(state.source === 'live' ? 'Fetched the latest from GitHub' : 'GitHub is rate-limiting this network; showing saved data');
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function ago(iso) {
    const ms = Date.now() - new Date(iso).getTime();
    if (!isFinite(ms)) return '';
    const m = ms / 60000, h = m / 60, d = h / 24;
    if (m < 1) return 'just now';
    if (m < 60) return Math.round(m) + 'm ago';
    if (h < 24) return Math.round(h) + 'h ago';
    if (d < 7) return Math.round(d) + 'd ago';
    if (d < 35) return Math.round(d / 7) + 'w ago';
    const dt = new Date(iso);
    return MONTHS[dt.getMonth()] + ' ' + dt.getDate() + (dt.getFullYear() !== new Date().getFullYear() ? ', ' + dt.getFullYear() : '');
  }
  const stamp = (iso) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const langDot = (l) => `<span class="lang" style="background:${LANG[l] || 'var(--dim)'}" title="${esc(l || 'Unknown')}"></span>`;

  function paintRepoLabels(scope = document) {
    if (!state.repos.length) return;
    $$('.upd[data-repo]', scope).forEach((el) => {
      const r = state.repos.find((x) => x.name === el.dataset.repo);
      el.innerHTML = r ? `${langDot(r.lang)}Updated ${esc(ago(r.pushed))}` : '';
      if (r) el.title = 'Last push ' + stamp(r.pushed);
    });
  }

  function paintActivity() {
    const top = state.repos[0];
    const c = top && state.commits[top.name];
    const pillBody = $('#pushPillBody');
    const dot = $('#pushDot');
    if (top) {
      pillBody.textContent = `${repoTitle(top.name)} · ${ago(top.pushed)}`;
      dot.classList.toggle('idle', state.source === 'snapshot');
    } else {
      pillBody.textContent = 'See it on GitHub';
    }

    const label = { live: 'Live', cache: 'Live', stale: 'Saved', snapshot: 'Saved' }[state.source] || 'Live';
    const fetched = `${label} · fetched ${ago(new Date(state.t).toISOString())}`;
    const project = top && REPO_ITEM[top.name];

    $('#pushPop').innerHTML = top ? `
      <div class="pop-head"><b>Latest push</b><span>${esc(fetched)}</span></div>
      <a class="pop-commit" href="${esc(safeUrl(c ? c.url : top.url))}" ${ext}>
        <span class="pc-repo">${esc(GH_USER + '/' + top.name)}</span>
        <span class="pc-msg">${esc(c ? c.msg : repoTitle(top.name))}</span>
        <span class="pc-meta">${c ? esc(c.sha.slice(0, 7)) + ' · ' : ''}${esc(stamp(top.pushed))} · ${esc(ago(top.pushed))}</span>
        <span class="pc-cta">${c ? 'View commit on GitHub' : 'Open repository'}${icon('i-ext', 'sm')}</span>
      </a>
      ${project ? `<div style="padding:8px 8px 0"><a class="btn btn-ghost btn-sm" style="width:100%" href="#/${project.id}" data-pop-close>Project details: ${esc(project.title)}</a></div>` : ''}
      <div class="pop-sub">Recently active</div>
      <ul class="pop-list">${state.repos.slice(1, 5).map((r) => `
        <li><a href="${esc(safeUrl(r.url))}" ${ext}>${langDot(r.lang)}<span class="pl-name">${esc(repoTitle(r.name))}</span><time datetime="${esc(r.pushed)}">${esc(ago(r.pushed))}</time></a></li>`).join('')}
      </ul>
      <div class="pop-foot"><button class="btn btn-ghost btn-sm" type="button" data-refresh>Refresh</button><a href="https://github.com/${GH_USER}" ${ext}>GitHub profile ↗</a></div>` : `
      <div class="pop-head"><b>Latest push</b></div>
      <p style="padding:0 16px 16px;font-size:14px;color:var(--mut)">GitHub didn't answer just now. <a href="https://github.com/${GH_USER}" ${ext}>Open my profile ↗</a></p>`;

    const foot = $('#footPush');
    if (top) { foot.textContent = `Last push: ${repoTitle(top.name)}, ${ago(top.pushed)}`; foot.href = safeUrl(c ? c.url : top.url); }

    paintRepoLabels();
  }

  const pill = $('#pushPill');
  const pop = $('#pushPop');
  function setPop(open) {
    pop.hidden = !open;
    pill.setAttribute('aria-expanded', String(open));
  }
  pill.addEventListener('click', (e) => { e.stopPropagation(); setPop(pop.hidden); });
  pop.addEventListener('click', (e) => {
    if (e.target.closest('[data-pop-close]')) setPop(false);
    if (e.target.closest('[data-refresh]')) loadActivity(true);
  });
  document.addEventListener('click', (e) => { if (!pop.hidden && !e.target.closest('.live-wrap')) setPop(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { setPop(false); pill.focus(); } });
  /* Relative times drift; repaint them every minute and refetch when the cache expires. */
  setInterval(() => { if (state.repos.length) paintActivity(); }, 60000);
  setInterval(() => { if (!document.hidden) loadActivity(false); }, GH_TTL + 5000);

  /* ---------- command palette ---------- */
  const palette = $('#palette');
  const palInput = $('#palInput');
  const palList = $('#palList');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $('#kbdHint').textContent = isMac ? '⌘K' : 'Ctrl K';
  const go = (hash) => { location.hash = hash; };
  const CMDS = [
    ...[['Top', '#top'], ['Work timeline', '#work'], ['Projects', '#projects'], ['Contact', '#contact']]
      .map(([l, h]) => ({ group: 'Sections', label: l, hint: 'Jump to section', ico: 'i-hash', run: () => go(h) })),
    ...ordered.map((p) => ({ group: 'Projects', label: p.title, hint: `${p.event} · ${p.date}`, keys: p.stack.join(' ') + ' ' + p.tagline, ico: p.award ? 'i-trophy' : 'i-box', run: () => go('#/' + p.id) })),
    ...WORK.map((w) => ({ group: 'Work', label: w.title, hint: w.role, keys: `${w.org || ''} ${w.stack.join(' ')} ${w.research ? 'research' : ''}`, ico: w.research ? 'i-flask' : 'i-cap', run: () => go('#/' + w.id) })),
    { group: 'Actions', label: 'Open résumé', hint: 'PDF', ico: 'i-doc', run: () => window.open('assets/Surya_Thirukonda_Resume.pdf', '_blank', 'noopener') },
    { group: 'Actions', label: 'Latest commit on GitHub', hint: 'Live', ico: 'i-commit', run: () => { const t = state.repos[0]; const c = t && state.commits[t.name]; window.open(safeUrl(c ? c.url : t ? t.url : ''), '_blank', 'noopener'); } },
    { group: 'Actions', label: 'Toggle light / dark', hint: 'Theme', keys: 'theme dark light mode', ico: 'i-moon', run: toggleTheme },
    { group: 'Actions', label: 'Copy email address', hint: EMAIL, ico: 'i-copy', run: copyEmail },
    { group: 'Actions', label: 'GitHub', hint: 'github.com/' + GH_USER, ico: 'i-github', run: () => window.open('https://github.com/' + GH_USER, '_blank', 'noopener') },
    { group: 'Actions', label: 'LinkedIn', hint: 'in/surya-thirukonda', ico: 'i-linkedin', run: () => window.open('https://www.linkedin.com/in/surya-thirukonda', '_blank', 'noopener') }
  ];
  let palItems = [];
  let palSel = 0;
  function renderPalette() {
    const q = palInput.value.trim().toLowerCase();
    palItems = CMDS.filter((c) => !q || q.split(/\s+/).every((t) => `${c.label} ${c.hint} ${c.group} ${c.keys || ''}`.toLowerCase().includes(t)));
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    let html = '', group = '';
    palItems.forEach((c, n) => {
      if (c.group !== group) { group = c.group; html += `<li class="pal-group" role="presentation">${group}</li>`; }
      html += `<li class="pal-item" role="option" id="pal-${n}" data-n="${n}" aria-selected="${n === palSel}"><span class="ico">${icon(c.ico, 'sm')}</span><span class="lbl">${esc(c.label)}</span><span class="hint">${esc(c.hint || '')}</span></li>`;
    });
    palList.innerHTML = html || '<li class="pal-empty">Nothing matches. Try a project name or a technology.</li>';
    palInput.setAttribute('aria-activedescendant', palItems.length ? 'pal-' + palSel : '');
    const sel = $(`#pal-${palSel}`);
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }
  function openPalette() {
    if (detail.open) detail.close();
    setPop(false);
    palInput.value = ''; palSel = 0; renderPalette();
    palette.showModal();
    palInput.focus();
  }
  function runPalette(n) {
    const c = palItems[n];
    if (!c) return;
    palette.close();
    c.run();
  }
  $('#searchBtn').addEventListener('click', openPalette);
  palInput.addEventListener('input', () => { palSel = 0; renderPalette(); });
  palInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); palSel = (palSel + 1) % Math.max(1, palItems.length); renderPalette(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel - 1 + palItems.length) % Math.max(1, palItems.length); renderPalette(); }
    else if (e.key === 'Enter') { e.preventDefault(); runPalette(palSel); }
  });
  palList.addEventListener('mousemove', (e) => {
    const it = e.target.closest('.pal-item');
    if (it && Number(it.dataset.n) !== palSel) { palSel = Number(it.dataset.n); $$('.pal-item', palList).forEach((x) => x.setAttribute('aria-selected', String(x === it))); }
  });
  palList.addEventListener('click', (e) => { const it = e.target.closest('.pal-item'); if (it) runPalette(Number(it.dataset.n)); });
  palette.addEventListener('click', (e) => { if (e.target === palette) palette.close(); });
  document.addEventListener('keydown', (e) => {
    const typing = /input|textarea|select/i.test((document.activeElement || {}).tagName || '');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      palette.open ? palette.close() : openPalette();
    } else if (e.key === '/' && !typing && !palette.open && !detail.open) {
      e.preventDefault();
      openPalette();
    }
  });

  /* ---------- dock: macOS-style icons, magnified like the Dock ---------- */
  const DOCK = [
    ['#top', 'Home', 'home'],
    ['#work', 'Work', 'work'],
    ['#projects', 'Projects', 'projects'],
    null,
    ['https://github.com/' + GH_USER, 'GitHub', 'github'],
    ['https://www.linkedin.com/in/surya-thirukonda', 'LinkedIn', 'linkedin'],
    ['mailto:' + EMAIL, 'Email', 'mail'],
    ['assets/Surya_Thirukonda_Resume.pdf', 'Résumé', 'resume']
  ];
  /* The icons ship inside the bundle as data URIs. As separate files, names like
     linkedin.svg and mail.svg get blocked by the social-widget filter lists in
     common content blockers, which left those two tiles blank. */
  const DOCK_SVG = import.meta.glob('./dock/*.svg', { query: '?raw', import: 'default', eager: true });
  const dockIcon = (name) => 'data:image/svg+xml,' + encodeURIComponent(DOCK_SVG[`./dock/${name}.svg`]);
  const dock = $('#dock');
  dock.innerHTML = DOCK.map((d) => {
    if (!d) return '<span class="dock-sep" aria-hidden="true"></span>';
    const [href, label, img] = d;
    const away = /^https?:|\.pdf$/.test(href) ? ' ' + ext : '';
    return `<a class="dock-tile" href="${esc(href)}" data-label="${esc(label)}" aria-label="${esc(label)}"${away}><img src="${dockIcon(img)}" alt="" width="128" height="128" draggable="false"></a>`;
  }).join('');
  const tiles = $$('.dock-tile', dock);
  let restX = null;
  /* Magnify against where each tile sits at rest, so the dock can grow without the target moving under the cursor. */
  function measureDock() {
    tiles.forEach((t) => { t.style.width = t.style.height = ''; });
    restX = tiles.map((t) => { const b = t.getBoundingClientRect(); return b.left + b.width / 2; });
  }
  dock.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced() || !restX) return;
    const base = parseFloat(getComputedStyle(tiles[0]).getPropertyValue('--size')) || 54;
    const sigma = base * 1.25;
    tiles.forEach((t, i) => {
      const d = e.clientX - restX[i];
      const px = (base * (1 + 0.55 * Math.exp(-(d * d) / (2 * sigma * sigma)))).toFixed(1) + 'px';
      t.style.width = px; t.style.height = px;
    });
  });
  dock.addEventListener('pointerleave', () => tiles.forEach((t) => { t.style.width = t.style.height = ''; }));
  dock.addEventListener('click', (e) => {
    const t = e.target.closest('.dock-tile');
    if (!t || reduced()) return;
    t.classList.remove('bounce'); void t.offsetWidth; t.classList.add('bounce');
  });
  tiles.forEach((t) => t.addEventListener('animationend', () => t.classList.remove('bounce')));
  requestAnimationFrame(measureDock);
  window.addEventListener('resize', () => { clearTimeout(measureDock.t); measureDock.t = setTimeout(measureDock, 150); });

  const sectionTiles = new Map(tiles.filter((t) => t.getAttribute('href').startsWith('#')).map((t) => [t.getAttribute('href').slice(1), t]));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) tiles.forEach((t) => t.classList.toggle('on', t === sectionTiles.get(en.target.id)));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['top', 'work', 'projects', 'contact'].forEach((id) => { const el = document.getElementById(id); if (el) spy.observe(el); });

  /* ---------- light that follows the cursor across cards and glass ---------- */
  let glowRaf = 0, glowEv = null;
  document.addEventListener('pointermove', (e) => {
    glowEv = e;
    if (glowRaf) return;
    glowRaf = requestAnimationFrame(() => {
      glowRaf = 0;
      const el = glowEv.target.closest && glowEv.target.closest('.lg, .card');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (glowEv.clientX - r.left) + 'px');
      el.style.setProperty('--my', (glowEv.clientY - r.top) + 'px');
    });
  }, { passive: true });

  /* ---------- reveal ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal').forEach((el) => io.observe(el));

  route();
  loadActivity(false);
}
