// NEGATIVE CONTROL for the read-only guard (tests/e2e/support/test.ts). Never committed to tests/e2e: copied into the
// app2 clone, run ONLY with the DEV smoke config against stream E's OWN isolated server (127.0.0.1:3731), then
// deleted. Each "attempt" test must FAIL with a read-only violation; the "prefetch" test must PASS.
import { expect, test } from './support/test';

test('control: a client health beacon is blocked and fails the test', async ({ page }) => {
  await page.goto('/about');
  await page.evaluate(() => navigator.sendBeacon('/api/health-event', new Blob([JSON.stringify({ kind: 'client_error', message: 'e2e guard control' })], { type: 'application/json' })));
  await page.waitForTimeout(1500);
});

test('control: a search answer navigation is blocked and fails the test', async ({ page }) => {
  await page.goto('/search?q=ablett').catch(() => {});
});

test('control: a POST through the request fixture is refused', async ({ request }) => {
  await request.post('/api/health-event', { data: { kind: 'client_error', message: 'e2e guard control' } });
});

test('control: the home page (with a prefetched search link) passes', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Michael Tuck' }).first().hover().catch(() => {});
  await page.waitForTimeout(1500);
  await expect(page.locator('h1').first()).toBeVisible();
});
