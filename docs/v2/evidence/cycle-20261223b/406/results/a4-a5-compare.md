# A4 + A5: base 79c755ae vs f6 bdffd0f4 (merged tree), probe a4-sidecell; tools/a5-cmp.cjs

### Classic, consent declined, 320/390/1024/1440, chromium (chromium 151.0.7922.34; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 511/511 | 1 -> 0 | 57 -> 0 | 12 -> 0 | 11 -> 1 |
| 320 rev | 511/511 | 0 -> 0 | 0 -> 0 | 5 -> 0 | 1 -> 0 |
| 390 fwd | 511/511 | 3 -> 0 | 51 -> 0 | 15 -> 0 | 11 -> 0 |
| 390 rev | 511/511 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 1 -> 1 |
| 1024 fwd | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1024 rev | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 rev | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 4120/4120 | 4 -> 0 | 108 -> 0 | 32 -> 0 | 24 -> 2 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 4 -> 0

### Classic, banner unanswered, 320/390/1024/1440 x800, chromium (chromium 151.0.7922.34; consent none; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 517/517 | 227 -> 4 | 279 -> 4 | 12 -> 0 | 11 -> 1 |
| 320 rev | 517/517 | 18 -> 18 | 18 -> 18 | 5 -> 0 | 1 -> 0 |
| 390 fwd | 517/517 | 197 -> 4 | 254 -> 4 | 15 -> 0 | 11 -> 0 |
| 390 rev | 517/517 | 18 -> 18 | 18 -> 18 | 0 -> 0 | 1 -> 1 |
| 1024 fwd | 525/525 | 97 -> 2 | 114 -> 2 | 0 -> 0 | 0 -> 0 |
| 1024 rev | 525/525 | 9 -> 9 | 9 -> 9 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 525/525 | 95 -> 2 | 111 -> 2 | 0 -> 0 | 0 -> 0 |
| 1440 rev | 525/525 | 9 -> 9 | 9 -> 9 | 0 -> 0 | 0 -> 0 |
| total | 4168/4168 | 670 -> 66 | 812 -> 66 | 32 -> 0 | 24 -> 2 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 57 -> 0
  - COVERED / 390 fwd k28 a "About this data →" top 581.1 bottom 596.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 fwd k29 a "admin@afldb.com" top 705.9 bottom 720.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 rev k12 a "admin@afldb.com" top 705.9 bottom 720.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 rev k13 a "About this data →" top 581.1 bottom 596.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k8 a "admin@afldb.com" top 705.7 bottom 720.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k9 a "About this data →" top 580.9 bottom 595.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k8 a "admin@afldb.com" top 705.7 bottom 720.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k9 a "About this data →" top 580.9 bottom 595.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k8 a "admin@afldb.com" top 705.2 bottom 720.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k9 a "About this data →" top 580.4 bottom 595.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k8 a "admin@afldb.com" top 705.1 bottom 720.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k9 a "About this data →" top 580.4 bottom 595.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k45 a "About this data →" top 580.1 bottom 595.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k46 a "admin@afldb.com" top 704.9 bottom 719.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k8 a "admin@afldb.com" top 704.9 bottom 719.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k9 a "About this data →" top 580.1 bottom 595.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k8 a "admin@afldb.com" top 705.1 bottom 720.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k9 a "About this data →" top 580.3 bottom 595.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k8 a "admin@afldb.com" top 705 bottom 720 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k9 a "About this data →" top 580.2 bottom 595.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k8 a "admin@afldb.com" top 705.4 bottom 720.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k9 a "About this data →" top 580.6 bottom 595.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 1440 fwd k29 a "admin@afldb.com" top 757.1 bottom 772.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 1440 rev k16 a "admin@afldb.com" top 757.1 bottom 772.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 1440 rev k3 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 1440 rev k3 a "admin@afldb.com" top 756.3 bottom 771.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 1440 rev k3 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 1440 rev k3 a "admin@afldb.com" top 756.9 bottom 771.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1440 fwd k55 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1440 rev k3 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 1440 rev k3 a "admin@afldb.com" top 757.2 bottom 772.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 1440 rev k3 a "admin@afldb.com" top 757 bottom 772 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 1440 rev k3 a "admin@afldb.com" top 757.3 bottom 772.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 320 fwd k28 a "About this data →" top 544.6 bottom 559.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 320 fwd k29 a "admin@afldb.com" top 705.4 bottom 720.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 320 rev k12 a "admin@afldb.com" top 705.4 bottom 720.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 320 rev k13 a "About this data →" top 544.6 bottom 559.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 320 rev k8 a "admin@afldb.com" top 705.7 bottom 720.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 320 rev k9 a "About this data →" top 544.9 bottom 559.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 320 rev k8 a "admin@afldb.com" top 705.7 bottom 720.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 320 rev k9 a "About this data →" top 544.9 bottom 559.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 320 rev k8 a "admin@afldb.com" top 705.2 bottom 720.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 320 rev k9 a "About this data →" top 544.4 bottom 559.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 320 rev k8 a "admin@afldb.com" top 705.6 bottom 720.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 320 rev k9 a "About this data →" top 544.9 bottom 559.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 fwd k45 a "About this data →" top 544.1 bottom 559.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 fwd k46 a "admin@afldb.com" top 704.9 bottom 719.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 rev k8 a "admin@afldb.com" top 704.9 bottom 719.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 rev k9 a "About this data →" top 544.1 bottom 559.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 320 rev k8 a "admin@afldb.com" top 705.1 bottom 720.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 320 rev k9 a "About this data →" top 544.3 bottom 559.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 320 rev k8 a "admin@afldb.com" top 705.6 bottom 720.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 320 rev k9 a "About this data →" top 544.8 bottom 559.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 320 rev k8 a "admin@afldb.com" top 705.4 bottom 720.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 320 rev k9 a "About this data →" top 544.6 bottom 559.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 1024 fwd k29 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 1024 rev k16 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 1024 rev k3 a "admin@afldb.com" top 756.9 bottom 771.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 1024 rev k3 a "admin@afldb.com" top 756.6 bottom 771.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 1024 rev k3 a "admin@afldb.com" top 757 bottom 772 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 1024 rev k3 a "admin@afldb.com" top 756.8 bottom 771.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1024 fwd k55 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1024 rev k3 a "admin@afldb.com" top 756.5 bottom 771.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 1024 rev k3 a "admin@afldb.com" top 756.9 bottom 771.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 1024 rev k3 a "admin@afldb.com" top 756.7 bottom 771.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 1024 rev k3 a "admin@afldb.com" top 757 bottom 772 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)

