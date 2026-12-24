import Link from 'next/link';

import { SortDirection } from '@/lib/sorting';

export interface SortableHeaderProps {
  label: React.ReactNode;
  active: boolean;
  direction: SortDirection;
  href?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * The up-down arrow is the only resting sign that a heading sorts, so it needs 3:1 (SC 1.4.11, ISSUE-406 J1): at 0.8 of the
 * heading's colour it is 3.17:1 or more on every surface of the four designs, light and dark. The states differ by glyph
 * (up-down, up, down, or no arrow and no control when a column does not sort), not by this fade.
 */
const RESTING_ARROW_OPACITY = 0.8;

export function SortableHeader({
  label,
  active,
  direction,
  href,
  onClick,
  className,
}: SortableHeaderProps) {
  const content = (
    <span className="sort-content" style={{ display: 'flex', alignItems: 'center', gap: '0.25em' }}>
      {label}
      <span className="sort-indicator" aria-hidden="true" style={{ opacity: active ? 1 : RESTING_ARROW_OPACITY }}>
        {active ? (direction === 'asc' ? '↑' : '↓') : '↕'}
      </span>
    </span>
  );

  const ariaSort = active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none';

  if (href) {
    return (
      <th scope="col" className={className} aria-sort={ariaSort}>
        <Link
          href={href}
          className="sort-control"
          style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex' }}
        >
          {content}
        </Link>
      </th>
    );
  }

  return (
    <th scope="col" className={className} aria-sort={ariaSort}>
      <button
        type="button"
        onClick={onClick}
        className="sort-control"
        style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex' }}
      >
        {content}
      </button>
    </th>
  );
}
