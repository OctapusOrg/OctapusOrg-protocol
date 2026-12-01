// REGISTER PATTERN. Every external fact is one record with a state: stated | absent | unconfirmed.
// Nothing in the UI reads a fact except through this file.

export const register = {
  project: { state: 'stated', name: 'Octapus', domain: 'octapus.org' },

  chain: {
    state: 'stated',
    name: 'Elysium',
    rpc: 'https://rpc.elysium.kinetiq.xyz',
    chainId: 99901,
    chainIdHex: '0x1863d',
    currency: 'HYPE',
    explorer: 'https://explorer.elysium.kinetiq.xyz',
  },

  // Contract address: absent until the team states it. Set { state: 'stated', value: '0x...' } to go live.
  contract: { state: 'absent', value: null },

  // Social links: store the URL, derive the handle. Absent records never produce an href.
  x: { state: 'absent', url: null },
  github: { state: 'absent', url: null },

  // Market source record. Market data follows this record only; contract state has no effect on it.
  marketSource: {
    state: 'stated',
    trending: 'https://api.geckoterminal.com/api/v2/networks/elysium/trending_pools',
    trendingParams: 'include=base_token',
    pairs: 'https://api.dexscreener.com/token-pairs/v1/elysium/',
    network: 'elysium',
    pollMs: 60000,
  },
};

export const isStated = (rec) => rec && rec.state === 'stated';

// LINK RULE: derive the handle from the stored URL. No URL, no handle, no href.
export function handleFromUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    const seg = u.pathname.split('/').filter(Boolean)[0];
    return seg || u.hostname;
  } catch {
    return null;
  }
}

export function hrefOf(rec) {
  return isStated(rec) && rec.url ? rec.url : null;
}

// GATE: a contract address is any 0x + 40 hex characters. Hex strings are never blanket-rejected.
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
export const isAddress = (v) => typeof v === 'string' && EVM_ADDRESS.test(v);

// Effective contract state, evaluated at read time so both branches stay live.
export function contractState() {
  let rec = register.contract;
  // Local QA only: lets the stated branch be exercised without editing the register. Dead in production builds.
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search).get('ca');
    if (q && isAddress(q)) rec = { state: 'stated', value: q };
  }
  if (rec.state === 'stated' && isAddress(rec.value)) return { state: 'stated', value: rec.value };
  if (rec.state === 'stated') return { state: 'unconfirmed', value: null };
  return { state: rec.state, value: null };
}

export const explorerAddressUrl = (addr) =>
  isStated(register.chain) && addr ? `${register.chain.explorer}/address/${addr}` : null;

export const shortAddr = (a) => (a && a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a || '');
