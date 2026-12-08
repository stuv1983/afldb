#!/usr/bin/env node
'use strict';
/**
 * AFLDB-ISSUE-388 P1.0 email redaction for committed HTML (evidence tooling, not application code).
 *
 * Plan 5.1 requires that the committed evidence folder contains no `@` address. The served public
 * HTML of every Classic page carries the site's published contact address in the footer
 * (`Contact: <a href="mailto:...">`), and `/beta` carries an `example.com` form placeholder address.
 * This step replaces every email-shaped string with `[email-redacted]`, after normalisation and
 * separately from it, so the frozen normaliser stays exactly the one the two-build control proved.
 * The served (unredacted) bytes are hashed in control.json; the raw files stay in the DEV
 * workspace. Apply the same step to any later candidate before comparing with these files.
 *
 * Usage: node redact-emails.cjs <input.html>   (writes to stdout)
 */
const fs = require('node:fs');

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

function redactEmails(text) {
  return text.replace(EMAIL, '[email-redacted]');
}

module.exports = { redactEmails, EMAIL };

if (require.main === module) {
  const input = process.argv[2];
  if (!input) {
    process.stderr.write('usage: node redact-emails.cjs <input.html>\n');
    process.exit(2);
  }
  process.stdout.write(redactEmails(fs.readFileSync(input, 'utf8')));
}
