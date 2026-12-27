import { FEEDS, STORES } from './offers.js';

export const HOUR = 60 * 60 * 1000;
export const DEFAULTS = { autoCheck: true, autoOpen: false, expanded: true };
export const STORE_IDS = Object.keys(STORES);
export const sources = expanded => Object.keys(FEEDS).filter(id => expanded || id !== 'community');

const normalized = name => name.normalize('NFKC').toLowerCase().replace(/[™®©\s\p{P}]/gu, '');

// Keep a last successful snapshot per feed, so a failure of one source
// never discards the other source's offers. Prefer native listings.
export function listing(catalog, now, expanded = true) {
  const epic = visibleGames(catalog?.epic, now);
  const titles = new Set(epic.map(g => normalized(g.title)));
  if (expanded) {
    for (const extra of visibleGames(catalog?.community, now)) {
      const name = normalized(extra.title);
      if (!name || titles.has(name)) continue;
      titles.add(name);
      epic.push(extra);
    }
  }
  const steam = new Map();
  for (const feed of ['steam', 'dlc']) {
    for (const g of visibleGames(catalog?.[feed], now)) steam.set(g.product, g);
  }
  return [...epic.sort((a, b) => a.end - b.end), ...steam.values()];
}

export function visibleGames(snapshot, now) {
  // Steam doesn't publish deadlines in search. Never present old results as current.
  if (!snapshot || now - snapshot.successAt >= 3 * HOUR) return [];
  return snapshot.games.filter(game => !game.end || game.end > now);
}

export function combine(previous, responses, now, expanded = true) {
  const catalog = { checkedAt: now };
  const known = new Set();
  const priorEpic = new Set();
  for (const id of sources(expanded)) {
    const old = previous?.[id];
    for (const g of old?.games ?? []) {
      known.add(g.key);
      if (g.store === 'epic' && g.end > now) priorEpic.add(normalized(g.title));
    }
    const response = responses[id];
    if (!response) {
      // Keep a single previous snapshot for deduplication during an outage.
      // visibleGames still hides it once it becomes stale.
      catalog[id] = {
        failed: true,
        games: old?.games ?? [],
        next: old?.next ?? null,
        successAt: old?.successAt ?? 0,
      };
      continue;
    }
    catalog[id] = { ...response, successAt: now, failed: false };
  }
  const fresh = listing(catalog, now, expanded).filter(g =>
    !known.has(g.key) && !(g.store === 'epic' && priorEpic.has(normalized(g.title))));
  return { catalog, fresh };
}

export function boundary(catalog, now) {
  const epic = catalog?.epic;
  const times = [epic?.next?.start, ...listing(catalog, now).map(game => game.end)];
  const next = Math.min(...times.filter(t => t > now));
  return Number.isFinite(next) ? next + 60_000 : null;
}
