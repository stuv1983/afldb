# Writer A/B summary: measure/dev

## state `committed`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 3519 open 3519; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 3519 open 3519; planned O `Hash Join(Anti)`, M `Hash Join(Anti)`; setup {"state":"committed","backlogStats":"f","unlinked":3519}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 5 | 5 | 321 (294-340) | 1.01 | 76479 | Hash Join(Anti) | 3519 | 1 | 7.49 |
| M pass2 | 5 | 5 | 299 (290-311) | 1.04 | 81865 | Hash Join(Anti) | 3519 | 1 | 7.49 |
| O pass1 | 5 | 5 | 313 (295-336) | 1.08 | 76479 | Hash Join(Anti) | 3519 | - | 7.57 |
| O pass2 | 5 | 5 | 296 (283-306) | 1.05 | 81865 | Hash Join(Anti) | 3519 | - | 7.57 |

## state `dev`

Equivalence (plain writer, own copy): **EQUAL**; O {"opened":0,"refreshed":0,"resolved":0,"superseded":0} rows 0 open 0; M {"opened":0,"refreshed":0,"resolved":0,"superseded":0} rows 0 open 0; planned O `Nested Loop(Anti)`, M `Nested Loop(Anti)`; setup {"state":"dev","backlogStats":"f"}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 5 | 5 | 0 (0-0) | 1.01 | 15 | Nested Loop(Anti) | 0 | 0 | 7.69 |
| M pass2 | 5 | 5 | 0 (0-0) | 1.00 | 15 | Nested Loop(Anti) | 0 | 0 | 7.69 |
| O pass1 | 5 | 5 | 0 (0-0) | 1.06 | 15 | Nested Loop(Anti) | 0 | - | 7.55 |
| O pass2 | 5 | 5 | 0 (0-0) | 1.05 | 15 | Nested Loop(Anti) | 0 | - | 7.55 |

## state `forced`

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 5 | 5 | 302 (292-2159) | 1.10 | 74400 | Nested Loop(Anti) | 3519 | 1 | 8.91 |
| M pass2 | 5 | 5 | 465 (295-2620) | 1.11 | 74713 | Nested Loop(Anti) | 3519 | 1 | 8.91 |
| O pass1 | 5 | 0 | - | - | - | Nested Loop(Anti) | - |  | 7.51 |
| O pass2 | 5 | 0 | - | - | - | Nested Loop(Anti) | - |  | 7.51 |

- O pass1: 5 not completed: canceling statement due to statement timeout after cap

## state `stale`

Equivalence (plain writer, own copy): **DIFFER**; O {"failed":"canceling statement due to statement timeout"} rows undefined open undefined; M {"opened":3519,"refreshed":0,"resolved":0,"superseded":0} rows 3519 open 3519; planned O `undefined`, M `Nested Loop(Anti)`; setup {"state":"stale","backlogStats":"f","unlinked":3519}

| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |
|---|---|---|---|---|---|---|---|---|---|
| M pass1 | 5 | 5 | 289 (243-294) | 1.04 | 74400 | Nested Loop(Anti) | 3519 | 1 | 6.44 |
| M pass2 | 5 | 5 | 277 (240-282) | 0.98 | 74713 | Nested Loop(Anti) | 3519 | 1 | 6.44 |
| O pass1 | 5 | 0 | - | - | - | Nested Loop(Anti) | - |  | 6.54 |
| O pass2 | 5 | 0 | - | - | - | Nested Loop(Anti) | - |  | 5.46 |

- O pass1: 5 not completed: canceling statement due to statement timeout after cap
- O pass2: 5 not completed: canceling statement due to statement timeout after cap

