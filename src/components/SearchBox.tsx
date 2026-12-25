'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import type { SearchAnimationType } from '@/lib/site-settings';
import {
  MIN_QUERY_LENGTH,
  SEARCH_TYPE_LABELS,
  searchResultHref,
  type SearchResultType,
} from '@/search/constants';

type Suggestion = {
  type: SearchResultType;
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
};

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Whether the reader asks for reduced motion. Always false off the browser (server render, first hydration pass). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** Subscribes to the preference changing while the page is open (the reader flips the OS setting). */
export function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => undefined;
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export type PlaceholderMotion = 'static-first' | 'static-current' | 'typewriter' | 'swap';

/**
 * How the placeholder behaves (ISSUE-403, WCAG 2.2.2 / 2.3.3). Under reduced motion the FIRST placeholder is shown still:
 * no typewriter and no timed swap of one string for the next. Otherwise a focused or filled field holds the string it
 * is on, and the configured animation runs.
 */
export function placeholderMotion(input: {
  reducedMotion: boolean;
  count: number;
  animation: SearchAnimationType;
  paused: boolean;
}): PlaceholderMotion {
  if (input.reducedMotion || input.count <= 1) return 'static-first';
  if (input.paused) return 'static-current';
  return input.animation === 'typewriter' ? 'typewriter' : 'swap';
}

/**
 * The placeholders worth cycling through for a field `contentWidth` px wide (ISSUE-396). `widths[i]` is the measured width of
 * `candidates[i]`. The first candidate is always kept (it is the server-rendered string, and the one the reader sees under
 * reduced motion); a later one is kept only if it fits. Order is preserved. Pure, so it is unit-testable without a browser.
 */
export function fittingPlaceholders(candidates: string[], widths: number[], contentWidth: number): string[] {
  return candidates.filter((_, index) => index === 0 || widths[index] <= contentWidth);
}

/**
 * A canvas font string from a computed style: the `font` shorthand where the browser resolves it, else its longhands, else
 * '' (an engine that resolves nothing for `::placeholder` must fall back to the field's own font, never to the canvas default).
 */
function canvasFont(style: CSSStyleDeclaration): string {
  if (style.font) return style.font;
  if (!style.fontSize || !style.fontFamily) return '';
  return [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].filter(Boolean).join(' ');
}

