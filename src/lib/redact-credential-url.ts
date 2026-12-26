// `invite` in any letter case or percent-encoding, then a separator: the spellings the proxy's log filter knows
// (afldb_log_format in deploy/Caddyfile). Keep the two alike.
const INVITE = /((?:i|%[46]9)(?:n|%[46]e)(?:v|%[57]6)(?:i|%[46]9)(?:t|%[57]4)(?:e|%[46]5)(?:\/|%2f|\\|%5c)+)[^\s?#]+/gi;
const TOKEN_PARAMETER = /([?&]token=)[^\s&#]+/gi;

/**
 * Removes the credential from an address, or from text that quotes one, before it is stored or logged
 * (AFLDB-ISSUE-430). An invite link carries its token in the path, an e-mailed sign-in link in the query.
 */
export function redactCredentialUrl(text: string): string {
  return text.replace(INVITE, '$1REDACTED').replace(TOKEN_PARAMETER, '$1REDACTED');
}
