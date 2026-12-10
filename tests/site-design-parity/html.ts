// tests | Minimal HTML tree parser for the site design parity suite
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * A deliberately small parser for React's own server output (well-formed, lower-case tags, quoted attributes).
 * No HTML parser is a dependency of this repository and none may be installed, so the parity suite reads the markup
 * through this tree instead of regular expressions over the whole document. It is not a general HTML parser.
 */
export type HNode = {
  tag: string;
  attrs: Record<string, string>;
  children: (HNode | string)[];
  parent: HNode | null;
};

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x')) return String.fromCodePoint(parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of raw.matchAll(/([^\s=/]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    attrs[m[1]] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

export function parseHtml(html: string): HNode {
  const root: HNode = { tag: '#root', attrs: {}, children: [], parent: null };
  let cur = root;
  const token = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+|<)/gi;
  let m: RegExpExecArray | null;
  while ((m = token.exec(html)) !== null) {
    if (m[4] !== undefined) {
      cur.children.push(decodeEntities(m[4]));
      continue;
    }
    if (m[2] === undefined) continue; // comment or doctype
    const tag = m[2].toLowerCase();
    if (m[1] === '/') {
      let up: HNode | null = cur;
      while (up && up.tag !== tag) up = up.parent;
      if (up && up.parent) cur = up.parent;
      continue;
    }
    const node: HNode = { tag, attrs: parseAttrs(m[3].replace(/\/$/, '')), children: [], parent: cur };
    cur.children.push(node);
    if (RAW.has(tag)) {
      const end = html.toLowerCase().indexOf(`</${tag}`, token.lastIndex);
      const stop = end < 0 ? html.length : end;
      node.children.push(html.slice(token.lastIndex, stop));
      token.lastIndex = end < 0 ? html.length : html.indexOf('>', end) + 1;
      continue;
    }
    if (!VOID.has(tag) && !m[3].endsWith('/')) cur = node;
  }
  return root;
}

export function* walk(node: HNode): Generator<HNode> {
  for (const child of node.children) {
    if (typeof child === 'string') continue;
    yield child;
    yield* walk(child);
  }
}

export const findAll = (node: HNode, pred: (n: HNode) => boolean): HNode[] => [...walk(node)].filter(pred);
export const findFirst = (node: HNode, pred: (n: HNode) => boolean): HNode | undefined => {
  for (const n of walk(node)) if (pred(n)) return n;
  return undefined;
};

export const hasClass = (node: HNode, name: string): boolean => (node.attrs.class ?? '').split(/\s+/).includes(name);

export function closest(node: HNode, pred: (n: HNode) => boolean): HNode | null {
  for (let up: HNode | null = node.parent; up; up = up.parent) if (pred(up)) return up;
  return null;
}

/** The text a reader sees: text nodes in order, scripts excluded, visually hidden elements excluded on request. */
export function textOf(node: HNode, options: { skipHidden?: boolean } = {}): string {
  let out = '';
  for (const child of node.children) {
    if (typeof child === 'string') out += child;
    else if (child.tag === 'script' || child.tag === 'style') continue;
    else if (options.skipHidden && hasClass(child, 'visually-hidden')) continue;
    else out += textOf(child, options);
  }
  return out;
}

export const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();
