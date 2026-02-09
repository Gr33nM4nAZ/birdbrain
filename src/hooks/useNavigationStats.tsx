import { useCallback, useMemo } from 'react';
import { useAuth } from './useAuth';

interface PageVisit {
  visits: number;
  lastVisit: string; // ISO date
}

interface PageStats {
  [path: string]: PageVisit;
}

const STORAGE_PREFIX = 'birdbrain_nav_stats_';
const DECAY_FACTOR = 0.95; // per day

function getStorageKey(userId: string) {
  return `${STORAGE_PREFIX}${userId}`;
}

function loadStats(userId: string): PageStats {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStats(userId: string, stats: PageStats) {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(stats));
  } catch {
    // localStorage full or unavailable
  }
}

function getEffectiveVisits(visit: PageVisit): number {
  const daysSince = Math.max(0, 
    (Date.now() - new Date(visit.lastVisit).getTime()) / (1000 * 60 * 60 * 24)
  );
  return visit.visits * Math.pow(DECAY_FACTOR, daysSince);
}

// All paths that appear in the MoreSheet navigation
const MORE_SHEET_PATHS = new Set([
  '/breeds', '/flocks', '/share-templates',
  '/housing', '/nesting-boxes', '/stations',
  '/duty-calendar', '/duty-templates',
  '/incubators', '/incubation-batches', '/brooders', '/chick-nursery',
  '/expenses', '/sales', '/presales',
  '/account', '/farm-team', '/farms',
]);

export function useNavigationStats() {
  const { user } = useAuth();

  const trackVisit = useCallback((path: string) => {
    if (!user?.id) return;
    // Normalize: strip trailing slash, ignore query params
    const normalized = path.split('?')[0].replace(/\/$/, '') || '/';
    const stats = loadStats(user.id);
    const existing = stats[normalized];
    stats[normalized] = {
      visits: (existing?.visits || 0) + 1,
      lastVisit: new Date().toISOString(),
    };
    saveStats(user.id, stats);
  }, [user?.id]);

  const getTopPages = useCallback((n: number, filterSet?: Set<string>): string[] => {
    if (!user?.id) return [];
    const stats = loadStats(user.id);
    const entries = Object.entries(stats)
      .filter(([path]) => !filterSet || filterSet.has(path))
      .map(([path, visit]) => ({ path, score: getEffectiveVisits(visit) }))
      .sort((a, b) => b.score - a.score);
    return entries.slice(0, n).map(e => e.path);
  }, [user?.id]);

  const getTopMorePages = useCallback((n: number): string[] => {
    return getTopPages(n, MORE_SHEET_PATHS);
  }, [getTopPages]);

  const getPageScore = useCallback((path: string): number => {
    if (!user?.id) return 0;
    const stats = loadStats(user.id);
    const visit = stats[path];
    if (!visit) return 0;
    return getEffectiveVisits(visit);
  }, [user?.id]);

  return { trackVisit, getTopPages, getTopMorePages, getPageScore };
}
