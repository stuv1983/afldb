/**
 * Theme selection. Two stored states, plus an implicit third: with nothing
 * stored the palette follows `prefers-color-scheme`.
 */

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'afldb-theme';

/**
 * Applies the stored choice to `<html>` before the first paint.
 *
 * Runs as a blocking inline script ahead of any styled markup, so a reader who
 * chose dark never sees a frame of cream paper — hence tiny and
 * dependency-free. Swallows its own errors: a browser refusing localStorage
 * must still render the page.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t}}catch(e){}})();`;

/**
 * The stored choice, or null when nothing valid is stored or storage is not
 * readable. Never throws: a SecurityError (storage blocked) must not take a
 * page down, least of all from a component that sits above the error boundary.
 */
export function readStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
}

/**
 * Re-applies the stored choice to `<html data-theme>` when it differs.
 *
 * The inline {@link THEME_INIT_SCRIPT} only runs on a server-rendered document.
 * When React client-renders the root (the error and not-found paths, and the
 * `__next_error__` document) it removes every attribute of the `<html>` element,
 * and that script never runs again. Nothing stored leaves the attribute alone,
 * so the palette keeps following `prefers-color-scheme`.
 */
export function applyStoredTheme(): void {
  const stored = readStoredTheme();
  if (stored === null) return;
  const root = document.documentElement;
  if (root.dataset.theme !== stored) root.dataset.theme = stored;
}
