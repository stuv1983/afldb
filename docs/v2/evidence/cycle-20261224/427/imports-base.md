# Importer A/B fingerprints: imports/base

Per table: EQUAL when the order-independent content digest (timestamps as NULL-ness) and the row count match. Digests stay on the host.

- rep 1 unbridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (28); import_rejections EQUAL (497)
- rep 1 repeat, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (29); import_rejections EQUAL (497)
- rep 1 bridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (30); import_rejections EQUAL (497)
- rep 2 unbridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (28); import_rejections EQUAL (497)
- rep 2 repeat, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (29); import_rejections EQUAL (497)
- rep 2 bridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (30); import_rejections EQUAL (497)
- rep 3 unbridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (28); import_rejections EQUAL (497)
- rep 3 repeat, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (29); import_rejections EQUAL (497)
- rep 3 bridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (18424); data_overrides EQUAL (0); data_issues DIFFER (7039); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (30); import_rejections EQUAL (497)

## Idempotency: the repeated unbridged import changes nothing (unbridged vs repeat, same variant)

- O rep 1: changed: draft_picks (6810 -> 6810), import_batches (28 -> 29)
- M rep 1: changed: draft_picks (6810 -> 6810), import_batches (28 -> 29)
- O rep 2: changed: draft_picks (6810 -> 6810), import_batches (28 -> 29)
- M rep 2: changed: draft_picks (6810 -> 6810), import_batches (28 -> 29)
- O rep 3: changed: draft_picks (6810 -> 6810), import_batches (28 -> 29)
- M rep 3: changed: draft_picks (6810 -> 6810), import_batches (28 -> 29)

## Across reps: the same variant and step gives the same content (determinism)

- O unbridged: identical across 3 reps
- O repeat: identical across 3 reps
- O bridged: identical across 3 reps
- M unbridged: identical across 3 reps
- M repeat: identical across 3 reps
- M bridged: identical across 3 reps