### Classic, banner unanswered, 390x600, chromium (chromium 151.0.7922.34; consent none; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 517/517 | 315 -> 4 | 355 -> 4 | 15 -> 0 | 11 -> 0 |
| 390 rev | 517/517 | 18 -> 18 | 34 -> 18 | 0 -> 0 | 1 -> 1 |
| total | 1034/1034 | 333 -> 22 | 389 -> 22 | 15 -> 0 | 12 -> 1 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 41 -> 0
  - COVERED / 390 fwd k28 a "About this data →" top 381.1 bottom 396.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 fwd k29 a "admin@afldb.com" top 505.9 bottom 520.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 rev k12 a "admin@afldb.com" top 505.9 bottom 520.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 rev k13 a "About this data →" top 381.1 bottom 396.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k8 a "admin@afldb.com" top 505.7 bottom 520.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k9 a "About this data →" top 380.9 bottom 395.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k8 a "admin@afldb.com" top 505.7 bottom 520.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k9 a "About this data →" top 380.9 bottom 395.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k8 a "admin@afldb.com" top 505.2 bottom 520.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k9 a "About this data →" top 380.4 bottom 395.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k8 a "admin@afldb.com" top 505.1 bottom 520.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k9 a "About this data →" top 380.4 bottom 395.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k45 a "About this data →" top 380.1 bottom 395.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k46 a "admin@afldb.com" top 504.9 bottom 519.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k8 a "admin@afldb.com" top 504.9 bottom 519.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k9 a "About this data →" top 380.1 bottom 395.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k8 a "admin@afldb.com" top 505.1 bottom 520.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k9 a "About this data →" top 380.3 bottom 395.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k8 a "admin@afldb.com" top 505 bottom 520 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k9 a "About this data →" top 380.2 bottom 395.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k8 a "admin@afldb.com" top 505.4 bottom 520.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k9 a "About this data →" top 380.6 bottom 395.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)

