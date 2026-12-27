import test from 'node:test';
import assert from 'node:assert/strict';
import { combine, listing, sources, HOUR } from '../extension/catalog.js';
import { links, parseCommunity, parseSteam } from '../extension/offers.js';

const now = Date.UTC(2026, 11, 27, 14);
const giveaway = (id, title, extra = {}) => ({
  id, title: title + ' (Epic Games) Giveaway', end_date: '2026-12-30 23:59:00',
  type: 'Game', platforms: 'PC, Epic Games Store', status: 'Active', ...extra,
});
const featured = { store: 'epic', key: 'epic:first:1', title: 'First', end: now + 3 * HOUR, product: 'first' };
const weekly = { games: [featured] };
const extras = parseCommunity([giveaway(101, 'FIRST'), giveaway(102, 'Second')], now);
const empty = { games: [] };

test('Community game discovery works with new titles, without opening external redirects', () => {
  const entry = giveaway(999999, 'A & B: Into the Fog', {
    open_giveaway_url: 'https://untrusted.invalid/redirect', image: 'https://untrusted.invalid/tracker',
  });
  const { games } = parseCommunity([entry], now);
  assert.equal(games.length, 1);
  assert.equal(games[0].title, 'A & B: Into the Fog');
  const target = new URL(links(games[0]).web);
  assert.equal(target.origin, 'https://store.epicgames.com');
  assert.equal(target.searchParams.get('q'), 'A & B: Into the Fog');
  assert.equal(games[0].approximate, '2026-12-30');
  assert.ok(!JSON.stringify(games).includes('untrusted'));
  assert.equal(links(games[0]).launcher, undefined);
});

test('Skip expired, inactive, mobile, trial, loot and non-Epic entries', () => {
  const data = [
    giveaway(1, 'Old', { end_date: '2026-12-26 23:59:00' }),
    giveaway(2, 'Inactive', { status: 'Expired' }),
    giveaway(3, 'Mobile only', { platforms: 'Epic Games Store, Android, iOS' }),
    giveaway(4, 'Demo'), giveaway(5, 'Tokens', { type: 'Loot' }),
    giveaway(6, 'Different store', { platforms: 'PC, Steam' }),
    giveaway(7, 'Bad date', { end_date: 'N/A' }),
  ];
  assert.deepEqual(parseCommunity(data, now).games, []);
  assert.throws(() => parseCommunity({ error: 'rate limit' }, now));
});

test('Verified metadata cannot create offers, extend a sale or carry over to a reused ID', () => {
  assert.deepEqual(parseCommunity([], now).games, []);
  const item = giveaway(3915, 'The Seven Enchantments', { end_date: '2026-12-29 23:59:00' });
  const [g] = parseCommunity([item], now).games;
  assert.equal(g.product, 'the-seven-enchantments-374db8');
  assert.equal(g.end, Date.parse('2026-12-29T20:02:00Z'));
  assert.deepEqual(parseCommunity([item], g.end).games, []);
  const later = { ...item, end_date: '2027-03-01 23:59:00' };
  assert.equal(parseCommunity([later], now).games[0].product, '');
});

test('The official Epic record wins and a source switch does not send another alert', () => {
  const response = { epic: weekly, community: extras, steam: empty, dlc: empty };
  const first = combine(null, response, now);
  assert.deepEqual(first.fresh.map(x => x.title), ['First', 'Second']);
  assert.deepEqual(listing(first.catalog, now)[0], featured);
  const second = combine(first.catalog, { ...response, epic: empty }, now + 1000);
  assert.deepEqual(second.fresh, []);
  const back = combine(second.catalog, response, now + 2000);
  assert.deepEqual(back.fresh, []);
  assert.deepEqual(listing(first.catalog, now, false), [featured]);
  assert.deepEqual(sources(false), ['epic', 'steam', 'dlc']);
  assert.equal(combine(first.catalog, response, now, false).catalog.community, undefined);
});

test('A broken community feed cannot hide official results and cannot leave stale extras live', () => {
  const original = combine(null, { epic: weekly, community: extras }, now).catalog;
  const failed = combine(original, { epic: weekly, community: null }, now + HOUR).catalog;
  assert.equal(listing(failed, now + HOUR).length, 2);
  assert.ok(failed.community.failed);
  const replacement = { ...featured, title: 'New', end: now + 5 * HOUR };
  const newer = combine(failed, { epic: { games: [replacement] } }, now + 3 * HOUR);
  assert.deepEqual(listing(newer.catalog, now + 3 * HOUR), [replacement]);
});

test('Steam DLC requires the base game and never uses a standalone installer', () => {
  const search = { success: 1, total_count: 1, results_html:
    '<a class="search_result_row" data-ds-appid="42"><span class="title">Holiday Pack</span>'
    + '<div data-discount="100" data-price-final="0"></div></a>' };
  const { catalog, fresh } = combine(null, {
    epic: empty, steam: parseSteam(search), dlc: parseSteam(search, true), community: empty,
  }, now);
  assert.equal(fresh.length, 1);
  assert.equal(listing(catalog, now)[0].dlc, true);
  assert.deepEqual(links(fresh[0]), { web: 'https://store.steampowered.com/app/42/' });
});
