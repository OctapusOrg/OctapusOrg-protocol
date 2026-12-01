import { register, contractState, isStated, shortAddr } from './register.js';

const BASE = import.meta.env.BASE_URL;
const BRAND_LOGO = `${BASE}brand/logo-96.png`;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- formatting ---------- */
const SUB = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
export function fmtPrice(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (v >= 1) return '$' + v.toFixed(2);
  if (v >= 0.01) return '$' + v.toFixed(4);
  if (v === 0) return '$0';
  const zeros = Math.floor(-Math.log10(v)) - 1;
  if (zeros >= 4) {
    const digits = Math.round(v * Math.pow(10, zeros + 1 + 3)).toString().slice(0, 4);
    return '$0.0' + String(zeros).split('').map((d) => SUB[+d]).join('') + digits;
  }
  return '$' + v.toFixed(zeros + 4);
}
export function fmtCompact(v) {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  return '$' + v.toFixed(0);
}
export const fmtChange = (v) => (Number.isFinite(v) ? `${v >= 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(2)}%` : '—');

/* ---------- number count-up with flash ---------- */
function setNum(el, value, fmt) {
  const prev = el._v;
  el._v = value;
  el._fmt = fmt;
  if (!Number.isFinite(value)) { el.textContent = '—'; return; }
  if (reduce()) { el.textContent = fmt(value); if (prev !== undefined && prev !== value) flash(el, value > prev); return; }
  const from = prev === undefined || !Number.isFinite(prev) ? 0 : prev;
  if (from === value) { el.textContent = fmt(value); return; }
  if (prev !== undefined) flash(el, value > prev);
  cancelAnimationFrame(el._raf);
  const t0 = performance.now(), dur = 800;
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
    el.textContent = fmt(from + (value - from) * e);
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}
function flash(el, up) {
  el.classList.remove('flash-up', 'flash-down');
  void el.offsetWidth;
  el.classList.add(up ? 'flash-up' : 'flash-down');
}
function setChange(el, value) {
  el.classList.toggle('up', value >= 0);
  el.classList.toggle('down', value < 0);
  setNum(el, value, fmtChange);
}

/* ---------- logo with letter-tile fallback ---------- */
function tile(symbol) {
  const t = document.createElement('span');
  t.className = 'tile';
  t.textContent = (symbol || '?').trim().charAt(0).toUpperCase() || '?';
  return t;
}
function logoEl(url, symbol) {
  const wrap = document.createElement('span');
  wrap.className = 'logo';
  if (!url || /missing/i.test(url)) { wrap.appendChild(tile(symbol)); return wrap; }
  const img = new Image();
  img.alt = '';
  img.width = 32; img.height = 32;
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.onerror = () => { wrap.replaceChildren(tile(symbol)); };
  img.src = url;
  wrap.appendChild(img);
  return wrap;
}

/* ---------- clipboard ---------- */
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}
const COPY_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8"/><path d="M10.5 5.5v-3h-8v8h3"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
function copyButton(addr, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'copy';
  b.setAttribute('aria-label', `Copy ${label} address`);
  b.title = 'Copy address';
  b.innerHTML = COPY_ICON;
  b.addEventListener('click', async () => {
    const ok = await copyText(addr);
    b.innerHTML = ok ? CHECK_ICON : COPY_ICON;
    b.classList.toggle('done', ok);
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.innerHTML = COPY_ICON; b.classList.remove('done'); }, 1600);
  });
  return b;
}

/* ---------- row construction ---------- */
const cells = ['price', 'chg', 'vol', 'liq'];
const LABELS = { price: 'Price', chg: '24h', vol: 'Volume', liq: 'Liquidity' };

function buildRow(key) {
  const row = document.createElement('div');
  row.className = 'row spot';
  row.dataset.key = key;
  row.setAttribute('role', 'row');
  row.innerHTML =
    '<span class="c rank" role="cell"></span>' +
    '<span class="c token" role="cell"><span class="logo-slot"></span><span class="tname"><b></b><small></small></span></span>' +
    cells.map((c) => `<span class="c num ${c}" role="cell" data-label="${LABELS[c]}"></span>`).join('') +
    '<span class="c act" role="cell"></span>';
  return row;
}

