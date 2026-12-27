import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEDS } from '../extension/offers.js';

function event() {
  const listeners = new Set();
  return {
    addListener: listener => listeners.add(listener),
    hasListener: listener => listeners.has(listener),
    emit: (...args) => Promise.all([...listeners].map(listener => listener(...args))),
  };
}

test('Worker schedules checks, deduplicates alarms, respects opt-ins and supports manual mode', async t => {
  const state = {};
  const alarms = new Map();
  const tabs = [];
  const alerts = [];
  const badge = [];
  let permitted = false;
  let requests = 0;
  let ids = [10];
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    delete globalThis.chrome;
  });
  globalThis.chrome = {
    runtime: { id: 'test', onInstalled: event(), onStartup: event(), onMessage: event() },
    storage: {
      local: {
        get: async query => typeof query === 'string' ? { [query]: state[query] } : { ...query, ...state },
        set: async changes => Object.assign(state, changes),
      },
      onChanged: event(),
    },
    alarms: {
      onAlarm: event(), get: async name => alarms.get(name),
      clear: async name => alarms.delete(name), create: async (name, info) => alarms.set(name, info),
    },
    action: {
      setBadgeBackgroundColor: async () => {}, setBadgeTextColor: async () => {},
      setBadgeText: async ({ text }) => badge.push(text),
    },
    tabs: { create: async details => tabs.push(details) },
    permissions: { contains: async () => permitted, onAdded: event() },
    notifications: { onClicked: event(), create: async (id, options) => alerts.push(options) },
  };
  globalThis.fetch = async url => {
    requests++;
    if (url === FEEDS.community) return { ok: true, json: async () => [] };
    if (url === FEEDS.dlc) return { ok: true, json: async () => ({ success: 1, total_count: 0, results_html: '' }) };
    return { ok: true, json: async () => url === FEEDS.epic
      ? { data: { Catalog: { searchStore: { elements: [] } } } }
      : { success: 1, total_count: ids.length, results_html: ids.map(id =>
        '<a data-ds-appid="' + id + '" class="search_result_row"><span class="title">Game '
        + id + '</span><div data-discount="100" data-price-final="0"></div></a>').join('') } };
  };
  await import('../extension/worker.js');
  await chrome.runtime.onInstalled.emit();
  assert.equal(requests, 4);
  assert.equal(alarms.get('hourly').periodInMinutes, 60);
  assert.equal(badge.at(-1), '1');
  assert.equal(alerts.length, 0);
  assert.equal(tabs.length, 0);

  const tick = () => chrome.alarms.onAlarm.emit({ name: 'hourly' });
  permitted = true;
  state.autoOpen = true;
  ids = [10, 11, 12, 13, 14];
  await Promise.all([tick(), tick()]);
  assert.equal(requests, 8);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].title, '4 new free offers');
  assert.equal(tabs.length, 3);
  assert.equal(tabs[0].url, 'https://store.steampowered.com/app/11/');
  assert.ok(tabs.every(tab => tab.active === false));
  await tick();
  assert.equal(alerts.length, 1);
  assert.equal(tabs.length, 3);

  state.autoCheck = false;
  await chrome.storage.onChanged.emit({ autoCheck: { newValue: false } }, 'local');
  assert.equal(alarms.size, 0);
  assert.equal(badge.at(-1), '');
  await tick();
  await chrome.runtime.onStartup.emit();
  assert.equal(requests, 12);
  state.expanded = false;
  await chrome.storage.onChanged.emit({ expanded: { newValue: false } }, 'local');
  assert.equal(state.catalog.community, undefined);
  ids.push(15);
  const message = { type: 'check' };
  await chrome.runtime.onMessage.emit(message, { id: 'other' }, () => assert.fail('Foreign message received'));
  assert.equal(requests, 12);
  const success = await new Promise(resolve => chrome.runtime.onMessage.emit(message, { id: 'test' }, resolve));
  assert.equal(success, true);
  assert.equal(requests, 15);
  assert.equal(state.catalog.steam.games.length, 6);
  assert.equal(alarms.size, 0);
  assert.equal(alerts.length, 1);
  assert.equal(tabs.length, 3);
});
