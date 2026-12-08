export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
export const root = document.documentElement;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const icon = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
export const ext = 'target="_blank" rel="noopener"';
export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isDark = () => root.dataset.theme === 'dark';
