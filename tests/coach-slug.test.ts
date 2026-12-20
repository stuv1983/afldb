import { describe, expect, it } from 'vitest';

import { coachPath, parseEntitySlug } from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

describe('coachSlug', () => {
  it('lowercases and hyphenates a plain name', () => {
    expect(coachSlug('Chris Fagan')).toBe('chris-fagan');
  });

  it('strips punctuation rather than encoding it', () => {
    expect(coachSlug("Ron Barassi, Jr.")).toBe('ron-barassi-jr');
  });

  it('collapses a slash to a space before hyphenating, like honourTeamSlug', () => {
    expect(coachSlug('A/B Coach')).toBe('a-b-coach');
  });

  it('has no leading or trailing hyphen', () => {
    expect(coachSlug('  Neil Craig  ')).toBe('neil-craig');
  });

  // AFLDB-ISSUE-159 Stage 2: coachSlug is purely a function of display_name
  // and knows nothing of manual vs. AFL Tables identity (§1.1) -- an
  // admin-typed manual coach's display name slugs exactly as a sourced
  // one's does, and a display_name correction slugs to a new value, which
  // is what makes the [slug]-<id> canonical-redirect in
  // src/app/coaches/[slug]/page.tsx fire for a renamed coach.
  it('slugs an admin-typed manual coach display name the same way', () => {
    expect(coachSlug('Pat O\'Brien-Smith')).toBe('pat-o-brien-smith');
  });

  it('produces a new slug after a display_name correction, so the old one 404s and the id-authoritative URL redirects', () => {
    expect(coachSlug('Chris Fagan')).not.toBe(coachSlug('Christopher Fagan'));
  });
  // AFLDB-ISSUE-404 (G): the display names of four coaches gain an apostrophe ("Paddy OBrien" -> "Paddy O'Brien"). Their
  // slug therefore changes ("paddy-obrien" -> "paddy-o-brien"), and the id-authoritative coach page must send an old
  // bookmarked URL to the new one. That page does exactly: parseEntitySlug(slug) -> getCoach(id) -> compare to
  // coachSlug(displayName) -> permanentRedirect(coachPath(...)). This pins every pure step of it.
  it.each([
    ['paddy-obrien-350', 350, "Paddy O'Brien", 'paddy-o-brien'],
    ['peter-odonohue-270', 270, "Peter O'Donohue", 'peter-o-donohue'],
    ['john-oneil-363', 363, "John O'Neill", 'john-o-neill'],
    ['gary-odonnell-368', 368, "Gary O'Donnell", 'gary-o-donnell'],
  ])('an old coach URL %s still resolves by id and redirects to the corrected slug', (oldParam, id, corrected, newSlug) => {
    const parsed = parseEntitySlug(oldParam);
    expect(parsed).not.toBeNull();
    expect(parsed!.id).toBe(id);
    expect(coachSlug(corrected)).toBe(newSlug);
    expect(parsed!.slug).not.toBe(coachSlug(corrected)); // the page's redirect branch
    expect(coachPath(coachSlug(corrected), id)).toBe(`/coaches/${newSlug}-${id}`);
  });
});
