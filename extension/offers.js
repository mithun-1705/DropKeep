// Shared by the service worker, the popup and the offline test suite.
// No website DOM, authentication, or account-specific API is involved.
export const STORES = {
  epic: {
    name: 'Epic Games',
    feed: 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US',
    browse: 'https://store.epicgames.com/en-US/free-games',
  },
  steam: {
    name: 'Steam',
    feed: 'https://store.steampowered.com/search/results/?query&start=0&count=100&maxprice=free&specials=1&category1=998&infinite=1&l=english',
    browse: 'https://store.steampowered.com/search/?maxprice=free&specials=1&category1=998',
  },
};

const SLUG = /^[a-z0-9][a-z0-9_-]{0,149}$/i;
const APP_ID = /^[1-9]\d{0,9}$/;
const textOnly = value => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 160)
  : '';
const array = value => Array.isArray(value) ? value : [];

// Build destinations from validated identifiers. Never follow URLs supplied by a feed.
export function links({ store, product }) {
  if (store === 'steam' && typeof product === 'string' && APP_ID.test(product)) {
    return {
      web: 'https://store.steampowered.com/app/' + product + '/',
      launcher: 'steam://install/' + product,
    };
  }
  if (store === 'epic' && typeof product === 'string' && SLUG.test(product)) {
    return {
      web: 'https://store.epicgames.com/en-US/p/' + product,
      launcher: 'com.epicgames.launcher://store/product/' + product,
    };
  }
  return { web: store === 'steam' ? STORES.steam.browse : STORES.epic.browse };
}

function epicProduct(item) {
  const mappings = [...array(item.offerMappings), ...array(item.catalogNs?.mappings)];
  const pages = mappings.filter(m => m?.pageType === 'productHome').map(m => m.pageSlug);
  const candidates = [...pages, item.productSlug, array(item.customAttributes).find(
    attr => attr?.key === 'com.epicgames.app.productSlug'
  )?.value];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const slug = candidate.replace(/\/home$/i, '');
    if (SLUG.test(slug) && !['null', 'undefined', 'free-games'].includes(slug)) return slug;
  }
  return '';
}

function windows(groups) {
  return array(groups).flatMap(group => array(group?.promotionalOffers))
    .filter(p => p?.discountSetting?.discountType === 'PERCENTAGE'
      && p.discountSetting.discountPercentage === 0)
    .map(p => ({ start: Date.parse(p.startDate), end: Date.parse(p.endDate) }))
    .filter(p => Number.isFinite(p.start) && Number.isFinite(p.end) && p.start < p.end);
}

export function parseEpic(data, now) {
  const items = data?.data?.Catalog?.searchStore?.elements;
  if (!Array.isArray(items) || data.errors?.length) throw new Error('Unexpected Epic catalog');
  const live = new Map();
  const upcoming = new Map();
  for (const item of items) {
    const title = textOnly(item?.title);
    if (!title || (item.status && item.status !== 'ACTIVE')) continue;
    const categories = array(item.categories).map(category => category?.path);
    const vaulted = categories.includes('freegames/vaulted');
    if (/ADD.?ON|DLC|CONSUMABLE|DEMO|SUBSCRIPTION/i.test(item.offerType)
      || categories.some(path => /^(addons|dlc|demos)(\/|$)/i.test(path))) continue;
    const product = epicProduct(item);
    const id = product || textOnly(item.id);
    if (!id) continue;
    const price = item.price?.totalPrice;
    // Epic sometimes supplies a zero-base-price placeholder even after a
    // mystery reveal. Require the revealed product AND an active free window.
    if (price?.discountPrice === 0 && (price.originalPrice > 0 || (vaulted && product))) {
      for (const { start, end } of windows(item.promotions?.promotionalOffers)) {
        if (start <= now && now < end) {
          live.set(id, { store: 'epic', key: 'epic:' + id + ':' + start, title, product, end });
        }
      }
    }
    for (const { start } of windows(item.promotions?.upcomingPromotionalOffers)) {
      if (start > now) upcoming.set(id, { title: vaulted && !product ? 'Mystery game' : title, start });
    }
  }
  return {
    games: [...live.values()].sort((a, b) => a.end - b.end),
    next: [...upcoming.values()].sort((a, b) => a.start - b.start)[0] ?? null,
  };
}

const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', reg: '®', trade: '™' };
function steamTitle(html) {
  // Decode into plain text only. Remote markup never enters a live document.
  return textOnly(html?.replace(/<[^>]*>/g, '').replace(
    /&(amp|quot|apos|lt|gt|nbsp|reg|trade|#\d{1,7}|#x[\da-fA-F]{1,6});/g,
    (original, code) => {
      if (entities[code]) return entities[code];
      const point = code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : original;
    }
  ));
}

export function parseSteam(data) {
  const html = data?.results_html;
  if (![1, true].includes(data?.success) || typeof html !== 'string' || !Number.isInteger(data.total_count)) {
    throw new Error('Unexpected Steam response');
  }
  // Steam's games-only specials search returns fragments of HTML, including
  // unrelated paid games. A single price block must show both 100% and zero.
  const results = new Map();
  let understood = 0;
  for (const row of html.split(/<\/a\s*>/i)) {
    const tag = row.match(/<a\b[^>]*\bsearch_result_row\b[^>]*>/i)?.[0];
    const product = tag?.match(/\bdata-ds-appid=["'](\d+)["']/i)?.[1];
    if (!product || !APP_ID.test(product)) continue;
    const title = steamTitle(row.match(/<span\s+class=["']title["'][^>]*>([\s\S]*?)<\/span>/i)?.[1]);
    if (!title) continue;
    const blocks = row.match(/<div\b[^>]*\bdata-discount=["']\d+["'][^>]*>/gi) ?? [];
    if (blocks.length === 0) continue;
    understood++;
    if (!blocks.some(b => /\bdata-discount=["']100["']/i.test(b)
      && /\bdata-price-final=["']0["']/i.test(b))) continue;
    if (/\b(free weekend|free trial|playtest|demo)\b/i.test(title)) continue;
    results.set(product, { store: 'steam', key: 'steam:' + product, product, title });
  }
  if (data.total_count > 0 && !understood) throw new Error('Unrecognized Steam markup');
  return { games: [...results.values()], next: null };
}

export async function fetchOffers(store, request = fetch) {
  const response = await request(STORES[store].feed, {
    method: 'GET',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Store unavailable');
  const data = await response.json();
  return store === 'epic' ? parseEpic(data, Date.now()) : parseSteam(data);
}
