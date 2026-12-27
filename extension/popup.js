import { links, STORES } from './offers.js';
import { DEFAULTS, HOUR, STORE_IDS, visibleGames } from './catalog.js';

const $ = id => document.getElementById(id);
let catalog;
let checking = false;
let autoCheck = true;

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function anchor(url, text, className, glyph) {
  const link = element('a', className, text);
  link.href = url;
  link.rel = 'noopener noreferrer';
  if (url.startsWith('https://')) link.target = '_blank';
  if (glyph === 'client') link.prepend(icon(glyph));
  else link.append(icon(glyph));
  return link;
}

function elapsed(ms) {
  if (ms < 60_000) return 'just now';
  if (ms < HOUR) return Math.floor(ms / 60_000) + ' min ago';
  if (ms < 24 * HOUR) return Math.floor(ms / HOUR) + ' hr ago';
  return Math.floor(ms / (24 * HOUR)) + ' d ago';
}

function localTime(ms) {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function remaining(ms) {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  if (min < 60) return min + 'm left';
  const hours = Math.floor(min / 60);
  if (hours < 24) return hours + 'h ' + (min % 60) + 'm left';
  return Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h left';
}

function gameRow(game, now) {
  const row = element('article', 'game');
  const title = element('div', 'title-row');
  title.append(element('h4', '', game.title));
  if (game.end) {
    const ms = game.end - now;
    const deadline = element('time', 'deadline' + (ms < 24 * HOUR ? ' soon' : ''), remaining(ms));
    deadline.dateTime = new Date(game.end).toISOString();
    deadline.title = 'Ends ' + localTime(game.end);
    deadline.prepend(icon('time'));
    title.append(deadline);
  }
  const actions = element('div', 'actions');
  const { web, launcher } = links(game);
  const view = anchor(web, 'View offer', 'primary', 'external');
  view.title = 'Check the price and claim in ' + STORES[game.store].name;
  actions.append(view);
  if (launcher) {
    const steam = game.store === 'steam';
    const open = anchor(launcher, steam ? 'Install in Steam' : 'Open launcher', 'secondary', 'client');
    open.title = steam ? 'After claiming, open the Steam install prompt'
      : 'View in Epic Games Launcher. Install from your library after claiming.';
    actions.append(open);
  }
  row.append(title, actions);
  return row;
}

function storePanel(id, games, now) {
  const data = catalog?.[id];
  const store = STORES[id];
  const panel = element('section', 'panel store ' + id);
  const head = element('div', 'store-head');
  const browse = anchor(store.browse, 'Visit store', '', 'external');
  browse.setAttribute('aria-label', 'Visit ' + store.name);
  head.append(element('h3', '', store.name), browse);
  panel.append(head);
  const stale = data && now - data.successAt >= 3 * HOUR;
  if (data?.failed || stale) {
    const status = data.failed ? 'Check failed.' : 'Offers may have changed.';
    const note = games.length ? ' Showing results from ' + elapsed(now - data.successAt) + '.'
      : ' Refresh or check the store.';
    panel.append(element('p', 'warning', status + note));
  } else if (!games.length) {
    panel.append(element('p', 'empty', !data ? 'Checking the store…' : 'No free-to-keep games found.'));
  }
  for (const game of games) panel.append(gameRow(game, now));
  if (!stale && data?.next?.start > now) {
    const next = element('div', 'upcoming');
    const time = element('time', '', localTime(data.next.start));
    time.dateTime = new Date(data.next.start).toISOString();
    const name = 'Up next · ' + data.next.title;
    next.append(icon('next'), element('span', '', name), time);
    next.title = name + ' · ' + time.textContent;
    panel.append(next);
  }
  return panel;
}

function render() {
  const now = Date.now();
  let count = 0;
  const panels = STORE_IDS.map(id => {
    const games = visibleGames(catalog?.[id], now);
    count += games.length;
    return storePanel(id, games, now);
  });
  const incomplete = STORE_IDS.some(id => !catalog?.[id] || catalog[id].failed
    || now - catalog[id].successAt >= 3 * HOUR);
  let heading = count === 1 ? '1 game live' : count + ' games live';
  if (incomplete) heading = count ? count + (count === 1 ? ' game found' : ' games found') : 'Check stores';
  else if (!count) heading = 'No games live';
  if (checking && !catalog) heading = 'Checking…';
  $('summary').textContent = heading;
  $('checked').textContent = checking ? 'Checking stores…' : catalog
    ? 'Checked ' + elapsed(now - catalog.checkedAt) : 'Refresh to check for games';
  $('stores').replaceChildren(...panels);
  $('check').disabled = checking;
  $('schedule').textContent = autoCheck ? 'Checks hourly' : 'Manual checks';
}

async function check() {
  if (checking) return;
  checking = true;
  $('error').hidden = true;
  render();
  try {
    if (!await chrome.runtime.sendMessage({ type: 'check' })) throw new Error();
    ({ catalog } = await chrome.storage.local.get('catalog'));
  } catch {
    $('error').textContent = 'Could not complete the check. Please refresh.';
    $('error').hidden = false;
  } finally {
    checking = false;
    render();
  }
}

function showSettings(show) {
  $('home').hidden = show;
  $('options').hidden = !show;
  document.querySelector('main').scrollTop = 0;
  $(show ? 'back-button' : 'settings').focus({ preventScroll: true });
}

async function preferences() {
  const options = await chrome.storage.local.get(DEFAULTS);
  autoCheck = options.autoCheck;
  $('autoCheck').checked = autoCheck;
  $('autoOpen').checked = options.autoOpen;
  $('notifications').checked = await chrome.permissions.contains({ permissions: ['notifications'] });
  $('autoOpen').disabled = $('notifications').disabled = !autoCheck;
  render();
}

$('settings').onclick = $('privacy').onclick = () => showSettings(true);
$('back-button').onclick = () => showSettings(false);
$('check').onclick = check;
for (const option of ['autoCheck', 'autoOpen']) {
  $(option).onchange = async () => {
    await chrome.storage.local.set({ [option]: $(option).checked });
    await preferences();
  };
}
$('notifications').onchange = async () => {
  const permission = { permissions: ['notifications'] };
  const enable = $('notifications').checked;
  const ok = await (enable ? chrome.permissions.request(permission) : chrome.permissions.remove(permission))
    .catch(() => false);
  $('permission-status').hidden = ok;
  $('permission-status').textContent = ok ? '' : 'Chrome did not change notification access.';
  await preferences();
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.catalog) {
    catalog = changes.catalog.newValue;
    render();
  }
  if (changes.autoCheck || changes.autoOpen) preferences();
});

({ catalog } = await chrome.storage.local.get('catalog'));
await preferences();
if (autoCheck && (!catalog || Date.now() - catalog.checkedAt >= HOUR)) check();
setInterval(() => { if (!document.querySelector('#stores :focus')) render(); }, 30_000);