function sameStrings(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * AFLDB-ISSUE-407: whether a focus move to `next` (a `focusout`/`blur` event's `relatedTarget`) leaves `container`.
 * `null` (focus went to the page body, another window, or nowhere) counts as leaving. The suggestions are options, not
 * focus targets (an option's `mousedown` is prevented, so a click keeps focus in the field), so focus inside the box is
 * only ever the field or its submit button.
 */
export function focusLeaves(container: { contains(node: Node | null): boolean } | null, next: EventTarget | null): boolean {
  return !(container && next && container.contains(next as Node));
}

/**
 * AFLDB-ISSUE-407: whether fetched suggestions are shown. Only while focus is in the search box: a field pre-filled from
 * the URL (`/search?q=`) fetched and opened its list on load before, unasked, and the open list then covered the
 * controls the reader tabbed to next. A fetch that lands after focus has left shows nothing either.
 */
export function suggestionsOpenAfterFetch(resultCount: number, focusWithin: boolean): boolean {
  return resultCount > 0 && focusWithin;
}

export type ComboboxState = { open: boolean; active: number };

/**
 * AFLDB-ISSUE-407: the combobox's keyboard behaviour (WAI-ARIA APG combobox, list autocomplete), pure. `count` is the
 * number of suggestions held. Returns the next state, whether the key was handled (the caller prevents the default), and
 * the option to choose, if any. Down/Up move through the options, wrapping, and open a closed list that has options;
 * Enter chooses the highlighted option (with none highlighted it is not handled, so the form submits); Escape closes an
 * open list and is handled, so a `type=search` field does not also clear itself. Tab is never handled: focus moves on
 * and the focus-out rule closes the list.
 */
export function comboboxKey(
  state: ComboboxState,
  key: string,
  count: number,
): { state: ComboboxState; handled: boolean; choose: number | null } {
  const unhandled = { state, handled: false, choose: null };
  if (count <= 0) return unhandled;
  if (!state.open) {
    if (key === 'ArrowDown') return { state: { open: true, active: 0 }, handled: true, choose: null };
    if (key === 'ArrowUp') return { state: { open: true, active: count - 1 }, handled: true, choose: null };
    return unhandled;
  }
  if (key === 'ArrowDown') return { state: { open: true, active: (state.active + 1) % count }, handled: true, choose: null };
  if (key === 'ArrowUp') {
    return { state: { open: true, active: state.active <= 0 ? count - 1 : state.active - 1 }, handled: true, choose: null };
  }
  if (key === 'Enter' && state.active >= 0 && state.active < count) return { state, handled: true, choose: state.active };
  if (key === 'Escape') return { state: { open: false, active: -1 }, handled: true, choose: null };
  return unhandled;
}

/**
 * Global search with keyboard-accessible autocomplete and dynamic animated placeholders (see changeLog.md).
 *
 * Requests are debounced and require a minimum query length, so typing
 * does not issue a query per keystroke. In-flight requests are aborted
 * when superseded.
 */
export function SearchBox({
  autoFocus = false,
  placeholder,
  placeholders,
  intervalSeconds = 5,
  animation = 'typewriter',
  initialQuery = '',
  scope,
}: {
  autoFocus?: boolean;
  placeholder?: string;
  placeholders?: string[];
  intervalSeconds?: number;
  animation?: SearchAnimationType;
  initialQuery?: string;
  /** Restrict search to AFLW players and clubs, on `/aflw` and `/search?scope=aflw`. */
  scope?: 'aflw';
}) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [isFocused, setIsFocused] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Dynamic placeholder animation
  const candidateList = useMemo(
    () => (placeholders && placeholders.length > 0)
      ? placeholders
      : [placeholder || (scope === 'aflw' ? 'Search AFLW players and clubs…' : 'Search players, clubs, venues, seasons…')],
    [placeholders, placeholder, scope],
  );

  // The candidates that fit the field, once measured in the browser (ISSUE-396). Until then (the server render and the
  // first client render) the cycle is the whole candidate list and the first string is shown, exactly as before.
  const [fit, setFit] = useState<{ source: string[]; list: string[] } | null>(null);
  const cycleList = fit && fit.source === candidateList ? fit.list : candidateList;

  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [displayedPlaceholder, setDisplayedPlaceholder] = useState(candidateList[0] || '');
  // The server snapshot is false, so the server HTML and the first client render are the same (the full first string);
  // the real preference is read once hydration is done and followed if it changes.
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);

  // Drop the placeholders that do not fit the field, measured with the placeholder's own computed font (a design may size
  // its `::placeholder` below the field's font-size) against the input's content width, after web fonts load and again
  // whenever the field is resized. The first string always stays. Generic by design: where every string already fits (the
  // common case in the three site designs, which size their placeholders to fit) the list is unchanged.
  useEffect(() => {
    const input = inputRef.current;
    if (!input || candidateList.length <= 1 || typeof document === 'undefined') return;
    let cancelled = false;

    function measure() {
      if (cancelled || !input) return;
      const field = getComputedStyle(input);
      const context = document.createElement('canvas').getContext('2d');
      const contentWidth = input.clientWidth - parseFloat(field.paddingLeft) - parseFloat(field.paddingRight);
      if (!context || !(contentWidth > 0)) return; // no canvas, or the field is not laid out (hidden): keep the current list
      const placeholderStyle = getComputedStyle(input, '::placeholder');
      context.font = canvasFont(placeholderStyle) || canvasFont(field);
      const spacing = parseFloat(placeholderStyle.letterSpacing) || 0; // 'normal' parses to NaN
      const widths = candidateList.map((text) => context.measureText(text).width + spacing * Array.from(text).length);
      const list = fittingPlaceholders(candidateList, widths, contentWidth);
      setFit((previous) => (
        previous && previous.source === candidateList && sameStrings(previous.list, list)
          ? previous
          : { source: candidateList, list }
      ));
    }

    let observer: ResizeObserver | null = null;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (cancelled) return;
      measure();
      if (typeof ResizeObserver === 'function') {
        observer = new ResizeObserver(measure);
        observer.observe(input);
      }
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [candidateList]);

  useEffect(() => {
    const motion = placeholderMotion({
      reducedMotion,
      count: cycleList.length,
      animation,
      paused: isFocused || query.length > 0,
    });

    if (motion === 'static-first') {
      setDisplayedPlaceholder(cycleList[0] || '');
      return;
    }

    if (motion === 'static-current') {
      setDisplayedPlaceholder(cycleList[placeholderIndex % cycleList.length] || '');
      return;
    }

    const currentTarget = cycleList[placeholderIndex % cycleList.length] || '';

    if (motion === 'typewriter') {
      let charIdx = 0;
      let isDeleting = false;
      let timeoutId: NodeJS.Timeout;

      function step() {
        if (!isDeleting) {
          charIdx++;
          setDisplayedPlaceholder(currentTarget.slice(0, charIdx));
          if (charIdx >= currentTarget.length) {
            isDeleting = true;
            timeoutId = setTimeout(step, Math.max(1200, intervalSeconds * 1000));
          } else {
            timeoutId = setTimeout(step, 40);
          }
        } else {
          charIdx--;
          setDisplayedPlaceholder(currentTarget.slice(0, charIdx));
          if (charIdx <= 0) {
            isDeleting = false;
            setPlaceholderIndex((prev) => (prev + 1) % cycleList.length);
          } else {
            timeoutId = setTimeout(step, 25);
          }
        }
      }

      timeoutId = setTimeout(step, 100);
      return () => clearTimeout(timeoutId);
    } else {
      setDisplayedPlaceholder(currentTarget);
      const timer = setTimeout(() => {
        setPlaceholderIndex((prev) => (prev + 1) % cycleList.length);
      }, Math.max(1200, intervalSeconds * 1000));
      return () => clearTimeout(timer);
    }
  }, [cycleList, placeholderIndex, intervalSeconds, animation, isFocused, query, reducedMotion]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const scopeParam = scope ? `&scope=${scope}` : '';
        const res = await fetch(`/api/search/autocomplete?q=${encodeURIComponent(term)}${scopeParam}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { results: Suggestion[] };
        setSuggestions(data.results);
        // ISSUE-407: open only while the reader is in the box (never on load from a `?q=` value).
        setOpen(suggestionsOpenAfterFetch(
          data.results.length,
          typeof document !== 'undefined' && Boolean(boxRef.current?.contains(document.activeElement)),
        ));
        setActive(-1);
      } catch {
        // Aborted or offline: leave the previous suggestions in place.
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, scope]);

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  function go(suggestion: Suggestion) {
    setOpen(false);
    setActive(-1);
    router.push(searchResultHref(suggestion));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const result = comboboxKey({ open, active }, event.key, suggestions.length);
    if (!result.handled) return;
    event.preventDefault();
    if (result.choose !== null) {
      go(suggestions[result.choose]);
      return;
    }
    setOpen(result.state.open);
    setActive(result.state.active);
  }

  return (
    <div
      ref={boxRef}
      style={{ position: 'relative' }}
      // ISSUE-407: close the list when keyboard (or any) focus leaves the box, so it never covers the next control.
      onBlur={(event) => {
        if (focusLeaves(event.currentTarget, event.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
      <form className="search-form search-box-form" action="/search" role="search">
        <label htmlFor={`${listId}-input`} className="visually-hidden">
          {scope === 'aflw' ? 'Search AFLW' : 'Search AFL history'}
        </label>
        {scope && <input type="hidden" name="scope" value={scope} />}
        <input
          ref={inputRef}
          id={`${listId}-input`}
          name="q"
          type="search"
          value={query}
          placeholder={displayedPlaceholder || placeholder || 'Search…'}
          autoComplete="off"
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-opt-${active}` : undefined}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button className="btn" type="submit">Search</button>
      </form>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Search suggestions"
          style={{
            position: 'absolute',
            zIndex: 30,
            left: 0,
            right: 0,
            margin: '4px 0 0',
            padding: 0,
            listStyle: 'none',
            background: 'var(--bg-raised)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius)',
            boxShadow: '0 6px 20px rgba(0,0,0,0.12)',
            textAlign: 'left',
            maxHeight: '20rem',
            overflowY: 'auto',
          }}
          // A press anywhere in the list keeps focus in the field (CAND-M review RF A-1): the list scrolls past 20rem, and
          // a press on its own scrollbar targets this element, not an option, so without this it blurred the field and
          // the focus-out close shut the list mid-drag. An option's own handler still runs first and navigates.
          onMouseDown={(event) => event.preventDefault()}
        >
          {suggestions.map((s, i) => (
            <li
              key={`${s.type}-${s.id}`}
              id={`${listId}-opt-${i}`}
              role="option"
              aria-selected={active === i}
              style={{
                padding: '0.6rem 0.9rem',
                cursor: 'pointer',
                background: active === i ? 'var(--bg-hover)' : 'transparent',
                // The fill alone is about 1.3:1; this is the only mark of the option the arrow keys chose (ISSUE-406 G2)
                outline: active === i ? '2px solid var(--focus)' : undefined,
                outlineOffset: '-2px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                borderBottom: '1px solid var(--border-subtle)',
              }}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                go(s);
              }}
            >
              <span>
                <strong>{s.title}</strong>
                {s.subtitle && <span className="muted" style={{ marginLeft: '0.5rem', fontSize: '0.85rem' }}>{s.subtitle}</span>}
              </span>
              <span className="badge" style={{ fontSize: '0.75rem' }}>{SEARCH_TYPE_LABELS[s.type]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
