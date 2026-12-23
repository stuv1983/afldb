import { test as base, type APIRequestContext, type TestInfo } from '@playwright/test';

import { laneIsReadOnly, parseLane, readOnlyVerdict } from './lane';

export { expect } from '@playwright/test';
export type { Locator, Page } from '@playwright/test';

/**
 * The E2E `test`: every spec imports `test` and `expect` from here, never from '@playwright/test' directly.
 *
 * In the read-only lanes (DEV smoke, production parity) it ENFORCES what the tags only route: an auto fixture
 * routes every browser request through `readOnlyVerdict` (lane.ts) and aborts the client health beacon, any
 * non-GET/HEAD request (form posts, server actions, beacons) and any `/search?q=` answer (logged to nl_search_log);
 * the `request` fixture refuses the same. A blocked attempt fails the test, naming it, so an untagged writing test
 * cannot pass quietly against DEV or production. A Next router prefetch of a search link is aborted without failing:
 * the page issues it by itself. The seeded lane is not restricted: it writes only to its own disposable copy.
 */
export const test = base.extend<{ readOnlyGuard: void }>({
  readOnlyGuard: [async ({ context }, provide, testInfo) => {
    if (!laneIsReadOnly(laneOf(testInfo))) {
      await provide();
      return;
    }
    const violations: string[] = [];
    await context.route('**/*', async (route) => {
      const request = route.request();
      const verdict = readOnlyVerdict(request.method(), request.url(), request.headers());
      if (!verdict) {
        await route.fallback();
        return;
      }
      if (verdict.violation) violations.push(verdict.reason);
      await route.abort('blockedbyclient');
    });
    await provide();
    if (violations.length > 0) {
      testInfo.annotations.push({ type: 'read-only-violation', description: violations.join('; ') });
      throw new Error(`The ${laneOf(testInfo)} lane is read-only; blocked: ${violations.join('; ')}.`);
    }
  }, { auto: true }],

  request: async ({ request }, provide, testInfo) => {
    await provide(laneIsReadOnly(laneOf(testInfo)) ? readOnlyRequest(request, testInfo) : request);
  },
});

function laneOf(testInfo: TestInfo) {
  return parseLane(String(testInfo.config.metadata?.lane ?? ''));
}

/** The API request context, refusing (before anything is sent) what the browser guard would abort. */
function readOnlyRequest(request: APIRequestContext, testInfo: TestInfo): APIRequestContext {
  const baseURL = String(testInfo.project.use.baseURL ?? '');
  const refuse = (method: string, target: string) => {
    const verdict = readOnlyVerdict(method, new URL(target, baseURL).toString());
    if (verdict) throw new Error(`The ${laneOf(testInfo)} lane is read-only; refused: ${verdict.reason}.`);
  };
  return new Proxy(request, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;
      if (prop === 'post' || prop === 'put' || prop === 'patch' || prop === 'delete') {
        return (url: string) => refuse(String(prop), url);
      }
      if (prop === 'get' || prop === 'head' || prop === 'fetch') {
        return (url: string | { url(): string; method(): string }, options?: { method?: string }) => {
          const href = typeof url === 'string' ? url : url.url();
          const method = prop === 'fetch' ? (options?.method ?? (typeof url === 'string' ? 'GET' : url.method())) : String(prop);
          refuse(method, href);
          return (value as (...args: unknown[]) => unknown).call(target, url, options);
        };
      }
      return value.bind(target);
    },
  });
}
