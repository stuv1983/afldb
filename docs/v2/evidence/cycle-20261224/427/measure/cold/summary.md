# Writer A/B summary: measure/cold

## state `committed`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; planned O `Hash Join(Right Anti)`, M `Hash Join(Anti)`; setup {"state":"committed","backlogStats":"f","unlinked":3519}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 3 | 3 | 5034 (4160-5165) | 1.19 | 2694560 | Hash Join(Anti) | 3519 | 1 | 5.26 |
| M pass2 | 3 | 3 | 4993 (4207-5090) | 1.06 | 2698340 | Hash Join(Anti) | 3519 | 1 | 5.08 |
| O pass1 | 3 | 3 | 5000 (4955-5015) | 1.23 | 2697937 | Hash Join(Right Anti) | 3519 | - | 5.14 |
| O pass2 | 3 | 3 | 4858 (4829-4957) | 1.13 | 2706331 | Hash Join(Right Anti) | 3519 | - | 4.96 |

## state `stale`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; planned O `Hash Join(Right Anti)`, M `Nested Loop(Anti)`; setup {"state":"stale","backlogStats":"f","unlinked":3519}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 3 | 3 | 3673 (3540-3687) | 1.10 | 2694429 | Nested Loop(Anti) | 3519 | 1 | 9.11 |
| M pass2 | 3 | 3 | 3583 (3539-3701) | 1.03 | 2694691 | Nested Loop(Anti) | 3519 | 1 | 8.62 |
| O pass1 | 2 | 2 | 3596 (3529-3664) | 1.19 | 2697701 | Hash Join(Right Anti) | 3519 | - | 7.46 |
| O pass2 | 2 | 2 | 3572 (3521-3623) | 1.13 | 2704837 | Hash Join(Right Anti) | 3519 | - | 7.300000000000001 |

