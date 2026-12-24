# Writer A/B summary: measure/base

## state `committed`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; planned O `Hash Join(Right Anti)`, M `Hash Join(Anti)`; setup {"state":"committed","backlogStats":"f","unlinked":3519}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 7 | 7 | 6427 (5812-6569) | 1.60 | 2694929 | Hash Join(Anti) | 3519 | 1 | 14.53 |
| M pass2 | 7 | 7 | 6095 (5441-6730) | 1.29 | 2698340 | Hash Join(Anti) | 3519 | 1 | 14.42 |
| O pass1 | 7 | 7 | 6529 (5308-6891) | 1.25 | 2698306 | Hash Join(Right Anti) | 3519 | - | 14.67 |
| O pass2 | 7 | 7 | 6125 (5217-7090) | 1.50 | 2706331 | Hash Join(Right Anti) | 3519 | - | 14.67 |

## state `forced`

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 7 | 7 | 3903 (3750-4724) | 1.12 | 2694798 | Nested Loop(Anti) | 3519 | 1 | 8.74 |
| M pass2 | 7 | 7 | 3826 (3700-4768) | 1.10 | 2694691 | Nested Loop(Anti) | 3519 | 1 | 8.74 |
| O pass1 | 7 | 0 | - | - | - | Nested Loop(Anti) | - |  | 11.89 |
| O pass2 | 7 | 0 | - | - | - | Nested Loop(Anti) | - |  | 11.89 |

- O pass1: 7 not completed: canceling statement due to statement timeout after cap

## state `rerun`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":0,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; M {"opened":0,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; planned O `Hash Join(Right Anti)`, M `Nested Loop(Anti)`; setup {"state":"rerun","backlogStats":"f","unlinked":3519,"first":{"opened":3519,"refreshed":0,"resolved":0,"superseded":0}}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 7 | 7 | 9438 (9221-9726) | 1.08 | 2673541 | Nested Loop(Anti) | 3519 | 1 | 6.08 |
| M pass2 | 7 | 7 | 9265 (9018-10134) | 1.05 | 2673541 | Nested Loop(Anti) | 3519 | 1 | 6.09 |
| O pass1 | 7 | 7 | 9360 (9110-9715) | 1.13 | 2673541 | Hash Join(Right Anti) | 3519 | - | 5.92 |
| O pass2 | 7 | 7 | 9156 (8971-9708) | 1.11 | 2673541 | Hash Join(Right Anti) | 3519 | - | 5.95 |

## state `scale4`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 21111 open 3519; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 21111 open 3519; planned O `Hash Join(Right Anti)`, M `Nested Loop(Anti)`; setup {"state":"scale4","backlogStats":"f","unlinked":3519,"extraHistory":14076}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 7 | 7 | 17301 (16553-18724) | 1.13 | 3303196 | Nested Loop(Anti) | 3519 | 1 | 8.31 |
| M pass2 | 7 | 7 | 17319 (16697-18752) | 1.04 | 3304352 | Nested Loop(Anti) | 3519 | 1 | 8.48 |
| O pass1 | 7 | 7 | 17091 (16114-19810) | 1.15 | 3306489 | Hash Join(Right Anti) | 3519 | - | 8.13 |
| O pass2 | 7 | 7 | 16847 (15636-21007) | 1.17 | 3307488 | Hash Join(Right Anti) | 3519 | - | 7.98 |

## state `stale`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 7035 open 3519; planned O `Hash Join(Right Anti)`, M `Nested Loop(Anti)`; setup {"state":"stale","backlogStats":"f","unlinked":3519}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 7 | 7 | 3865 (3691-3904) | 1.15 | 2694798 | Nested Loop(Anti) | 3519 | 1 | 8.04 |
| M pass2 | 7 | 7 | 3745 (3626-4003) | 1.05 | 2694691 | Nested Loop(Anti) | 3519 | 1 | 7.88 |
| O pass1 | 7 | 7 | 3729 (3641-3987) | 1.18 | 2698070 | Hash Join(Right Anti) | 3519 | - | 7.98 |
| O pass2 | 7 | 7 | 3849 (3658-3949) | 1.09 | 2704837 | Hash Join(Right Anti) | 3519 | - | 8.22 |

## state `stale_acc`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":2821,"refreshed":277,"resolved":0,"superseded":0} rows 7441 open 3098; M {"opened":2821,"refreshed":277,"resolved":0,"superseded":0} rows 7441 open 3098; planned O `Hash Join(Right Anti)`, M `Nested Loop(Anti)`; setup {"state":"stale_acc","backlogStats":"f","unlinked":3519,"acceptances":{"same":500,"changed":327,"open":277}}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 7 | 7 | 5223 (5043-5286) | 1.15 | 2699979 | Nested Loop(Anti) | 3519 | 1 | 6.47 |
| M pass2 | 7 | 7 | 5159 (5015-5302) | 1.03 | 2700719 | Nested Loop(Anti) | 3519 | 1 | 6.29 |
| O pass1 | 7 | 7 | 4719 (4633-4860) | 1.16 | 2701629 | Hash Join(Right Anti) | 3519 | - | 6.73 |
| O pass2 | 7 | 7 | 4760 (4634-4977) | 1.08 | 2702366 | Hash Join(Right Anti) | 3519 | - | 6.63 |