function skeletonRow(i) {
  const row = document.createElement('div');
  row.className = 'row skel';
  row.style.setProperty('--i', i);
  row.setAttribute('aria-hidden', 'true');
  row.innerHTML =
    `<span class="c rank"><i class="sk w2"></i></span><span class="c token"><i class="sk round"></i><span class="tname"><i class="sk w6"></i><i class="sk w4"></i></span></span>` +
    cells.map(() => '<span class="c num"><i class="sk w5"></i></span>').join('') + '<span class="c act"></span>';
  return row;
}

/* ---------- state ---------- */
const state = {
  trending: null, // last good normalized list
  own: null, // last good own-token record
  fails: 0,
  timer: null,
  inflight: null,
  firstPaint: true,
};
let rowsEl, tickerEl, statusEl, stateEl, footEl;

function parsePool(p, included) {
  const a = p.attributes || {};
  const baseId = p.relationships?.base_token?.data?.id || '';
  const quoteId = p.relationships?.quote_token?.data?.id || '';
  const inc = included.get(baseId);
  const name = String(a.name || '');
  const symbol = (inc?.attributes?.symbol || name.split('/')[0] || '?').trim();
  return {
    key: a.address || p.id,
    pool: a.address,
    token: baseId.replace(/^[a-z0-9-]+_/i, ''),
    quoteToken: quoteId.replace(/^[a-z0-9-]+_/i, ''),
    symbol,
    name: name.split('/').map((s) => s.trim()).join(' / '),
    logo: inc?.attributes?.image_url || null,
    price: parseFloat(a.base_token_price_usd),
    chg: parseFloat(a.price_change_percentage?.h24),
    vol: parseFloat(a.volume_usd?.h24),
    liq: parseFloat(a.reserve_in_usd),
  };
}