### Admin 390, chromium (base run earlier, data grew between runs) (chromium 151.0.7922.34; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 134/134 | 0 -> 0 | 7 -> 1 | 0 -> 0 | 0 -> 0 |
| 390 rev | 134/134 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 268/268 | 0 -> 0 | 7 -> 1 | 0 -> 0 | 0 -> 0 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0
  - part /admin 390 fwd k9 div "2026-12-23 12:13 admin.login_tot" top 201 bottom 747.6 (547 px) vis 1 ring 3 under nav.tab-bar(fixed)

### Classic, consent declined, 320/390/1024/1440, firefox (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 508/508 | 1 -> 0 | 22 -> 1 | 10 -> 0 | 13 -> 5 |
| 320 rev | 476/476 | 0 -> 0 | 7 -> 0 | 4 -> 0 | 1 -> 0 |
| 390 fwd | 508/508 | 0 -> 0 | 16 -> 2 | 16 -> 0 | 12 -> 4 |
| 390 rev | 476/476 | 0 -> 0 | 8 -> 1 | 1 -> 0 | 0 -> 0 |
| 1024 fwd | 506/506 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 8 -> 8 |
| 1024 rev | 488/488 | 0 -> 0 | 9 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 506/506 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 6 -> 6 |
| 1440 rev | 488/488 | 0 -> 0 | 9 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 3956/3956 | 1 -> 0 | 71 -> 4 | 31 -> 0 | 40 -> 23 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0
  - part /matches/16623 390 fwd k15 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top -41.1 bottom 868.1 (909 px) vis 0.75 ring 0 under nav.tab-bar(fixed)
  - part /matches/16623 390 rev k40 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 215.5 bottom 1124.6 (909 px) vis 0.5 ring 0 under nav.tab-bar(fixed)
  - part /players/scott-pendlebury-11797 390 fwd k43 div "“—” means the statistic was not " top 454.4 bottom 1294.9 (841 px) vis 0.25 ring 0 under nav.tab-bar(fixed)
  - part /matches/16623 320 fwd k16 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top -41.1 bottom 868.1 (909 px) vis 0.75 ring 0 under nav.tab-bar(fixed)

