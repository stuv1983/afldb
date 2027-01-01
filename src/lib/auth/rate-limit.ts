import 'server-only';

/**
 * A small, bounded, per-worker rate limiter.
 *
 * Two properties the old inline Maps lacked:
 *
 *   Bounded   Expired entries are swept and the key count is capped, so a
 *             flood of distinct keys (unique emails, rotated code prefixes)
 *             cannot grow a worker's heap without limit.
 *   Shared    One implementation, so the login, beta-redeem, magic-link,
 *             verify and autocomplete paths cannot drift apart.
 *
 * It is best-effort throttling INSIDE one process, not a cluster-wide
 * guarantee: with AFLDB_WORKERS processes the effective cap is multiplied and
 * a restart resets it. It exists to blunt single-source bursts and keep the
 * audit log readable. That is why callers key it on the real client IP
 * (see requestIp): work that is genuinely expensive per request (scrypt) must
 * be bounded by the caller's identity BEFORE it runs, never by
 * attacker-chosen content such as an email or a code prefix. A shared store
 * (e.g. Redis) is the next step if the beta ever outgrows a few workers.
 */
export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = 0;

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {}

  /** Records a hit for `key`; returns true once it is over the limit. */
  check(key: string): boolean {
    const now = Date.now();
    this.sweep(now);

    const hit = this.hits.get(key);
    if (!hit || hit.resetAt <= now) {
      if (this.hits.size >= this.maxKeys) {
        // Insertion-ordered Map: drop the oldest key so the map stays bounded
        // even under a flood of distinct keys.
        const oldest = this.hits.keys().next().value;
        if (oldest !== undefined) this.hits.delete(oldest);
      }
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return false;
    }

    hit.count += 1;
    return hit.count > this.max;
  }

  /**
   * True if `key` is already over the limit, WITHOUT recording a hit.
   *
   * For limiters that should count only failures. `check` conflates
   * "ask" with "record", so a caller using it as the gate charges
   * successful requests against the same budget as the attack it is
   * trying to bound -- fine when every request is equally suspect
   * (login, redeem), wrong when a legitimate authenticated caller can
   * arrive in a burst. Those callers `peek` first and `check` only on
   * the failure path.
   */
  peek(key: string): boolean {
    const hit = this.hits.get(key);
    if (!hit || hit.resetAt <= Date.now()) return false;
    return hit.count > this.max;
  }

  /**
   * Gives back one hit recorded by `check`. For a caller that must count
   * only failures AND cannot be overrun by parallel requests: it charges
   * before the slow verification and refunds after a success (`peek` first,
   * `check` on failure lets a burst through while none has failed yet).
   */
  refund(key: string): void {
    const hit = this.hits.get(key);
    if (hit && hit.count > 0) hit.count -= 1;
  }

  /**
   * Drop expired entries at most once per window, so sweeping is O(1)
   * amortised rather than O(n) on every request.
   */
  private sweep(now: number): void {
    if (now - this.lastSweep < this.windowMs) return;
    this.lastSweep = now;
    for (const [key, hit] of this.hits) {
      if (hit.resetAt <= now) this.hits.delete(key);
    }
  }
}
