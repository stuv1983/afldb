# Importer A/B fingerprints: imports/dev

Per table: EQUAL when the order-independent content digest (timestamps as NULL-ness) and the row count match. Digests stay on the host.

- rep 1 unbridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (19319); data_overrides EQUAL (147); data_issues EQUAL (3586); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (132); import_rejections EQUAL (681)
- rep 1 repeat, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (19319); data_overrides EQUAL (147); data_issues EQUAL (3586); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (133); import_rejections EQUAL (681)
- rep 1 bridged, O vs M: players EQUAL (13365); draft_persons EQUAL (5057); draft_picks EQUAL (6810); external_identities EQUAL (19319); data_overrides EQUAL (147); data_issues EQUAL (3586); sources EQUAL (14); clubs EQUAL (24); import_batches EQUAL (134); import_rejections EQUAL (681)

## Idempotency: the repeated unbridged import changes nothing (unbridged vs repeat, same variant)

- O rep 1: changed: draft_picks (6810 -> 6810), import_batches (132 -> 133)
- M rep 1: changed: draft_picks (6810 -> 6810), import_batches (132 -> 133)

## Across reps: the same variant and step gives the same content (determinism)

