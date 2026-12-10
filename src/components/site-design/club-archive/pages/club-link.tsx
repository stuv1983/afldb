// components | Club Archive club link wrapping ClubIdentity for page tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import { clubPath } from '@/lib/format';

/**
 * A club link: the name as the ROW names it (fallback), resolved by slug through the one cached identity map.
 * Kept apart from `p3-parts` so a page that links no club (the coaches index) never loads the clubs queries.
 */
export function ClubLink({ slug, name }: { slug: string; name: string | null }) {
  return (
    <Link href={clubPath(slug)}>
      <ClubIdentity clubSlug={slug} fallback={name} />
    </Link>
  );
}
