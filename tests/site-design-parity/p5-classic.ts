// tests | P5 readers for the NL answer subtree form controls and header links
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { findAll, type HNode } from './html';

/** The token both sides carry in place of the per-render `clientRef` UUID (plan 15.8). */
export const CLIENT_REF_TOKEN = 'CLIENT-REF';

/**
 * The raw markup of the NL answer section: the `<section class="section">` that opens last before the one
 * `name="clientRef"` input. `NlAnswerSection` is reused unchanged, so a design must reproduce this string; a design may
 * wrap it in its own element, which is why the START is the last section opener before the input and the END the first
 * closer after it (the subtree holds no nested section).
 */
export function nlSection(html: string): string | null {
  const input = clientRefInputs(html)[0] ?? -1;
  if (input < 0) return null;
  const start = html.lastIndexOf('<section class="section">', input);
  const end = html.indexOf('</section>', input);
  return start < 0 || end < 0 ? null : html.slice(start, end + '</section>'.length);
}

/**
 * The harness rule of plan 15.8: every occurrence of the `clientRef` UUID (attribute and any inlined copy) becomes one
 * fixed token on both sides, the per-build server-action id is masked, and React's tree-position ids (`_R_..._`) are renumbered by first appearance inside the
 * subtree, because they depend on how deep a design wraps the section, not on what the section prints. A second
 * difference left after these two rules is a real difference.
 */
export function normaliseNl(section: string): string {
  const ref = /name="clientRef" value="([^"]*)"/.exec(section)?.[1];
  let out = ref ? section.split(ref).join(CLIENT_REF_TOKEN) : section;
  const ids = new Map<string, string>();
  out = out.replace(/_R_[0-9a-z]+_/g, (id) => {
    if (!ids.has(id)) ids.set(id, `_R_${ids.size}_`);
    return ids.get(id)!;
  });
  // F-S4a2-02: the server-action id of the feedback form is per build (all 138 differ between any two builds), so a live
  // comparison across builds masks it; the fixture comparison has one build and is unaffected.
  out = out.replace(/\$ACTION_ID_[0-9a-f]+/g, '$ACTION_ID_MASKED');
  return out;
}

/**
 * Offsets of the real `<input ... name="clientRef" ...>` elements of a page (F-S4a-06). Every `/search` page also carries an
 * inline script holding the text `document.querySelector('input[name="clientRef"]')`, which is not an input and must never be
 * counted or used to locate the NL section, so `<script>` bodies are blanked (same length, offsets preserved) before the
 * tag-anchored match.
 */
function clientRefInputs(html: string): number[] {
  const live = html.replace(/<script\b[\s\S]*?<\/script\s*>/gi, (m) => ' '.repeat(m.length));
  return [...live.matchAll(/<input\b[^>]*\bname="clientRef"[^>]*>/g)].map((m) => m.index ?? 0);
}

/** How many `clientRef` inputs a page prints (exactly one in an NL answer, none otherwise). Only real input elements count. */
export const clientRefCount = (html: string): number => clientRefInputs(html).length;

/**
 * The form controls of a page, one string per control: `tag|name|type|hidden value or text default|selected options`.
 * `$ACTION` fields (Server Action plumbing) and the NL feedback `clientRef` are not page controls.
 */
export function formControls(root: HNode): string[] {
  const out = new Set<string>();
  for (const node of findAll(root, (n) => ['input', 'select', 'textarea'].includes(n.tag) && typeof n.attrs.name === 'string')) {
    const name = node.attrs.name;
    if (name.startsWith('$') || name === 'clientRef') continue;
    const selected = node.tag === 'select'
      ? findAll(node, (n) => n.tag === 'option' && 'selected' in n.attrs).map((n) => n.attrs.value ?? '').sort().join(',')
      : '';
    const type = node.attrs.type ?? '';
    const value = node.tag === 'input' && type !== 'checkbox' && type !== 'radio' ? (node.attrs.value ?? '') : '';
    out.add([node.tag, name, type, value, selected].join('|'));
  }
  return [...out].sort();
}

/** Every `a[aria-current]` href, in order (the basis and relationship strips of the compare page). */
export const currentHrefs = (root: HNode): string[] => findAll(root, (n) => n.tag === 'a' && 'aria-current' in n.attrs)
  .map((n) => n.attrs.href ?? '');

/** The sort header links of the `/players` table, in column order (the seven sort keys). */
export const sortHeaderHrefs = (root: HNode): string[] => findAll(root, (n) => n.tag === 'thead')
  .flatMap((head) => findAll(head, (n) => n.tag === 'th'))
  .map((th) => findAll(th, (n) => n.tag === 'a')[0]?.attrs.href)
  .filter((href): href is string => href !== undefined);
