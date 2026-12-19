{
  "role": "worker",
  "design": "stats-desk (sd)",
  "job1_remed": {
    "frames_in_folder": 132,
    "frames_viewed": 132,
    "frame_breakdown": "72 coach-career-N card crops (2 cards x 6 widths x 2 schemes x start/mid/max; 4 pairs byte-identical at 1440 mid=max) + 60 page frames (ph-home, ph-draft, ph-draft-filtered, coach-career, coach-links, each 6 widths x 2 schemes). Folder also holds remed-sd.json and remed-sd.txt (not frames).",
    "per_part": [
      {"part": "ph-draft", "verdict": "pass", "note": "Drafted from field shows the whole prompt 'e.g. Claremont, Subiaco, Oakleigh' at 360, 390, 760, 761, 834 and 1440, light and dark; no letter cut; filter grid tidy at every width (1 column at 360/390, 3 columns from 760); no overlap. Separate finding F-R3v-sd-01 on the results table below the filter at 360/390."},
      {"part": "ph-draft-filtered", "verdict": "pass", "note": "Drafted from holds the typed value 'Claremont' whole at all six widths, light and dark; Apply filters and Reset sit cleanly; empty-state card renders. Only untidiness is F-R3v-sd-04."},
      {"part": "ph-home", "verdict": "pass", "note": "Hero prompt 'Search or ask a question' is whole at 360 and 390 (and the header prompt too); Search button reads 'Search' and does not overlap the field at any width; 760 to 1440 also whole; dark mode readable."},
      {"part": "coach-career", "verdict": "pass", "note": "Known Career-card cut at 360 to 834 (card scrolls; edge shade is visible in mid/max frames) not reported as instructed. At 1440 the card shows Games, Record, Win %, Finals, Grand Finals, Premierships whole, light and dark. Other tables on the page: see F-R3v-sd-03, F-R3v-sd-05. Card crops at 760 are partly covered by the fixed bottom nav (capture artefact, F-R3v-sd-06)."},
      {"part": "coach-links", "verdict": "pass", "note": "Coach names carry a solid underline in light and dark at all six widths (automated line: 386 links, 386 underlined, contrast 8.25 light / 8.07 dark). Sort heading GAMES carries a thin DOTTED underline (visibly different from the solid link underline); NAME and SEASONS carry none. Frames only viewed for the top of the 14,500 px pages (header, first ~20 rows); list is uniform."}
    ],
    "findings": [
      {"id": "F-R3v-sd-01", "grade": "MED", "frame": "remed__stats-desk__ph-draft__360__light__page.png (also 360 dark, 390 light, 390 dark)", "summary": "Draft results table at 360 and 390 is wider than the page: the CLUB column is cut hard at the right edge ('CLU' heading, 'Bri', 'St K', 'Me', 'Ric', 'Gee'; at 390 'Brisban', 'Melbou') and DRAFTED FROM, SIGNING, AGE, GAMES are not visible at all. No shade or other cue at the table edge (the coach tables on the other page do show a shade). Value is reachable only by scrolling a table whose scrollability is not signalled. May pre-exist and was outside the stated change list; reported because the owner requirement is that table scrolling be discoverable.", "crop": "x200 y1550 w160 h300 of the 360 light page frame (D:/tmp/r3v/work-sd/d360edge.png); full context D:/tmp/r3v/work-sd/d360b.png"},
      {"id": "F-R3v-sd-02", "grade": "LOW", "frame": "remed__stats-desk__coach-career__360__light__page.png (all widths)", "summary": "Large empty vertical gaps (roughly 80 to 130 px) between the lede and the 'Choose two coaches' box, between that box and the two name cards, and between the name cards and 'Career'. Reads as missing content at 360 and 390 and looks loose at 1440. Layout only.", "crop": "D:/tmp/r3v/work-sd/cp360.png, cpw1440.png"},
      {"id": "F-R3v-sd-03", "grade": "LOW", "frame": "remed__stats-desk__coach-career__360__light__page.png (360, 390; dark too)", "summary": "Head-to-head and Biggest direct win tables are cut at the right edge at 360 and 390 ('1984-2013 (25', 'Footscray v Ess', 'Kevin Sheedy win ', RECORD/MARGIN/CO...). They scroll and an edge shade is visible, so the cue exists; Venue history W-L-D is cut at 360 ('126-112', header 'W-L-') and the shade starts below the header row only.", "crop": "x200 y3720 w160 h260 of the 360 light page frame (D:/tmp/r3v/work-sd/cpedge.png)"},
      {"id": "F-R3v-sd-04", "grade": "LOW", "frame": "remed__stats-desk__ph-draft-filtered__761__light__page.png (761, 834, 1440, also 360 to 760)", "summary": "The 'No selections match those filters' dashed card sits flush against the bottom edge of the Advanced search card with no gap; the same flush join occurs on the unfiltered page between the filter card and the explanatory paragraph that follows it. Untidy, nothing cut.", "crop": "D:/tmp/r3v/work-sd/f761.png (y 590-700)"},
      {"id": "F-R3v-sd-05", "grade": "LOW", "frame": "remed__stats-desk__coach-career__1440__light__page.png (834 and 1440, light and dark)", "summary": "Biggest win and loss table: the COACHES column is cut at the right edge at 834 and 1440 (heading 'COACHI', values 'Collingw', 'Essend', and at 834 only 'C(' / 'Es'). Scrolls, edge shade is faint. Unrelated to the Career card.", "crop": "D:/tmp/r3v/work-sd/cpw1440.png (y 1040-1150), cpw834.png"},
      {"id": "F-R3v-sd-06", "grade": "INFO", "frame": "coach-career-0/1 at 760 (all states, both schemes); ph-home, ph-draft, coach-links page frames at 360 to 760", "summary": "The fixed bottom navigation bar is stitched into the middle of tall page frames and card crops at widths up to 760, covering content (at 760 it hides the Record and Grand Finals rows of the card crops, so Premierships could not be read in those 12 crops; it is readable at 761 and above). Capture artefact, not a page defect."}
    ],
    "not_viewed": [
      "No frame was left unopened. Regions not read at full scale: lower half of ph-home page frames at 760, 761, 834, 1440; results-table body below the first ~10 rows on ph-draft at 760 to 1440; coach-links beyond the first ~20 rows (14,400 px pages); coach-career 1440 dark page frame only read for the card, Biggest win and Venue history blocks.",
      "coach-career-N card crops at 760 cannot show Grand Finals / Premierships rows (covered by the fixed nav, F-R3v-sd-06)."
    ]
  },
  "job2_header_strip": {
    "frames_in_folder": 288,
    "distinct_images": "204 byte-distinct images (md5) across the folder; 211 distinct per width+scheme group (the 7 extra are the light 404 header repeated in the dark frames). Viewed all 211 groups on 20 contact sheets (<=1,700 px wide), each sheet label naming every route that shares the image.",
    "frames_viewed": 288,
    "per_part": [
      {"part": "aflw-* routes and search-aflw-* (17 routes)", "verdict": "pass", "note": "Header search prompt reads 'AFLW players and clubs' on every one, at 360, 390, 760, 761, 834 and 1440, light and dark."},
      {"part": "home, players, clubs, search-plain, not-found", "verdict": "pass", "note": "Prompt reads 'Search or ask a question'; the word AFLW appears nowhere in these headers."},
      {"part": "shape and overlap", "verdict": "pass", "note": "Prompt text whole (no cut), Search button whole, same header shape on AFLW and AFL routes at each width (two rows at 360 to 760, one row plus nav from 761, single bar at 1440); nothing overlaps; dark frames readable (prompt grey on dark field legible)."},
      {"part": "known exceptions", "verdict": "pass", "note": "aflw-club-404, aflw-player-404, aflw-unmatched stay light in dark frames (ISSUE-401, not reported); they still show the AFLW wording. search-aflw-* keeps the AFL menu with 'Search' highlighted, as stated."}
    ],
    "findings": [],
    "automated_cross_check": "header-scope-sd.json: 288 rows, 0 rows with problems, 0 stalls (read, not re-run).",
    "not_viewed": []
  },
  "edits_made": [],
  "self_check": "Opened every frame of both jobs on contact sheets via node+sharp (job 1: 72 card crops on 6 sheets, page frames on cropped sheets at 1:1; job 2: 20 sheets covering all 211 byte-distinct width/scheme groups). Scratch images only in D:/tmp/r3v/work-sd; the only other file written is this return. No Git, SSH, tests, builds or repo edits; .codex untouched. Job 1 viewed regions are listed under not_viewed; the known Career-card cut was not reported. Grades follow the brief, not fix effort; F-R3v-sd-01 is MED on the owner scroll-discoverability rule and may be pre-existing."
}
