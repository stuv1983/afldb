# S7 sweep viewer S24 (recapture, F-MAN-01 SD recapture at 53a7bc7d)

Viewer S24. Folder `recapture` (no Classic pair). Sheets recapture-s001, recapture-s002, recapture-s003. Viewed 3 of 3. One native crop made
(scratch `s7-S24/venues360d.png`, SD `/aflw/venues` 360 dark first paint, table region).

Result: all 12 first-paint frames show closed menus/panels (header search row, no open drawer/menu, bottom tab bar in place), and no
page-level overflow or clipped heading/control. All 16 fault frames show the design error boundary inside the design frame (SD header,
"Something went wrong" heading, text, "Try again" and "Search AFLDB" buttons, Reference line, bottom tab bar, compare tray/footer); focus
ring visible on "Try again" in the `space`/`rest` frames. No MED or above.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S24-1 | INFO | sd | /aflw/venues (fault) | 360, 390 | dark | recapture-s002#13-16, #21-23; recapture-s003#24 | Dark fault frames show the stored-dark header but a light page body; this is ISSUE-401 (stored dark theme not applied on the error boundary), not a new finding. | yes (ISSUE-401) |
| F-S7V-S24-2 | INFO | sd | /aflw/venues, /aflw/players | 360, 760 | light, dark | recapture-s001#7-10 | Venues/players tables are inside a horizontal scroll region with a pinned first column; last column (MATCHES / DEV) is partly cut at the region edge by design (native crop confirms the cut is inside the table region, page itself does not scroll sideways). | unknown (no Classic pair in this folder) |
| F-S7V-S24-3 | INFO | sd | /aflw/venues (fault) | 360, 390 | light, dark | recapture-s002/s003 strip 2/2 tiles | Fixed bottom tab bar painted over footer text mid-page in full-page captures: capture artefact (F-S4v-sd-360-03). | yes (artefact) |

VIEWED: recapture-s001.png, recapture-s002.png, recapture-s003.png
