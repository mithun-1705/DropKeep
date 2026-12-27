import { fetchOffers, links } from './offers.js';
import { boundary, combine, DEFAULTS, STORE_IDS, visibleGames } from './catalog.js';

const PERIODIC = 'hourly';
const ROTATION = 'epic-rotation';
const ALERT = 'dropkeep-new';
const settings = () => chrome.storage.local.get(DEFAULTS);

async function schedule(catalog) {
  const { autoCheck } = await settings();
  if (!autoCheck) {
    await Promise.all([chrome.alarms.clear(PERIODIC), chrome.alarms.clear(ROTATION)]);
    return;
  }
  if (!await chrome.alarms.get(PERIODIC)) {
    await chrome.alarms.create(PERIODIC, { periodInMinutes: 60 });
  }
  const when = boundary(catalog, Date.now());
  if (when) await chrome.alarms.create(ROTATION, { when });
  else await chrome.alarms.clear(ROTATION);
}

async function badge(catalog, enabled) {
  const count = STORE_IDS.reduce((sum, id) => sum + visibleGames(catalog?.[id], Date.now()).length, 0);
  const missing = STORE_IDS.some(id => catalog?.[id]?.failed);
  const text = count ? String(count) : missing ? '!' : '';
  await chrome.action.setBadgeBackgroundColor({ color: count ? '#66F0C7' : '#FBC274' });
  await chrome.action.setBadgeTextColor({ color: '#111323' });
  await chrome.action.setBadgeText({ text: enabled ? text : '' });
}

async function announce(games, autoOpen) {
  if (!games.length) return;
  if (autoOpen) {
    // Open at most three background tabs. Never navigate an existing tab,
    // send a click to a website, or start a native app without a user gesture.
    const urls = [...new Set(games.map(game => links(game).web))].slice(0, 3);
    await Promise.allSettled(urls.map(url => chrome.tabs.create({ url, active: false })));
  }
  if (await chrome.permissions.contains({ permissions: ['notifications'] })) {
    await chrome.notifications.create(ALERT, {
      type: 'basic',
      iconUrl: 'icons/128.png',
      title: games.length === 1 ? 'New free game' : games.length + ' new free games',
      message: games.map(g => g.title).join(' · ').slice(0, 180),
      contextMessage: 'Open Dropkeep to see the offers',
    });
  }
}

async function update(manual) {
  if (!manual && !(await settings()).autoCheck) return;
  const { catalog: previous } = await chrome.storage.local.get('catalog');
  const responses = Object.fromEntries(await Promise.all(STORE_IDS.map(async id => {
    try {
      return [id, await fetchOffers(id)];
    } catch {
      // A broken feed must not prevent the other store from updating.
      return [id, null];
    }
  })));
  const { catalog, fresh } = combine(previous, responses, Date.now());
  await chrome.storage.local.set({ catalog });
  const { autoCheck, autoOpen } = await settings();
  await Promise.all([badge(catalog, autoCheck), schedule(catalog)]);
  if (autoCheck) {
    try {
      await announce(fresh, autoOpen);
    } catch {
      // Chrome or the OS may block an alert. The catalog is still usable.
      console.warn('Dropkeep could not deliver the desktop alert.');
    }
  }
}

let checking;
function refresh(manual = false) {
  checking ??= update(manual).finally(() => { checking = null; });
  return checking;
}

async function startup() {
  const { catalog } = await chrome.storage.local.get('catalog');
  await schedule(catalog);
  if ((await settings()).autoCheck) await refresh();
}

chrome.runtime.onInstalled.addListener(startup);
chrome.runtime.onStartup.addListener(startup);
chrome.alarms.onAlarm.addListener(alarm => {
  if ([PERIODIC, ROTATION].includes(alarm.name)) return refresh();
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes.autoCheck) return;
  const { catalog } = await chrome.storage.local.get('catalog');
  await schedule(catalog);
  if (changes.autoCheck.newValue) await refresh();
  else await badge(catalog, false);
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'check') return false;
  refresh(true).then(() => respond(true), () => respond(false));
  return true;
});

// The API is only available after the optional permission is granted.
function notificationClick(id) {
  if (id !== ALERT) return;
  chrome.notifications.clear(id);
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
}
function listenForNotifications() {
  const event = chrome.notifications?.onClicked;
  if (event && !event.hasListener(notificationClick)) event.addListener(notificationClick);
}
listenForNotifications();
chrome.permissions.onAdded.addListener(listenForNotifications);
