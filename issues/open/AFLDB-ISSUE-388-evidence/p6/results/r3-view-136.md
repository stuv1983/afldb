{
  "role": "worker",
  "design": "club-archive",
  "job1_remed": {
    "frames_in_folder": 224,
    "frames_viewed": 100,
    "per_part": [
      {"part": "venue-records (record board, start/mid/max, 360-834, light+dark)", "verdict": "pass", "note": "FIGURE value '216 - Hawthorn' whole at 360/390/760/761/834/1440. First column (RECORD) stays in place and names the row at mid and max in every width and both schemes. Right-edge shade shows at start and mid in light and dark (also at 760 where it only scrolls ~13 px); no right shade at max. Shade does not cover the header row (LOW, F-R3v-ca-06)."},
      {"part": "venue-records (rest of page: first/most recent, win-draw-loss, recent matches, player leaders)", "verdict": "fail", "note": "Three tables are cut at the right edge at 360/390 with no shade (F-R3v-ca-01, MED). Player-leaders tables have a shade but captions and REC. GAMES cells are cut (F-R3v-ca-03, LOW). Page frames 761 not viewed; 1440 viewed partly (light top, dark middle)."},
      {"part": "venues / venues-index (MATCHES column)", "verdict": "pass", "note": "MATCHES whole and right-aligned at all six widths, light and dark (3,202 / 1,277 ...). Only the start (table) frames were viewed; the 12 page frames were not."},
      {"part": "all-inductees (hof-inductees)", "verdict": "pass", "note": "Category text whole ('Administrator', 'Pioneer', 'Removed') and REMOVED badge whole and readable (light/dark, zoomed). 360/390 table scrolls: shade at right edge at start and mid, pinned NAME column keeps row identity at mid and max, no shade at max. 760/834/1440 whole. At 761 CAREER column is squeezed and splits year ranges (F-R3v-ca-04, LOW). Viewed: 360/390 start/mid/max first ~1000 px plus samples at 40%/70%/end; 760/761/834/1440 first 800-900 px. Not viewed: the 12 hof page frames except the 1440 light top, the rest of the 15-36k px tables."},
      {"part": "ph-draft (Drafted from prompt, filter row)", "verdict": "fail", "note": "Prompt 'e.g. Claremont, Subiaco, Oakleigh' is whole in the 'Drafted from' field at 360, 390, 760, 761, 834 and 1440, light and dark; filter row tidy, no overlap. But the draft table below is hard-clipped at 360-761 with no scroll shade (F-R3v-ca-02, MED). 1440 dark page not viewed."},
      {"part": "ph-draft-filtered", "verdict": "pass", "note": "Field shows 'Claremont'; zero-result card shown cleanly at 360, 390, 760 light+dark. 761, 834, 1440 not viewed."},
      {"part": "ph-home", "verdict": "pass", "note": "Hero prompt 'Name, club, season' whole, Search button whole, no overlap at 360, 390, 760, 834 light+dark. 761 and 1440 not viewed. Narrow vault cards untidy (F-R3v-ca-05, LOW)."},
      {"part": "coach-career*, coach-links*", "verdict": "not_viewed", "note": "Not changed in this design and excluded by the brief note; none of the 88 frames were opened."}
    ],
    "findings": [
      {"id": "F-R3v-ca-01", "grade": "MED", "frame": "remed__club-archive__venue-records__360__light__page.png (and 360 dark, 390 light/dark)", "summary": "On the venue page three tables scroll sideways with no shade or other cue at 360/390: 'Club win-draw-loss' (D and L columns hidden at 360, L at 390), 'First and most recent match' (HOME, SCORE, AWAY, CROWD hidden; header 'HOM' cut at 390), 'Recent matches' (rows end in 'Western Bulld', AWAY/SCORE/CROWD hidden). The record board and player-leader tables on the same page do show a shade, so the page is inconsistent and these hidden values are not discoverable.", "crop": "page y~920-1100 (first/most recent), y~2000-2050 (win-draw-loss header), y~5000-5300 (recent matches)"},
      {"id": "F-R3v-ca-02", "grade": "MED", "frame": "remed__club-archive__ph-draft__760__light__page.png (also 360, 390, 761, light+dark)", "summary": "The draft selections table is hard-clipped at the right edge with no scroll shade at 360-761: at 360 only SELECTION and PLAYER show; at 390 the next column shows as 'Br', 'St', 'M'; at 760 DRAFTED FROM reads 'Ethelton/Port A', 'Adelaide Uni/Sc' and SIGNING, AGE, GAMES are hidden; at 761 a header 'S' and dashes are cut at the edge. Complete at 834 and 1440. Table scrolling is not discoverable.", "crop": "page y~2000-2300 at 760/761, y~3075 at 360/390"},
      {"id": "F-R3v-ca-03", "grade": "LOW", "frame": "remed__club-archive__venue-records__760__light__page.png (360, 390, 834, 1440 too)", "summary": "Player-leaders tables: captions are cut ('Recorded marks at Melbourne Cricket Groun', 'Recorded handballs at ... Cricket G') and the REC. GAMES header and values are cut ('GAM', '15' for 152, '1'). A shade exists but is faint at 1440 (light).", "crop": "page y~1700+1290 at 760; y~2800-2900 at 1440"},
      {"id": "F-R3v-ca-04", "grade": "LOW", "frame": "remed__club-archive__hof-inductees__761__light__start.png (and dark)", "summary": "At 761 the CAREER column is about 70 px wide, so year ranges break at hyphens ('1925-' / '1930,' / '1933-' / '1939,' / '1941-' / '1942') and rows grow to 5 lines; reads as separate values. All values are present; 834 and 1440 are fine.", "crop": "top 0-800, right 140 px"},
      {"id": "F-R3v-ca-05", "grade": "LOW", "frame": "remed__club-archive__ph-home__360__light__page.png (390 too)", "summary": "Vault match cards: the score sits centred under the title on some cards ('75-72') and right-aligned on others ('86-103'), so cards look uneven; 760+ is consistent.", "crop": "page y~1050-1700"},
      {"id": "F-R3v-ca-06", "grade": "LOW", "frame": "remed__club-archive__venue-records__760__light__max.png", "summary": "At 760 the record-board scroll is only ~13 px: '26 Sept 1970' touches the right edge under the shade at start, and at max the FIGURE values touch the pinned-column divider. The shade never covers the header row in any table (venue-records, all-inductees), so the header looks cut without a cue.", "crop": "right 180 px at 760 start; left 160 px at 760 max"},
      {"id": "F-R3v-ca-07", "grade": "INFO", "frame": "remed__club-archive__hof-inductees__1440__light__start.png", "summary": "REMOVED badge text is about 9-10 px mono capitals; whole and readable at 3x zoom in light and dark.", "crop": "x270-600, y425-465"}
    ],
    "not_viewed": [
      "coach-career, coach-career-0/1 (all widths/states) and coach-links: 88 frames, excluded by brief note",
      "hof-inductees page frames (12; only 1440 light top seen) and venues-index page frames (12)",
      "ph-draft-filtered 761/834/1440; ph-home 761/1440; ph-draft 1440 dark; venue-records page 761",
      "lower parts of the hof 'start/mid/max' tables beyond the first ~1000 px and the three sample strips; 760+ hof tables first 800-900 px only"
    ]
  },
  "job2_header_strip": {
    "frames_in_folder": 288,
    "distinct_images": 210,
    "frames_viewed": 288,
    "distinct_viewed": 210,
    "per_part": [
      {"part": "aflw-* and search-aflw-* routes (all widths, light and dark)", "verdict": "pass", "note": "Wording says AFLW everywhere: label 'FIND AN AFLW CLUB OR PLAYER' above the empty field at 360-760, grey prompt 'Find an AFLW club or player' at 761/834/1440. The 404 routes (aflw-club-404, aflw-player-404, aflw-unmatched) show the same AFLW wording."},
      {"part": "home, players, clubs, search-plain, not-found", "verdict": "pass", "note": "Wording is 'FIND A CLUB, PERSON OR SEASON' / 'Find a club, person or season'; never AFLW."},
      {"part": "prompt, button, overlap, dark readability", "verdict": "pass", "note": "No cut letters, Search button whole, no overlaps at any width; dark frames readable (prompt and label legible on dark). Header height is the same on AFLW and AFL routes at 360, 390, 760, 834, 1440; see F-R3v-cah-01 for 761."}
    ],
    "findings": [
      {"id": "F-R3v-cah-01", "grade": "LOW", "frame": "scope__club-archive__home__761__light.png vs scope__club-archive__aflw-home__761__light.png", "summary": "At 761 the AFL menu (Clubs ... Awards, AFLW) wraps AFLW onto a second row, so the AFL header is about 40 px taller than the AFLW header (one row: Clubs, Seasons, Players, Venues, Match Search, AFL). The search field itself is the same size and shape. At 834 and 1440 both fit on one row.", "crop": "top 0-274 px, full width"}
    ],
    "not_viewed": [],
    "known_not_reported": "Light 404 frames in dark scheme (ISSUE-401); search-aflw-* keeps the AFL menu."
  },
  "edits_made": [
    {"file": "D:\\dev\\afldb-issue-388\\.phaneslight\\returns\\issue388-p6-20261215\\136-worker-ca-viewer-return.md", "lines": "whole file", "why": "the requested return file"},
    {"file": "D:\\tmp\\r3v\\work-ca\\*.png", "lines": "n/a", "why": "scratch contact sheets and crops made with node + sharp"}
  ],
  "self_check": "Job 2: all 288 frames hashed (210 distinct) and every distinct image viewed on labelled contact sheets. Job 1: about 100 of 224 frames viewed (counts and gaps listed above); frames I did not open are named, so job 1 is not a full pass. Run: only node + sharp, file listing and hashing. No repo edits."
}
