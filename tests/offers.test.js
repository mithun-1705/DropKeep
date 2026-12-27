import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fetchOffers, links, parseEpic, parseSteam, STORES, FEEDS } from '../extension/offers.js';
import { boundary, combine, HOUR, visibleGames } from '../extension/catalog.js';

const now = Date.UTC(2026, 5, 12, 9);
const date = hours => new Date(now + hours * HOUR).toISOString();
const promo = (start, end, discountPercentage = 0) => [{ promotionalOffers: [{
  startDate: date(start), endDate: date(end),
  discountSetting: { discountType: 'PERCENTAGE', discountPercentage },
}] }];
const epic = (extra = {}) => ({
  title: 'Example', id: 'game-id', status: 'ACTIVE', productSlug: 'example/home',
  offerType: 'BASE_GAME', price: { totalPrice: { originalPrice: 999, discountPrice: 0 } },
  promotions: { promotionalOffers: promo(-1, 4) }, ...extra,
});
const catalog = (...elements) => ({ data: { Catalog: { searchStore: { elements } } } });
const steamRow = (id, title = 'First &amp; Second', pct = 100, cents = 0) =>
  '<a href="https://untrusted.invalid" data-ds-appid="' + id + '" class="search_result_row ds_collapse_flag ">'
  + '<span class="title">' + title + '</span><div data-price-final="' + cents
  + '" data-bundlediscount="0" data-discount="' + pct + '"></div></a>';
const results = (...rows) => ({ success: 1, results_html: rows.join('\n'), total_count: rows.length });

test('Epic includes only a zero-price offer in its active window and deduplicates products', () => {
  const response = catalog(epic(), epic(), epic({ productSlug: 'future', promotions: { promotionalOffers: promo(1, 3) } }),
    epic({ productSlug: 'over', promotions: { promotionalOffers: promo(-2, 0) } }),
    epic({ productSlug: 'paid', price: { totalPrice: { originalPrice: 999, discountPrice: 10 } } }),
    epic({ productSlug: 'partial', promotions: { promotionalOffers: promo(-1, 4, 20) } }),
    epic({ productSlug: 'always-free', price: { totalPrice: { originalPrice: 0, discountPrice: 0 } } }),
    epic({ productSlug: 'extra', offerType: 'ADD_ON' }), epic({ productSlug: 'dlc', categories: [{ path: 'addons' }] }));
  const { games } = parseEpic(response, now);
  assert.equal(games.length, 1);
  assert.equal(games[0].product, 'example');
  assert.equal(games[0].end, now + 4 * HOUR);
});

test('Epic handles a revealed vaulted game with a zero base price, and previews a mystery game', () => {
  const vault = { categories: [{ path: 'freegames/vaulted' }], price: { totalPrice: { discountPrice: 0, originalPrice: 0 } } };
  const { games, next } = parseEpic(catalog(epic(vault), epic({
    ...vault, id: 'mystery', productSlug: '[]', promotions: { upcomingPromotionalOffers: promo(4, 28) },
  })), now);
  assert.deepEqual(next, { title: 'Mystery game', start: now + 4 * HOUR });
  assert.deepEqual(games.map(g => g.title), ['Example']);
  assert.equal(boundary({ epic: { games, next } }, now), now + 4 * HOUR + 60_000);
  assert.equal(boundary({ epic: { games, next } }, now + 4 * HOUR), null);
});

test('Epic uses safe mappings and falls back to the official free games page', () => {
  const { games } = parseEpic(catalog(
    epic({ productSlug: '../bogus', offerMappings: [{ pageType: 'productHome', pageSlug: 'example-2' }] }),
    epic({ id: 'fallback', productSlug: 'https://example.org' })), now);
  assert.equal(links(games[0]).web, 'https://store.epicgames.com/en-US/p/example-2');
  assert.equal(links(games[0]).launcher, 'com.epicgames.launcher://store/product/example-2');
  assert.deepEqual(links(games[1]), { web: STORES.epic.browse });
});

test('Steam checks both the final price and discount within the same block', () => {
  const { games } = parseSteam(results(
    steamRow(1), steamRow(1), steamRow(2, 'Regular sale', 80, 599), steamRow(3, 'Free game', 0),
    steamRow(4, 'Free Weekend'), steamRow(5, 'Game demo'), steamRow(6, 'Bad price', 100, 9),
    steamRow('1,2'), steamRow(7, 'Mismatch', 95).replace('</a>', '<div data-discount="100" data-price-final="50"></div></a>'),
  ));
  assert.deepEqual(games, [{ store: 'steam', product: '1', title: 'First & Second', key: 'steam:1' }]);
  assert.deepEqual(links(games[0]), { web: 'https://store.steampowered.com/app/1/', launcher: 'steam://install/1' });
});

