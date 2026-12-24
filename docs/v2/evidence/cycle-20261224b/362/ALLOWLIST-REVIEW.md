# The four `evidence:check` allowlist entries (D-362-1)

File: `tools/dev/evidence-check-allowlist.json`. Nothing was added, removed or changed. Uses were counted at `5ef8bff7` in tracked text
files. Every entry matches one exact value; `emailDomains` is empty, so no whole domain is allowed. An allowed value never hides another
finding on the same line: a password in a DSN, a digest or a second address is still reported.

| Entry | Uses (files / lines) | Justification | What it wrongly admits | Recommendation |
|---|---|---|---|---|
| Public contact address (project domain, `admin@`) | 32 / 232 | Printed on the public About pages and footer (`src/app/about/page.tsx:84`, `src/lib/site-content.ts:746`, `deploy/coming-soon/index.html:229`); page captures repeat it | An evidence line that shows this address **as an account**: an `auth_users` row, an audit row, a login log | **Keep.** Owner option: allow it only outside lines that name an auth table. It is worth doing only if the address is, or will be, a login |
| Commit co-author no-reply address | 7 / 7 | Required commit trailer; belongs to no person | Nothing sensitive. It could hide that a file quotes a commit message | **Keep** |
| `git@github.com` | 67 / 67 | SSH remote syntax, for example `deploy/sync-dev.ps1:125`; not a mailbox | Nothing sensitive: the repository names after it are public | **Keep** |
| DEV host LAN address (one IPv4) | 402 / 8,589 | Already in thousands of public lines; removing the entry would fail routine DEV evidence | Any new line that ties this host to a port, service or account name. It is not reachable from the internet, but it maps the owner's network | **Keep for now**; prefer the host name in new evidence. Narrow later by removing the entry once evidence templates use the name; the existing lines would then need pinning, which is a baseline expansion and an owner decision |

Narrowing any entry changes the checker or its policy files, so it needs an `Evidence-Policy-Approval:` trailer.
