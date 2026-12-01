import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';
import { register, isStated, hrefOf, handleFromUrl, contractState, explorerAddressUrl } from './register.js';
import { initMarket, copyText } from './market.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- social: icon only, always present, inert when the record is absent ---------- */
const ICONS = {
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
  github: '<svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>',
};
const SOCIALS = [
  { id: 'x', label: 'X', rec: register.x },
  { id: 'github', label: 'GitHub', rec: register.github },
];

function renderSocial() {
  const host = document.getElementById('social');
  host.replaceChildren();
  for (const s of SOCIALS) {
    const href = hrefOf(s.rec);
    const handle = handleFromUrl(s.rec.url);
    const el = document.createElement(href ? 'a' : 'span');
    el.className = 'soc' + (href ? '' : ' is-inert');
    el.innerHTML = ICONS[s.id] + `<span class="sr">${s.label}${handle ? ' ' + handle : ' (not live yet)'}</span>`;
    if (href) { el.href = href; el.target = '_blank'; el.rel = 'noopener noreferrer'; }
    else { el.setAttribute('role', 'img'); el.setAttribute('aria-disabled', 'true'); el.setAttribute('aria-label', `${s.label}, not live yet`); }
    host.appendChild(el);
  }
}

/* ---------- contract slot ---------- */
const COPY_ICON = '<svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8"/><path d="M10.5 5.5v-3h-8v8h3"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';

function renderCA() {
  const slot = document.getElementById('ca-slot');
  const ca = contractState();
  slot.replaceChildren();
  slot.dataset.state = ca.state;
  const label = document.createElement('span');
  label.className = 'ca-label mono';
  label.textContent = 'CA';
  if (ca.state === 'stated') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ca-btn';
    btn.setAttribute('aria-label', 'Copy contract address');
    btn.innerHTML = `<span class="ca-addr mono"></span><span class="ca-act"><span class="ca-ico">${COPY_ICON}</span><span class="ca-msg" aria-live="polite">Copy</span></span>`;
    btn.querySelector('.ca-addr').textContent = ca.value;
    btn.addEventListener('click', async () => {
      const ok = await copyText(ca.value);
      const msg = btn.querySelector('.ca-msg'), ico = btn.querySelector('.ca-ico');
      btn.classList.toggle('done', ok);
      msg.textContent = ok ? 'Copied' : 'Press Ctrl C';
      ico.innerHTML = ok ? CHECK_ICON : COPY_ICON;
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { btn.classList.remove('done'); msg.textContent = 'Copy'; ico.innerHTML = COPY_ICON; }, 1800);
    });
    slot.append(label, btn);
  } else {
    const box = document.createElement('div');
    box.className = 'ca-btn ca-idle';
    box.setAttribute('aria-disabled', 'true');
    box.innerHTML = '<span class="ca-addr mono">Not announced yet</span><span class="ca-act"><span class="ca-dots" aria-hidden="true">· · ·</span></span>';
    slot.append(label, box);
  }
}

/* ---------- footer directory ---------- */
function renderFooter() {
  const c = register.chain;
  const ca = contractState();
  const caUrl = explorerAddressUrl(ca.value);
  const col = (title, items) =>
    `<div class="fcol"><h3 class="mono dim">${title}</h3><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`;
  const link = (href, text) => (href ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>` : `<span class="is-inert" aria-disabled="true">${text}<em> &middot; soon</em></span>`);
  document.getElementById('foot-dir').innerHTML =
    col('Network', [
      `<span>${c.name}</span>`,
      `<span>Chain ID ${c.chainId} <span class="dim">(${c.chainIdHex})</span></span>`,
      `<span>Currency ${c.currency}</span>`,
      `<span class="mono rpc">${c.rpc.replace('https://', '')}</span>`,
    ]) +
    col('Explore', [
      link(isStated(c) ? c.explorer : null, 'Chain explorer'),
      ca.state === 'stated' ? link(caUrl, 'Token contract') : `<span class="is-inert" aria-disabled="true">Token contract<em> &middot; not announced</em></span>`,
    ]) +
    col('Channels', SOCIALS.map((s) => link(hrefOf(s.rec), s.label))) +
    col('On this page', [
      '<a href="#market">Market board</a>', '<a href="#access">Web access</a>', '<a href="#privacy">Private proofs</a>', '<a href="#nodes">Runtime kinds</a>',
    ]);
}

/* ---------- scroll progress + rail state ---------- */
function initScroll() {
  const bar = document.querySelector('#progress i');
  const links = [...document.querySelectorAll('[data-nav]')];
  const targets = links.map((l) => document.getElementById(l.dataset.nav === 'top' ? 'stage' : l.dataset.nav));
  let ticking = false;
  const update = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    const mark = innerHeight * 0.4;
    let cur = 0;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= mark) cur = i; });
    links.forEach((l, i) => (i === cur ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current')));
    document.getElementById('stage').style.setProperty('--sy', Math.min(scrollY, 900) / 900);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

/* ---------- reveal with stagger ---------- */
function initReveal() {
  document.querySelectorAll('[data-stagger]').forEach((g) => [...g.querySelectorAll(':scope > .rv')].forEach((el, i) => el.style.setProperty('--i', i)));
  document.querySelectorAll('.stage-copy .rv').forEach((el, i) => el.style.setProperty('--i', i));
  const all = document.querySelectorAll('.rv');
  if (reduce.matches || !('IntersectionObserver' in window)) { all.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  all.forEach((e) => io.observe(e));
}

/* ---------- spotlight ---------- */
function initSpotlight() {
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.spot, .row');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

/* ---------- hero parallax ---------- */
function initParallax() {
  const stage = document.getElementById('stage');
  if (reduce.matches) return;
  let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0;
  const loop = () => {
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
    stage.style.setProperty('--px', cx.toFixed(3));
    stage.style.setProperty('--py', cy.toFixed(3));
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(loop) : 0;
  };
  stage.addEventListener('pointermove', (e) => {
    if (reduce.matches) return;
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); });
}

/* ---------- jump palette ---------- */
function initJump() {
  const dlg = document.getElementById('jump-dialog');
  const input = document.getElementById('jump-input');
  const list = document.getElementById('jump-list');
  const items = [['Home', '#top'], ['Market board', '#market'], ['Web access', '#access'], ['Private proofs', '#privacy'], ['Runtime kinds', '#nodes'], ['Workspace', '#workspace'], ['Start here', '#start']];
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    list.replaceChildren();
    items.filter(([n]) => n.toLowerCase().includes(q)).forEach(([n, h]) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = h; a.textContent = n;
      a.addEventListener('click', () => dlg.close());
      li.appendChild(a); list.appendChild(li);
    });
  };
  const open = () => { input.value = ''; draw(); dlg.showModal(); input.focus(); };
  document.getElementById('jump-open').addEventListener('click', open);
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : open(); } });
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); list.querySelector('a')?.click(); } });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

document.getElementById('chain-name').textContent = register.chain.name;
document.querySelectorAll('[data-chain]').forEach((e) => (e.textContent = register.chain.name));
document.getElementById('foot-line').textContent = `${register.project.name.toUpperCase()} · ${register.project.domain}`;
renderSocial();
renderCA();
renderFooter();
initReveal();
initScroll();
initSpotlight();
initParallax();
initJump();
initMarket();