### Classic, banner unanswered, 320/390/1024/1440 x800, firefox (firefox 153.0; consent none; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 514/514 | 226 -> 8 | 263 -> 8 | 10 -> 0 | 13 -> 6 |
| 320 rev | 479/479 | 16 -> 16 | 23 -> 16 | 4 -> 0 | 1 -> 0 |
| 390 fwd | 514/514 | 195 -> 8 | 248 -> 8 | 16 -> 0 | 12 -> 5 |
| 390 rev | 479/479 | 16 -> 16 | 24 -> 17 | 1 -> 0 | 0 -> 0 |
| 1024 fwd | 512/512 | 93 -> 2 | 110 -> 2 | 0 -> 0 | 8 -> 0 |
| 1024 rev | 491/491 | 8 -> 8 | 17 -> 8 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 512/512 | 91 -> 2 | 107 -> 2 | 0 -> 0 | 6 -> 0 |
| 1440 rev | 491/491 | 8 -> 8 | 17 -> 8 | 0 -> 0 | 0 -> 0 |
| total | 3992/3992 | 653 -> 68 | 809 -> 69 | 31 -> 0 | 40 -> 11 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 54 -> 0
  - COVERED / 390 fwd k29 a "About this data →" top 582.2 bottom 597.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 fwd k30 a "admin@afldb.com" top 706 bottom 721 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 fwd k6 div "Career totals. Brownlow votes ar" top 304.8 bottom 2427.7 (2123 px) vis 0 ring 0 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k8 a "admin@afldb.com" top 706 bottom 721 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k9 a "About this data →" top 581.2 bottom 596.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k8 a "admin@afldb.com" top 706.2 bottom 721.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k9 a "About this data →" top 581.4 bottom 596.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k8 a "admin@afldb.com" top 705.7 bottom 720.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k9 a "About this data →" top 580.9 bottom 595.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k8 a "admin@afldb.com" top 705.5 bottom 720.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k9 a "About this data →" top 580.7 bottom 595.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k45 a "About this data →" top 581.1 bottom 596.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k46 a "admin@afldb.com" top 705.9 bottom 720.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k8 a "admin@afldb.com" top 705.9 bottom 720.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k9 a "About this data →" top 581.1 bottom 596.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 fwd k15 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 549.9 bottom 1459 (909 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 fwd k52 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 550.5 bottom 1459.6 (909 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k8 a "admin@afldb.com" top 706 bottom 721 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k9 a "About this data →" top 581.2 bottom 596.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - part /matches/16623 390 rev k43 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 215.5 bottom 1124.6 (909 px) vis 0.25 ring 0 under aside.consent-banner(fixed)+nav.tab-bar(fixed)
  - COVERED /players/scott-pendlebury-11797 390 fwd k43 div "“—” means the statistic was not " top 550.4 bottom 1390.9 (841 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k8 a "admin@afldb.com" top 706.1 bottom 721.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k9 a "About this data →" top 581.3 bottom 596.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k8 a "admin@afldb.com" top 706.3 bottom 721.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k9 a "About this data →" top 581.5 bottom 596.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 1440 fwd k29 a "admin@afldb.com" top 757.2 bottom 772.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 1440 rev k3 a "admin@afldb.com" top 757.5 bottom 772.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 1440 rev k3 a "admin@afldb.com" top 758 bottom 773 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 1440 rev k3 a "admin@afldb.com" top 757.5 bottom 772.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 1440 rev k3 a "admin@afldb.com" top 757.7 bottom 772.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1440 fwd k55 a "admin@afldb.com" top 757.8 bottom 772.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1440 rev k3 a "admin@afldb.com" top 757.8 bottom 772.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 1440 rev k3 a "admin@afldb.com" top 757.3 bottom 772.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 1440 rev k3 a "admin@afldb.com" top 757.9 bottom 772.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 1440 rev k3 a "admin@afldb.com" top 757.8 bottom 772.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 320 fwd k29 a "About this data →" top 544.7 bottom 559.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 320 fwd k30 a "admin@afldb.com" top 705.5 bottom 720.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 320 fwd k6 div "Career totals. Brownlow votes ar" top 324.3 bottom 2447.2 (2123 px) vis 0 ring 0 under aside.consent-banner(fixed)
  - COVERED /players 320 rev k8 a "admin@afldb.com" top 705.5 bottom 720.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 320 rev k9 a "About this data →" top 544.7 bottom 559.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 320 rev k8 a "admin@afldb.com" top 706.2 bottom 721.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 320 rev k9 a "About this data →" top 545.4 bottom 560.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 320 rev k8 a "admin@afldb.com" top 705.7 bottom 720.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 320 rev k9 a "About this data →" top 544.9 bottom 559.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 320 rev k8 a "admin@afldb.com" top 706 bottom 721 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 320 rev k9 a "About this data →" top 545.2 bottom 560.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 fwd k45 a "About this data →" top 544.6 bottom 559.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 fwd k46 a "admin@afldb.com" top 705.4 bottom 720.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 rev k8 a "admin@afldb.com" top 705.4 bottom 720.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 320 rev k9 a "About this data →" top 544.6 bottom 559.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 320 fwd k16 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 529.9 bottom 1439 (909 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /matches/16623 320 fwd k53 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 529.5 bottom 1438.6 (909 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /matches/16623 320 rev k8 a "admin@afldb.com" top 706 bottom 721 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 320 rev k9 a "About this data →" top 545.2 bottom 560.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 320 fwd k43 div "“—” means the statistic was not " top 529.4 bottom 1369.9 (841 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 320 rev k8 a "admin@afldb.com" top 706.1 bottom 721.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 320 rev k9 a "About this data →" top 545.3 bottom 560.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 320 rev k8 a "admin@afldb.com" top 706.3 bottom 721.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 320 rev k9 a "About this data →" top 545.5 bottom 560.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 1024 fwd k29 a "admin@afldb.com" top 757.6 bottom 772.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 1024 rev k3 a "admin@afldb.com" top 757.9 bottom 772.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 1024 rev k3 a "admin@afldb.com" top 757.5 bottom 772.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 1024 rev k3 a "admin@afldb.com" top 758 bottom 773 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 1024 rev k3 a "admin@afldb.com" top 757.7 bottom 772.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1024 fwd k55 a "admin@afldb.com" top 757.8 bottom 772.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 1024 rev k3 a "admin@afldb.com" top 757.8 bottom 772.8 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 1024 rev k3 a "admin@afldb.com" top 758 bottom 773 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 1024 rev k3 a "admin@afldb.com" top 757.6 bottom 772.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 1024 rev k3 a "admin@afldb.com" top 757.6 bottom 772.6 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)

### Classic, banner unanswered, 390x600, firefox (firefox 153.0; consent none; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 514/514 | 321 -> 8 | 358 -> 9 | 16 -> 0 | 13 -> 5 |
| 390 rev | 479/479 | 16 -> 16 | 43 -> 17 | 1 -> 0 | 0 -> 0 |
| total | 993/993 | 337 -> 24 | 401 -> 26 | 17 -> 0 | 13 -> 5 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 40 -> 0
  - COVERED / 390 fwd k29 a "About this data →" top 381.2 bottom 396.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED / 390 fwd k30 a "admin@afldb.com" top 506 bottom 521 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 fwd k6 div "Career totals. Brownlow votes ar" top 304.8 bottom 2427.7 (2123 px) vis 0 ring 0 under nav.tab-bar(fixed)
  - COVERED /players 390 rev k8 a "admin@afldb.com" top 506 bottom 521 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players 390 rev k9 a "About this data →" top 381.2 bottom 396.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k8 a "admin@afldb.com" top 506.2 bottom 521.2 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2026 390 rev k9 a "About this data →" top 381.4 bottom 396.4 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k8 a "admin@afldb.com" top 505.7 bottom 520.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /seasons/2019 390 rev k9 a "About this data →" top 380.9 bottom 395.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - part /clubs/footscray 390 fwd k22 div "Western Bulldogs match records, " top 47.2 bottom 338.5 (291 px) vis 1 ring 3 under header.site-header(sticky)
  - COVERED /clubs/footscray 390 rev k8 a "admin@afldb.com" top 505.5 bottom 520.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /clubs/footscray 390 rev k9 a "About this data →" top 380.7 bottom 395.7 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k45 a "About this data →" top 381.1 bottom 396.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 fwd k46 a "admin@afldb.com" top 505.9 bottom 520.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k8 a "admin@afldb.com" top 505.9 bottom 520.9 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /draft 390 rev k9 a "About this data →" top 381.1 bottom 396.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 fwd k15 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 349.9 bottom 1259 (909 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 fwd k52 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 350.5 bottom 1259.6 (909 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k8 a "admin@afldb.com" top 506 bottom 521 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /matches/16623 390 rev k9 a "About this data →" top 381.1 bottom 396.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - part /matches/16623 390 rev k43 div "23 players PLAYER ↕ G ↕ B ↕ K ↕ " top 115.5 bottom 1024.6 (909 px) vis 0.25 ring 0 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 fwd k43 div "“—” means the statistic was not " top 350.4 bottom 1190.9 (841 px) vis 0 ring 3 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k8 a "admin@afldb.com" top 506.1 bottom 521.1 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /players/scott-pendlebury-11797 390 rev k9 a "About this data →" top 381.3 bottom 396.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k8 a "admin@afldb.com" top 506.3 bottom 521.3 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)
  - COVERED /records/most-games 390 rev k9 a "About this data →" top 381.5 bottom 396.5 (15 px) vis 0 ring 6 under aside.consent-banner(fixed)

### Admin 390, firefox (base run earlier, data grew between runs) (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 134/134 | 0 -> 1 | 0 -> 1 | 0 -> 0 | 1 -> 1 |
| 390 rev | 134/134 | 0 -> 0 | 1 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 268/268 | 0 -> 1 | 1 -> 1 | 0 -> 0 | 1 -> 1 |
- Route x width cells that rise: /admin 390 covered 0 -> 1
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0
  - COVERED /admin 390 fwd k9 div "2026-12-23 12:18 admin.login pro" top 683.1 bottom 1230.1 (547 px) vis 0 ring 0 under nav.tab-bar(fixed)

### Admin 390, firefox, base re-run on the same data (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 134/134 | 1 -> 1 | 1 -> 1 | 0 -> 0 | 1 -> 1 |
| 390 rev | 134/134 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 268/268 | 1 -> 1 | 1 -> 1 | 0 -> 0 | 1 -> 1 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0
  - COVERED /admin 390 fwd k9 div "2026-12-23 12:18 admin.login pro" top 683.1 bottom 1230.1 (547 px) vis 0 ring 0 under nav.tab-bar(fixed)

### stats-desk, consent declined, 390/1440, chromium (chromium 151.0.7922.34; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 515/515 | 0 -> 0 | 23 -> 3 | 0 -> 0 | 2 -> 2 |
| 390 rev | 515/515 | 0 -> 0 | 2 -> 2 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 529/529 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 2 -> 2 |
| 1440 rev | 529/529 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 2088/2088 | 0 -> 0 | 25 -> 5 | 0 -> 0 | 4 -> 4 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 7 -> 0
  - part /matches/16623 390 fwd k15 div "PLAYER G B K HB D M T HO BV Nick" top -1.4 bottom 860.6 (862 px) vis 0.75 ring 0 under nav.ds-sd-tabs(fixed)
  - part /matches/16623 390 fwd k41 div "PLAYER G B K HB D M T HO BV Karl" top -1.1 bottom 860.9 (862 px) vis 0.75 ring 0 under nav.ds-sd-tabs(fixed)
  - part /matches/16623 390 rev k30 div "PLAYER G B K HB D M T HO BV Karl" top -1.1 bottom 860.9 (862 px) vis 0.75 ring 0 under nav.ds-sd-tabs(fixed)
  - part /matches/16623 390 rev k56 div "PLAYER G B K HB D M T HO BV Nick" top -1.4 bottom 860.6 (862 px) vis 0.75 ring 0 under nav.ds-sd-tabs(fixed)
  - part /players/scott-pendlebury-11797 390 fwd k12 div "SEASON CLUB GM W–L–D 2026 Collin" top -0.9 bottom 789.1 (790 px) vis 1 ring 3 under nav.ds-sd-tabs(fixed)

### stats-desk, consent declined, 390/1440, firefox (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 515/515 | 0 -> 0 | 10 -> 0 | 0 -> 0 | 2 -> 2 |
| 390 rev | 515/515 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 5 -> 5 |
| 1440 fwd | 529/529 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 5 -> 5 |
| 1440 rev | 529/529 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 2088/2088 | 0 -> 0 | 10 -> 0 | 0 -> 0 | 12 -> 12 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 7 -> 0

### footy-record, consent declined, 390/1440, chromium (chromium 151.0.7922.34; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 509/509 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 2 -> 2 |
| 390 rev | 509/509 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 2 -> 2 |
| 1440 rev | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 2064/2064 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 4 -> 4 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0

### footy-record, consent declined, 390/1440, firefox (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 509/509 | 0 -> 0 | 1 -> 1 | 0 -> 0 | 13 -> 13 |
| 390 rev | 509/509 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 8 -> 8 |
| 1440 fwd | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 9 -> 9 |
| 1440 rev | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 4 -> 4 |
| total | 2064/2064 | 0 -> 0 | 1 -> 1 | 0 -> 0 | 34 -> 34 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0
  - part /clubs/footscray 390 fwd k59 div "Western Bulldogs’s five largest " top 708.9 bottom 973.1 (264 px) vis 0.25 ring 1 under th(sticky)

### club-archive, consent declined, 390/1440, chromium (chromium 151.0.7922.34; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 507/507 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 2 -> 2 |
| 390 rev | 507/507 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 1 -> 1 |
| 1440 fwd | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 3 -> 3 |
| 1440 rev | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 2060/2060 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 6 -> 6 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0

### club-archive, consent declined, 390/1440, firefox (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 390 fwd | 507/507 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 9 -> 10 |
| 390 rev | 507/507 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 7 -> 7 |
| 1440 fwd | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 11 -> 11 |
| 1440 rev | 523/523 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 6 -> 6 |
| total | 2060/2060 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 33 -> 34 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0

# Intermediate: A4 only (f5 e599a6c1) vs base, Classic

### Classic f5, consent declined, chromium (chromium 151.0.7922.34; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 511/511 | 1 -> 0 | 57 -> 0 | 12 -> 0 | 11 -> 1 |
| 320 rev | 511/511 | 0 -> 0 | 0 -> 0 | 5 -> 0 | 1 -> 0 |
| 390 fwd | 511/511 | 3 -> 0 | 51 -> 0 | 15 -> 0 | 11 -> 0 |
| 390 rev | 511/511 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 1 -> 1 |
| 1024 fwd | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1024 rev | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 rev | 519/519 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 4120/4120 | 4 -> 0 | 108 -> 0 | 32 -> 0 | 24 -> 2 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 4 -> 0

### Classic f5, banner unanswered, chromium (chromium 151.0.7922.34; consent none; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 517/517 | 227 -> 5 | 279 -> 5 | 12 -> 0 | 11 -> 1 |
| 320 rev | 517/517 | 18 -> 18 | 18 -> 18 | 5 -> 0 | 1 -> 0 |
| 390 fwd | 517/517 | 197 -> 5 | 254 -> 5 | 15 -> 0 | 11 -> 0 |
| 390 rev | 517/517 | 18 -> 18 | 18 -> 18 | 0 -> 0 | 1 -> 1 |
| 1024 fwd | 525/525 | 97 -> 2 | 114 -> 2 | 0 -> 0 | 0 -> 0 |
| 1024 rev | 525/525 | 9 -> 9 | 9 -> 9 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 525/525 | 95 -> 2 | 111 -> 2 | 0 -> 0 | 0 -> 0 |
| 1440 rev | 525/525 | 9 -> 9 | 9 -> 9 | 0 -> 0 | 0 -> 0 |
| total | 4168/4168 | 670 -> 68 | 812 -> 68 | 32 -> 0 | 24 -> 2 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 57 -> 0

### Classic f5, consent declined, firefox (firefox 153.0; consent declined; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 508/508 | 1 -> 0 | 22 -> 1 | 10 -> 0 | 13 -> 5 |
| 320 rev | 476/476 | 0 -> 0 | 7 -> 0 | 4 -> 0 | 1 -> 0 |
| 390 fwd | 508/508 | 0 -> 0 | 16 -> 2 | 16 -> 0 | 12 -> 4 |
| 390 rev | 476/476 | 0 -> 0 | 8 -> 1 | 1 -> 0 | 0 -> 0 |
| 1024 fwd | 506/506 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 8 -> 8 |
| 1024 rev | 488/488 | 0 -> 0 | 9 -> 0 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 506/506 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 6 -> 6 |
| 1440 rev | 488/488 | 0 -> 0 | 9 -> 0 | 0 -> 0 | 0 -> 0 |
| total | 3956/3956 | 1 -> 0 | 71 -> 4 | 31 -> 0 | 40 -> 23 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 0 -> 0

### Classic f5, banner unanswered, firefox (firefox 153.0; consent none; probe a4-sidecell; errors 0)
| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |
|---|---|---|---|---|---|
| 320 fwd | 514/514 | 226 -> 9 | 263 -> 11 | 10 -> 0 | 13 -> 6 |
| 320 rev | 479/479 | 16 -> 16 | 23 -> 16 | 4 -> 0 | 1 -> 0 |
| 390 fwd | 514/514 | 195 -> 9 | 248 -> 11 | 16 -> 0 | 12 -> 5 |
| 390 rev | 479/479 | 16 -> 16 | 24 -> 17 | 1 -> 0 | 0 -> 0 |
| 1024 fwd | 512/512 | 93 -> 2 | 110 -> 2 | 0 -> 0 | 8 -> 0 |
| 1024 rev | 491/491 | 8 -> 8 | 17 -> 8 | 0 -> 0 | 0 -> 0 |
| 1440 fwd | 512/512 | 91 -> 2 | 107 -> 2 | 0 -> 0 | 6 -> 0 |
| 1440 rev | 491/491 | 8 -> 8 | 17 -> 8 | 0 -> 0 | 0 -> 0 |
| total | 3992/3992 | 653 -> 70 | 809 -> 75 | 31 -> 0 | 40 -> 11 |
- Route x width cells that rise: none
- Pinned-cell (left-only sticky) steps wholly or partly under chrome: 54 -> 0
