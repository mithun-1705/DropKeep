import { STORES } from './offers.js';

export const HOUR = 60 * 60 * 1000;
export const DEFAULTS = { autoCheck: true, autoOpen: false };
export const STORE_IDS = Object.keys(STORES);

export function visibleGames(snapshot, now) {
  // Steam doesn't publish deadlines in search. Never present old results as current.
  if (!snapshot || now - snapshot.successAt >= 3 * HOUR) return [];
  return snapshot.games.filter(game => !game.end || game.end > now);
}

export function combine(previous, responses, now) {
  const catalog = { checkedAt: now };
  const fresh = [];
  for (const id of STORE_IDS) {
    const old = previous?.[id];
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
    const known = new Set(old?.games.map(game => game.key));
    catalog[id] = { ...response, successAt: now, failed: false };
    fresh.push(...visibleGames(catalog[id], now).filter(game => !known.has(game.key)));
  }
  return { catalog, fresh };
}

export function boundary(catalog, now) {
  const epic = catalog?.epic;
  const times = [epic?.next?.start, ...(epic?.games ?? []).map(game => game.end)];
  const next = Math.min(...times.filter(t => t > now));
  return Number.isFinite(next) ? next + 60_000 : null;
}