async function getJson(url) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 12000);
  state.inflight = ctl;
  try {
    const r = await fetch(url, { headers: { accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}

async function loadTrending() {
  const src = register.marketSource;
  const j = await getJson(`${src.trending}?${src.trendingParams}`);
  const included = new Map((j.included || []).map((x) => [x.id, x]));
  return (j.data || [])
    .map((p) => parsePool(p, included))
    .filter((p) => p.pool && Number.isFinite(p.vol))
    .sort((a, b) => b.vol - a.vol);
}

async function loadOwn(ca) {
  const j = await getJson(register.marketSource.pairs + ca);
  const pairs = Array.isArray(j) ? j : j?.pairs;
  const p = pairs?.[0];
  if (!p) throw new Error('no pair');
  return {
    key: 'own:' + ca,
    token: ca,
    symbol: p.baseToken?.symbol || 'OCTAPUS',
    name: p.baseToken?.name || 'Octapus',
    price: parseFloat(p.priceUsd),
    chg: Number(p.priceChange?.h24),
    vol: Number(p.volume?.h24),
    liq: Number(p.liquidity?.usd),
  };
}

/* ---------- render ---------- */
function setStatus(kind, text) {
  statusEl.dataset.kind = kind;
  stateEl.textContent = text;
}

function fillRow(row, rank, d, own) {
  row.querySelector('.rank').textContent = String(rank).padStart(2, '0');
  const slot = row.querySelector('.logo-slot');
  if (slot._k !== d.logo + '|' + d.symbol + own) {
    slot._k = d.logo + '|' + d.symbol + own;
    slot.replaceChildren(logoEl(own ? BRAND_LOGO : d.logo, d.symbol));
  }
  row.querySelector('.tname b').textContent = d.symbol;
  row.querySelector('.tname small').textContent = own ? 'Octapus token' : (d.name || shortAddr(d.token));
  setNum(row.querySelector('.price'), d.price, fmtPrice);
  setChange(row.querySelector('.chg'), d.chg);
  setNum(row.querySelector('.vol'), d.vol, fmtCompact);
  setNum(row.querySelector('.liq'), d.liq, fmtCompact);
  const act = row.querySelector('.act');
  if (!act.firstChild && d.token) act.appendChild(copyButton(d.token, d.symbol));
}

function placeholderRow() {
  const row = buildRow('own:placeholder');
  row.classList.add('own', 'own-placeholder');
  row.setAttribute('aria-disabled', 'true');
  row.querySelector('.rank').textContent = '01';
  const slot = row.querySelector('.logo-slot');
  const logo = document.createElement('span');
  logo.className = 'logo brand';
  const img = new Image();
  img.src = BRAND_LOGO; img.alt = ''; img.width = 32; img.height = 32;
  logo.appendChild(img);
  slot.appendChild(logo);
  row.querySelector('.tname b').textContent = 'OCTAPUS';
  row.querySelector('.tname small').textContent = 'Contract not announced';
  cells.forEach((c) => { row.querySelector('.' + c).textContent = '· · · · ·'; });
  return row;
}

function render() {
  const ca = contractState();
  const own = ca.state === 'stated' ? state.own : null;
  const list = state.trending || [];
  const ownAddr = ca.state === 'stated' ? ca.value.toLowerCase() : null;
  // Dedup: own token never repeats among the trending rows.
  const rest = list.filter((p) => !ownAddr || (p.token.toLowerCase() !== ownAddr && p.quoteToken.toLowerCase() !== ownAddr)).slice(0, 9);

  const wanted = [];
  if (ca.state === 'stated') wanted.push({ kind: 'own', d: own });
  else wanted.push({ kind: 'placeholder' });
  rest.forEach((d) => wanted.push({ kind: 'pool', d }));

  const existing = new Map([...rowsEl.querySelectorAll('.row:not(.skel)')].map((r) => [r.dataset.key, r]));
  rowsEl.querySelectorAll('.skel').forEach((r) => r.remove());
  const keep = new Set();
  wanted.forEach((w, i) => {
    let key, row;
    if (w.kind === 'placeholder') key = 'own:placeholder';
    else if (w.kind === 'own') key = 'own:' + ca.value;
    else key = w.d.key;
    keep.add(key);
    row = existing.get(key);
    const fresh = !row;
    if (fresh) {
      row = w.kind === 'placeholder' ? placeholderRow() : buildRow(key);
      if (w.kind === 'own') row.classList.add('own');
      row.classList.add('enter');
      row.style.setProperty('--i', i);
    }
    if (w.kind === 'pool') fillRow(row, i + 1, w.d, false);
    else if (w.kind === 'own') {
      if (w.d) fillRow(row, 1, w.d, true);
      else {
        row.querySelector('.rank').textContent = '01';
        row.querySelector('.tname b').textContent = 'OCTAPUS';
        row.querySelector('.tname small').textContent = 'Waiting for pair data';
        const slot = row.querySelector('.logo-slot');
        if (!slot.firstChild) slot.appendChild(logoEl(BRAND_LOGO, 'O'));
        cells.forEach((c) => { const el = row.querySelector('.' + c); if (el._v === undefined) el.textContent = '—'; });
      }
    }
    // order in DOM
    if (rowsEl.children[i] !== row) rowsEl.insertBefore(row, rowsEl.children[i] || null);
  });
  existing.forEach((r, k) => { if (!keep.has(k)) r.remove(); });
  // Ticker follows the raw market feed (top 10 by volume). Dedup applies to board rows 2-10 only.
  renderTicker(list.slice(0, 10).map((d) => ({ ...d, ownRow: false })));
}

function renderTicker(items) {
  if (!items.length) { tickerEl.dataset.ready = '0'; return; }
  const mk = (d) => {
    const it = document.createElement('span');
    it.className = 'tick';
    const lg = logoEl(d.ownRow ? BRAND_LOGO : d.logo, d.symbol);
    it.appendChild(lg);
    const s = document.createElement('b'); s.textContent = d.symbol; it.appendChild(s);
    const p = document.createElement('span'); p.className = 'tp'; p.textContent = fmtPrice(d.price); it.appendChild(p);
    const c = document.createElement('span'); c.className = 'tc ' + (d.chg >= 0 ? 'up' : 'down'); c.textContent = fmtChange(d.chg); it.appendChild(c);
    return it;
  };
  const track = document.createElement('div');
  track.className = 'tick-track';
  const half = document.createElement('div'); half.className = 'tick-half';
  items.forEach((d) => half.appendChild(mk(d)));
  const clone = half.cloneNode(true); clone.setAttribute('aria-hidden', 'true');
  track.append(half, clone);
  tickerEl.replaceChildren(track);
  tickerEl.dataset.ready = '1';
}

function renderErrorRows() {
  rowsEl.replaceChildren();
  const ca = contractState();
  const first = ca.state === 'stated' ? null : placeholderRow();
  if (first) { first.classList.add('enter'); rowsEl.appendChild(first); }
  for (let i = first ? 1 : 0; i < 10; i++) {
    const r = buildRow('err' + i);
    r.classList.add('enter', 'err');
    r.style.setProperty('--i', i);
    r.querySelector('.rank').textContent = String(i + 1).padStart(2, '0');
    r.querySelector('.tname b').textContent = '—';
    r.querySelector('.tname small').textContent = 'Feed unavailable';
    r.querySelector('.logo-slot').appendChild(tile('—'));
    cells.forEach((c) => { r.querySelector('.' + c).textContent = '—'; });
    rowsEl.appendChild(r);
  }
}

/* ---------- polling ---------- */
async function cycle() {
  clearTimeout(state.timer);
  if (document.hidden) return;
  const ca = contractState();
  const jobs = [loadTrending().then((t) => { state.trending = t; return true; })];
  if (ca.state === 'stated') jobs.push(loadOwn(ca.value).then((o) => { state.own = o; return true; }));
  const res = await Promise.allSettled(jobs);
  if (document.hidden) return; // aborted or finished while hidden: the visible handler restarts the cycle
  const trendOk = res[0].status === 'fulfilled';
  if (trendOk) {
    state.fails = 0;
    setStatus('live', 'Live');
    render();
    footEl.dataset.err = '0';
    state.timer = setTimeout(cycle, register.marketSource.pollMs);
  } else {
    state.fails += 1;
    if (state.trending) {
      setStatus('warn', 'Retrying · last good data kept');
      render();
    } else {
      setStatus('err', 'Feed unreachable · retrying');
      renderErrorRows();
      tickerEl.dataset.ready = '0';
    }
    footEl.dataset.err = '1';
    const delay = Math.min(register.marketSource.pollMs, 2000 * Math.pow(2, state.fails - 1));
    state.timer = setTimeout(cycle, delay);
  }
  if (res[1] && res[1].status === 'rejected' && trendOk) render();
}

export function initMarket() {
  rowsEl = document.getElementById('rows');
  tickerEl = document.getElementById('ticker');
  statusEl = document.getElementById('board-status');
  stateEl = document.getElementById('board-state');
  footEl = document.getElementById('board-foot');
  if (!isStated(register.marketSource)) { setStatus('err', 'No market source'); renderErrorRows(); return; }
  // Skeletons, then staggered fade-in to real data.
  for (let i = 0; i < 10; i++) rowsEl.appendChild(skeletonRow(i));
  tickerEl.dataset.ready = '0';
  tickerEl.innerHTML = '<div class="tick-skel"><i class="sk w5"></i><i class="sk w5"></i><i class="sk w5"></i><i class="sk w5"></i><i class="sk w5"></i><i class="sk w5"></i></div>';
  setStatus('wait', 'Connecting');
  cycle();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(state.timer); state.inflight?.abort(); }
    else cycle();
  });
}
