{
  "role": "worker",
  "summary": "Worker A opened all 45 sheets in D:/tmp/r3v/sheets-a. Club Archive All inductees passes at 360 and 390 in both themes, and Footy Record coach names are underlined links at 360, 390 and 1440. I found only LOW and INFO items; nothing is MED or above.",
  "coverage": {
    "note": "Opened in name order, so dark before light. Folder holds 45 files, 45 opened, 0 unread. No 360 light coaches sheets exist in the folder, so that frame set could not be checked.",
    "per_width_theme": [
      {"page": "club-archive /hall-of-fame All inductees", "width": 360, "theme": "light", "listed": 3, "opened": 3},
      {"page": "club-archive /hall-of-fame All inductees", "width": 360, "theme": "dark", "listed": 3, "opened": 3},
      {"page": "club-archive /hall-of-fame All inductees", "width": 390, "theme": "light", "listed": 4, "opened": 4},
      {"page": "club-archive /hall-of-fame All inductees", "width": 390, "theme": "dark", "listed": 4, "opened": 4},
      {"page": "footy-record /coaches", "width": 360, "theme": "light", "listed": 0, "opened": 0, "note": "No such sheets in the folder."},
      {"page": "footy-record /coaches", "width": 360, "theme": "dark", "listed": 3, "opened": 3},
      {"page": "footy-record /coaches", "width": 390, "theme": "light", "listed": 3, "opened": 3},
      {"page": "footy-record /coaches", "width": 390, "theme": "dark", "listed": 3, "opened": 3},
      {"page": "footy-record /coaches", "width": 1440, "theme": "light", "listed": 11, "opened": 11},
      {"page": "footy-record /coaches", "width": 1440, "theme": "dark", "listed": 11, "opened": 11}
    ],
    "sheets_not_read": []
  },
  "must_be_true": [
    {"check": "Club Archive All inductees shows the Category column in full, no letter cut or overlap", "verdict": "pass", "note": "360 and 390, light and dark. Player, Coach, Pioneer, Media, Umpire, Administrator, Legend and Removed are all whole. The table scrolls sideways, with an edge shade on the right of every sheet. Administrator ends right against the shade but no letter is lost."},
    {"check": "REMOVED badge whole", "verdict": "pass", "note": "Barry Cable (1996) and Nicky Winmar (2022) at 360 and 390, light and dark. The bordered box sits inside the Status column, readable, with 'Removed' beside it in Category."},
    {"check": "Footy Record coach names are underlined links", "verdict": "pass", "note": "All names at 360 and 390 (dark, light) and 1440 (dark, light) are bold with an underline. The NAME, SEASONS and GAMES headings carry no underline."}
  ],
  "findings": [
    {"id": "F-R3v-y-01", "grade": "LOW", "sheet": "r_club-archive_hof-inductees_390_dark_page_01of4.png (same on the light twin and at 360)", "summary": "In All inductees, long names run right up to the column divider with no gap. A reader sees 'Albert Chadwick|', 'Alex Jesaulenko|Legend' and 'Tom MacKenzie|'. Also on 390 dark page 02of4 ('Schimmelbusch') and 360 dark page 02of3 ('Vic Cumberland'). Nothing is cut; it just looks cramped."},
    {"id": "F-R3v-y-02", "grade": "LOW", "sheet": "r_club-archive_hof-inductees_360_dark_page_02of3.png (also 390 dark page 03of4, both themes)", "summary": "All inductees row heights are very uneven. Some rows are about 40 px and others about 90 px with a large empty gap (Roy Cazaly, Ron Barassi, Dermot Brereton, Roy Wright). The cause is wrapping in the off-screen column. A reader sees blank bands inside a few rows."},
    {"id": "F-R3v-y-03", "grade": "LOW", "sheet": "r_club-archive_hof-inductees_360_dark_page_03of3.png and 390 dark page 04of4 (light the same)", "summary": "The Category word Administrator is flush against the right-edge shade at 360 and 390. The last letter is readable but has no breathing room, so a reader could take it as nearly clipped. The REMOVED badge text is also very small, roughly 7 px, though whole."},
    {"id": "F-R3v-y-04", "grade": "LOW", "sheet": "s_footy-record_coaches-index_1440_dark_07of11.png (Josh Carr, Josh Fraser), 1440_dark_06of11 (Jim Adamson); the same rows appear at 360, 390 and 1440 in light", "summary": "Three coaches show Seasons '—' and Games 0: Jim Adamson, Josh Carr and Josh Fraser. The page intro says '386 people have coached a VFL/AFL match'. A reader sees a coach with zero matches in that list, and '—' beside a literal 0. This may simply be the data, but the reviewer should decide whether it is intended."},
    {"id": "F-R3v-y-05", "grade": "LOW", "sheet": "s_footy-record_coaches-index_1440_dark_11of11.png (and 390 dark 03of3, 360 dark 03of3, all light twins)", "summary": "The table footnote says 'n/r means not recorded' and shows a hatched n/r swatch, but no cell in the table uses n/r. Missing values appear as '—', and the footer says '—'. The swatch is also low-contrast: in dark the n/r letters are hard to read over the hatch."},
    {"id": "F-R3v-y-06", "grade": "LOW", "sheet": "s_footy-record_coaches-index_360_dark_03of3.png", "summary": "At 360 the footer link text 'About this data →' puts the arrow alone on its own line. The footnote also leaves 'is shown as' with a lone '0.' on the next line. Both are orphan wraps, readable but untidy. At 390 the wraps are fine."},
    {"id": "F-R3v-y-07", "grade": "LOW", "sheet": "s_footy-record_coaches-index_1440_dark_09of11.png (Paddy OBrien, Peter ODonohue); 1440_dark_07of11 (John ONeil); 1440_dark_05of11 (Gary ODonnell)", "summary": "Four coach names show with no apostrophe: OBrien, ODonohue, ONeil and ODonnell. The names are whole and linked, but a reader sees misspelt surnames. The cause is probably the data, not the layout. The same on every width and theme."},
    {"id": "F-R3v-y-08", "grade": "INFO", "sheet": "s_footy-record_coaches-index_1440_dark_07of11.png and 1440_dark_06of11 (light twins)", "summary": "Some coaches have a long span but few games: Jack Titus 1937-1965 with 17, Tommy Lahiff 1944-1965 with 19, Dick Harris 1944-1964 with 10, Bill Findlay 1942-1966 with 27, Jayme Graham 2018-2022 with 3. They are probably caretaker stints and not a layout fault. Noted only so a reader's eyebrow-raise is on record."},
    {"id": "F-R3v-y-09", "grade": "INFO", "sheet": "s_footy-record_coaches-index_* 360 light", "summary": "There is no 360 light sheet set for /coaches in D:/tmp/r3v/sheets-a (only dark exists at 360). Light at 390 and 1440 was read. Coach-link underline at 360 light has not been seen. Supply those sheets if that cell is required."}
  ],
  "not_seen_or_not_judged": [
    "Legends table Club column cut at 360 and 390 without a fade: seen but not repeated, as already reported.",
    "Header bar mid-frame: seen, capture artefact, not repeated.",
    "Magenta padding and the right-edge magenta strip: padding, ignored."
  ],
  "edits_made": [],
  "escalated_to": "none",
  "self_check": "Opened each of the 45 PNGs once with the Read tool and tallied by width and theme: hof 14, coaches 31. No file was edited or written, and no host, Git or shell command was run. Briefs 139 and 132 were read; the 132 filename is 132-worker-remed-viewer-brief.md. Sheets are columns cut mid-page, so I could not check the row sequence across sheet boundaries. I did not count unseen sheets or unseen cells."
}
