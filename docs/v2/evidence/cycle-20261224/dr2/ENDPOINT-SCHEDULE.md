# D-R2 endpoint schedule: earliest realistic qualification per path (c24, stream K, input to stream R, 24 Dec 2026)

**Facts and dependencies only. No owner decision is recorded and no date is promised.**
- "Earliest" is the date that the dependencies alone allow, if every owner action happens on the first possible day. It adds
  no arbitrary delay.
- "Realistic" adds only documented waits: provider review times as published, business days, public holidays in Victoria,
  and the one-night minimum of Q7.
- Owner availability over 25 Dec–4 Jan is **not known** and is not assumed. Every row moves one-for-one with the day the owner
  does the gating step.
- The owner has not accepted the backup-independence risk, has not authorised a purchase, and has said the release need not be
  before January (owner §9). Nothing here weakens a qualification condition.

**Calendar** (Victoria, 2026–27):
- **Thu 24 Dec**: a business day.
- **Holidays**: Fri 25 Dec (Christmas Day), Sat 26 Dec, **Mon 28 Dec** (Boxing Day additional day), Fri 1 Jan 2027.
- **Business days after Christmas**: Tue 29, Wed 30 and Thu 31 Dec, then Mon 4 Jan.

## 1. Steps every independent path shares (in order)

| # | Step | Who | Duration | Depends on |
|---|---|---|---|---|
| S0 | This branch reviewed and merged to `main` (receipt check, kit rev 2, harnesses), giving `MREV` | coordinator / owner | this cycle | review. **Needed only if the owner adopts the kit**; F-B1 is already on `main` |
| S1 | OD-1 / D-R2: provider and plan chosen; purchase authorised | owner | — | — |
| S2 | the Q2 basis settled: a W1 reply in hand, or (Vultr Cloud Compute only) the owner's written decision that [V13] plus the API label suffice; not needed for bare metal | owner (+ provider reply) | 0 days to the provider's reply time | S1 |
| S3 | account created (WebAuthn/TOTP, no API key), new relay credential | owner | < 1 h, plus any account review | S1 |
| S4 | M built: ENDPOINT-RUNBOOK M-0 to M-11, runbook A §2–§11 | owner | 2–3 h attended | S2, S3, `MREV` |
| S5 | **production sitting**: OWNER-PROCEDURE Phases 0–3, M-12 (key line), CHECKLIST B7 (firewall) | owner; production change | one attended sitting | S4 (M's key and address) |
| S6 | M-13 crontab, revised M-14 | owner | 15 min | S5 |
| S7 | **the first scheduled 03:10 night** | cron | one night | S6 before 03:10 |
| S8 | next morning: M-15 (verifier role, R8 owner checks, §3a `q-candidate` exit 3 twice), 06:30 `RECEIPT-CHECK OK`, one manual restore check | owner | 1–2 h | S7 |
| S9 | qualification record, **second reader**, pin `QREV`, R8 §A blocks | owner + second reader | same day if the reader is available | S8 |

**Critical path:** S1 → S2 → S4 → **S5 (production contact, owner only)** → S7 (a night) → S9 (the second reader). S5 cannot
happen in this cycle. Phase 4 comes before G0 acceptance, which is outside these dates (ENDPOINT-RUNBOOK §0).

## 2. Earliest qualification per path

**Read this first (review RK L-2).** There is **no date until the owner decides OD-1/D-R2 and the Q2 basis**. Every path is then
qualified, at the earliest, the morning after the owner's build-and-sitting day. "Fri 25 Dec" below is a theoretical floor
only: it would need all of the following on Thu 24 Dec:
- this branch merged;
- the owner's choice, and a purchase the owner has not authorised;
- the account and the 2–3 hour build;
- a production sitting;
- for A2 and B, a same-day provider reply;
- then a second reader on Christmas morning.

It should not be quoted without these conditions.

| Path | Gating waits beyond §1 | Earliest qualified (S9) | Realistic | What would move it |
|---|---|---|---|---|
| **A1** Vultr `vc2-1c-1gb` Melbourne, Q2 on the published wording (owner decision instead of W1) | none documented. Vultr documents no outbound-22 block for new accounts (W4 unasked) | **Fri 25 Dec 2026**: S1–S6 on Thu 24 Dec, night 03:10 Fri 25 Dec, S8–S9 that morning | **the morning after the day the owner does S4+S5 together**. If S4+S5 happen on Tue 29 Dec, qualified Wed 30 Dec | the owner's day for S5; any undocumented Vultr account check |
| **A2** Vultr `vc2-1c-1gb` with a W1 reply | Vultr's reply time (not published; tickets over Christmas) | Fri 25 Dec (a same-day reply) | the morning after (reply day, or the owner's S5 day if later). For example, reply Tue 29 Dec, S4+S5 Tue 29, qualified **Wed 30 Dec** | the reply time; a "no" ends A2 |
| **A-BM** Vultr Bare Metal `vbm-6c-32gb` Melbourne | provisioning (minutes to hours; not measured) | Fri 25 Dec | as A1 | the purchase decision (≈ AUD 313.70 a month) |
| **B** Linode `g6-nanode-1` `au-mel` | **W1 reply required**; a possible mail-port unblock ticket (W7, unofficial report) | Fri 25 Dec (a same-day reply) | the morning after the reply day or the S5 day, whichever is later. Typically **Wed 30 Dec or later**; plus one support round-trip if 587/465/2525 are blocked | the reply time; a "no" ends B |
| **B-BL** BinaryLane Melbourne | **W1 reply (business days)** and **Port Blocking until the account review: "typically completed within 24–48 hours on business days"** [S8] | **Wed 30 Dec 2026**: account Thu 24 Dec, review complete by Tue 29 Dec (24 business hours, counting 24 Dec and 29 Dec), W1 reply by Tue 29 Dec, S4+S5 Tue 29, night 03:10 Wed 30 Dec | **Thu 31 Dec – Tue 5 Jan 2027**: a 48 business-hour review ends Wed 30 Dec (night Thu 31 Dec); any slip passes the 1 Jan holiday into Mon 4 Jan (night Tue 5 Jan) | the review and the reply, both business-day bound |
| **C** streamanator secondary copy | — | **never qualifies** (Q1–Q4 fail; the G0 wrapper refuses it) | runs today. **P-C1 (the F-B1 script) should be installed before the Phase 3 night**, when B5a switches its source to the 0750 published directory. P-C2's weekly restore check, if approved, first runs on the Sunday after approval (earliest **Sun 27 Dec 05:40**) | owner approval of P-C1 to P-C4 |

### Notes for stream R

- **Q7 needs a genuine 03:10 night after S6.** A manual run never counts. The earliest qualified date is always one morning
  after the production sitting S5.
- **streamanator's auto-reboot** (unattended upgrades at 03:00 AEDT, possible again on 25 Dec) does not touch M, which is a
  separate host. It can cost streamanator's own 03:10 pull (path C); the catch-up check alarms on that.
- **M-6 on M** keeps automatic reboots off and moves the apt timers out of 02:30–04:00, so a kernel update cannot cost M's
  first night.
- **The second reader (S9)** must be available. If S9 slips, the qualification date slips with it, while the night's
  evidence stays valid.
- If the owner adopts the kit, **S0 must be merged before S4**, because `MREV` must contain it. If the owner declines the kit,
  S4 can use the current `main` (F-B1 is already merged). L-6 and L-7 then stay open for M.