test('Steam decodes titles as plain text and accepts an empty search', () => {
  assert.equal(parseSteam(results(steamRow(23, 'A&#39;s &#x26; B'))).games[0].title, "A's & B");
  assert.deepEqual(parseSteam(results()).games, []);
});

test('Bad data reports a store failure instead of a successful empty list', () => {
  assert.throws(() => parseEpic({ errors: ['denied'] }, now));
  assert.throws(() => parseSteam({ success: 0, results_html: '', total_count: 0 }));
  assert.throws(() => parseSteam(results('<div>layout changed</div>')));
});

test('Invalid identifiers cannot redirect a store or launch an arbitrary application', () => {
  for (const product of ['//host', 'x?a=1', '#', '../file', 'javascript:alert(1)', '42/other', 'x%0A', ['42']]) {
    for (const store of ['steam', 'epic']) {
      assert.deepEqual(links({ store, product }), { web: STORES[store].browse });
    }
  }
});

test('All four feeds use fixed GETs without cookies, redirects or referrers', async () => {
  const calls = [];
  const request = async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
    assert.equal(options.method, 'GET');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.body, undefined);
    assert.equal(options.headers, undefined);
    assert.ok(options.signal instanceof AbortSignal);
    return { ok: true, json: async () => url === FEEDS.epic ? catalog() : url === FEEDS.community ? [] : results() };
  };
  await fetchOffers('epic', request);
  await fetchOffers('steam', request);
  await fetchOffers('dlc', request);
  await fetchOffers('community', request);
  assert.deepEqual(calls, Object.values(FEEDS));
  assert.match(calls[1], /category1=998/);
  assert.match(calls[2], /category1=21/);
  await assert.rejects(fetchOffers('steam', async () => ({ ok: false })));
});

test('An outage preserves the last good results, hides stale offers and avoids repeat alerts', () => {
  const feeds = { epic: parseEpic(catalog(epic()), now), steam: parseSteam(results(steamRow(11))) };
  const first = combine(undefined, feeds, now);
  assert.equal(first.fresh.length, 2);
  const outage = combine(first.catalog, { steam: null, epic: feeds.epic }, now + HOUR);
  assert.equal(outage.catalog.steam.failed, true);
  assert.equal(outage.catalog.epic.failed, false);
  assert.deepEqual(outage.fresh, []);
  assert.equal(visibleGames(outage.catalog.steam, now + HOUR).length, 1);
  assert.equal(visibleGames(outage.catalog.steam, now + 3 * HOUR).length, 0);
  const long = combine(outage.catalog, {}, now + 3 * HOUR);
  assert.deepEqual(combine(long.catalog, feeds, now + 3 * HOUR).fresh, []);
  assert.deepEqual(visibleGames({ ...first.catalog.epic, successAt: now + 3 * HOUR }, now + 4 * HOUR), []);
});

test('A new Epic giveaway for a previously offered game triggers an alert', () => {
  const initial = combine(undefined, { epic: parseEpic(catalog(epic()), now) }, now);
  const future = now + 12 * HOUR;
  const later = parseEpic(catalog(epic({ promotions: { promotionalOffers: promo(10, 50) } })), future);
  assert.equal(combine(initial.catalog, { epic: later }, future).fresh.length, 1);
});

test('The manifest limits permissions and bundles all code and graphics', () => {
  const read = name => readFileSync(new URL('../extension/' + name, import.meta.url), 'utf8');
  const manifest = JSON.parse(read('manifest.json'));
  assert.deepEqual(manifest.host_permissions, [
    'https://store-site-backend-static.ak.epicgames.com/*', 'https://store.steampowered.com/*', 'https://www.gamerpower.com/*',
  ]);
  assert.deepEqual(manifest.permissions, ['alarms', 'storage']);
  assert.deepEqual(manifest.optional_permissions, ['notifications']);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.externally_connectable, undefined);
  assert.doesNotMatch(read('popup.html').replace('href="https://www.gamerpower.com/"', '') + read('popup.css'), /https:\/\//);
  assert.doesNotMatch(read('popup.js') + read('worker.js'), /innerHTML|\.cookies\b|\.history\b|\.storage\.sync/);
});
