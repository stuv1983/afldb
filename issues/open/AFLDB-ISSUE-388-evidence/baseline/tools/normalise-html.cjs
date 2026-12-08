#!/usr/bin/env node
'use strict';
/**
 * AFLDB-ISSUE-388 P1.0 HTML normaliser (evidence tooling, not application code).
 *
 * Frozen at P1.0 (plan section 5.1). It removes exactly what differs between two production
 * builds of the same commit and nothing else:
 *   R1  Next's flight-data scripts: every inline <script> whose body starts with
 *       `self.__next_f` or `(self.__next_f=self.__next_f||[])` is removed whole.
 *   R2  Hashed /_next/static URLs: the path after `/_next/static/` is replaced by `[hashed]`
 *       (the element stays, so an added stylesheet or font link remains visible).
 *   R3  Build ids: every occurrence of the build's BUILD_ID (passed with --build-id) becomes
 *       `[build-id]`.
 *   R4  Server Action ids (salted per build): `$ACTION_ID_<hex>` and the `"id":"<hex>"` member of
 *       a `$ACTION_<n>:<m>` hidden input value (raw or HTML-entity encoded) become `[action-id]`.
 *   R5  Render-time random content (added at P1.0 after the first control run): the "From the
 *       vault" section of `/` and `/aflw` shows, per recent pairing, one earlier meeting drawn with
 *       `ORDER BY random()` on every render (src/db/queries/matches.ts getVaultMeetings,
 *       src/db/queries/aflw.ts, the `CROSS JOIN LATERAL ... ORDER BY random()`), so two renders of
 *       the same data differ. Inside that section only (from `<h2>From the vault</h2>` to the next
 *       `</section>`), the drawn meeting's values become `[random-meeting]`: the `a.fixture` href
 *       and text, `.score` text, `.when` text, and the season label after `meetings · ` in an AFLW
 *       `.ledger-note`. Every element, class, the row count and the deterministic meetings count and
 *       "last met" season stay, so a structural or styling change is still visible.
 *   R6  Render-order action reference numbers (added at P1.0 after the second control run): a form
 *       whose Server Action has bound arguments renders `$ACTION_REF_<n>` and `$ACTION_<n>:<m>`
 *       hidden inputs, where <n> is a per-render counter that depends on the order async server
 *       components resolve. Two renders of `/admin/settings` from one build differed only by 2
 *       versus 3. The number becomes `[n]` (the `:<m>` argument index, the input's presence and its
 *       value apart from the R4 id stay).
 * Any later change to this file re-runs the two-build control (5.1).
 *
 * Usage: node normalise-html.cjs <input.html> [--build-id <id>]   (writes to stdout)
 */
const fs = require('node:fs');

const FLIGHT_SCRIPT = /<script>(?:\(self\.__next_f=self\.__next_f\|\|\[\]\)|self\.__next_f)\.push\([\s\S]*?\)<\/script>/g;
const STATIC_URL = /\/_next\/static\/[^"'\s)<>,]+/g;
const ACTION_ID_NAME = /\$ACTION_ID_[0-9a-f]{40,}/g;
const ACTION_ID_JSON_RAW = /("id":")[0-9a-f]{40,}(")/g;
const ACTION_ID_JSON_ENC = /(&quot;id&quot;:&quot;)[0-9a-f]{40,}(&quot;)/g;

const ACTION_REF = /\$ACTION_REF_\d+/g;
const ACTION_ARG = /(name=")\$ACTION_\d+:/g;
const VAULT_SECTION =/<h2>From the vault<\/h2>[\s\S]*?<\/section>/g;

function normaliseVault(section) {
  return section
    .replace(/<a class="fixture" href="[^"]*">[\s\S]*?<\/a>/g, '<a class="fixture" href="[random-meeting]">[random-meeting]</a>')
    .replace(/<span class="score">[\s\S]*?<\/span>/g, '<span class="score">[random-meeting]</span>')
    .replace(/<span class="when">[\s\S]*?<\/span>/g, '<span class="when">[random-meeting]</span>')
    .replace(/(<span class="ledger-note">[^<]*<!-- --> meetings · <!-- -->)[^<]*(<\/span>)/g, '$1[random-meeting]$2');
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normaliseHtml(html, options = {}) {
  let out = html.replace(FLIGHT_SCRIPT, '');
  out = out.replace(STATIC_URL, '/_next/static/[hashed]');
  if (options.buildId) {
    out = out.replace(new RegExp(escapeRegExp(options.buildId), 'g'), '[build-id]');
  }
  out = out.replace(ACTION_ID_NAME, '$ACTION_ID_[action-id]');
  out = out.replace(ACTION_ID_JSON_RAW, '$1[action-id]$2');
  out = out.replace(ACTION_ID_JSON_ENC, '$1[action-id]$2');
  out = out.replace(VAULT_SECTION, normaliseVault);
  out = out.replace(ACTION_REF, '$ACTION_REF_[n]');
  out = out.replace(ACTION_ARG, '$1$ACTION_[n]:');
  return out;
}

module.exports = { normaliseHtml };

if (require.main === module) {
  const args = process.argv.slice(2);
  const input = args[0];
  const idx = args.indexOf('--build-id');
  const buildId = idx >= 0 ? args[idx + 1] : undefined;
  if (!input) {
    process.stderr.write('usage: node normalise-html.cjs <input.html> [--build-id <id>]\n');
    process.exit(2);
  }
  process.stdout.write(normaliseHtml(fs.readFileSync(input, 'utf8'), { buildId }));
}
