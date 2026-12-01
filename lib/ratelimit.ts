/** Tiny fixed-window limiter. Per server instance; swap for Upstash/Redis when scaling out. */
const hits = new Map<string, { n: number; reset: number }>();

export function allow(key: string, limit = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  h.n++;
  return h.n <= limit;
}
