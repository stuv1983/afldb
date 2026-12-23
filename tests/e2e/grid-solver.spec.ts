import { test, expect } from './support/test';

/** Bound for a Solve to render the new board (inside the 30 s test timeout). */
const GRID_SOLVE_MS = 15_000;

test('Grid Solver Validation', async ({ page }) => {
  await page.goto('/grid-solver');
  
  // 1. Board loading
  await expect(page.locator('h1')).toHaveText('Grid solver');
  await expect(page.locator('text=9 of 9 squares solved')).toBeVisible();

  // 2. Cell selection
  // Click cell 0-0
  const firstCell = page.locator('tbody tr').nth(0).locator('td').nth(0).locator('a');
  await firstCell.click();
  // Wait for drill down
  await expect(page.locator('h2:has-text("×")')).toBeVisible();

  // 3. Edit Row 2 to Teammates -> Teammate of... -> Archie Roberts
  await page.locator('legend:has-text("Row 2")').locator('..').locator('select').nth(0).selectOption({ label: 'Teammates' });
  await page.locator('legend:has-text("Row 2")').locator('..').locator('select').nth(1).selectOption({ label: 'Teammate of…' });
  
  // Find player input
  const playerInput = page.locator('legend:has-text("Row 2")').locator('..').locator('input[type="search"]').first();
  await playerInput.fill('Archie Roberts');
  
  // Wait for dropdown. Two players share the name: the 1930s Archie Roberts (debut 1932), whose teammates never
  // played in the 2010s, and the Essendon Archie Roberts (debut 2024), whose teammates did. The empty cell below
  // is the 1932 player's, so pick him by his career span rather than by suggestion order, which ranking decides.
  const suggestion = page.locator('li:has-text("Archie Roberts")').filter({ hasText: ' · 1932–' }).first();
  await suggestion.waitFor();
  await suggestion.click();

  // Solve
  await page.locator('button:has-text("Solve")').click();
  await page.waitForURL(/g=/);
  // The URL changes before the solved board arrives: until it does, the page still shows the previous board (whose
  // row 2 x 2010s square is "Reece Conca, 555 eligible"). Wait for the board to carry the new question. The server
  // may spend up to its statement timeout (AFLDB_STATEMENT_TIMEOUT_MS, 5 s) on a square before it renders, so this
  // wait is bounded at 15 s (stream E 23 Dec (b): it outran the 5 s default on a loaded host).
  await expect(page.locator('tbody tr').nth(1).locator('th')).toContainText('Archie Roberts', { timeout: GRID_SOLVE_MS });

  // Check Archie Roberts cell (Row 2, Column 3 - which is 2010s)
  const archieCell = page.locator('tbody tr').nth(1).locator('td').nth(2);
  await expect(archieCell).toContainText('No answer');
  await expect(archieCell).toContainText('0 eligible');

  // Cell selection on the No Answer cell
  await archieCell.locator('a').click();
  await expect(page.locator('.empty h2:has-text("No answer")')).toBeVisible();
});
