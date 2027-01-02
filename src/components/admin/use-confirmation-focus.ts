import { useEffect, useRef } from 'react';

/**
 * Keyboard focus for a button that is replaced by its confirmation panel (AFLDB-ISSUE-406, SC 2.4.3). The button is gone
 * once the panel shows and the panel is gone once it closes, so the browser would drop focus to the page each time.
 * Opening moves focus to the panel's first text field, never to the destructive button. Closing gives it back to the
 * button, unless the administrator has already moved focus elsewhere.
 */
export function useConfirmationFocus<Panel extends HTMLElement = HTMLDivElement>(open: boolean) {
  const openerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<Panel>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      panelRef.current?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea')?.focus();
    } else if (wasOpen.current && (document.activeElement === null || document.activeElement === document.body)) {
      openerRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);
  return { openerRef, panelRef };
}
