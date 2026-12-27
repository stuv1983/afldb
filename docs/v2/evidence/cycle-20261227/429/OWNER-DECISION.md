# ISSUE-429: owner decision, 27 December 2026 (Melbourne)

From section 16 of the owner's instruction for cycle c1227, verbatim:

> I approve the following operational behaviour:
>
> ISSUE-429:
>
> - Keep genuinely ambiguous same-home results unlinked.
> - Continue linking opposite-home results only where the existing verified identity rules establish a unique match.
> - Never guess between unresolved competing fixtures.
>
> Record these decisions separately with the current date.
> Verify the implementation and regression coverage match them.
> Keep the outstanding production deployment obligations visible.

This answers the two questions left open on 26 December 2026. It changes no rule in the code.

## Does the code do this?

Rule table: `../../cycle-20261226/429/README.md`. Code: `resolveBinding` and `fixtureIdentityEvidence` in
`src/lib/fixtures/played.ts`. Tests: `tests/public-fixtures.test.ts` unless named.

| Decision | Code | Test |
|---|---|---|
| Ambiguous same-home results stay unlinked | Row 10, `meetings_not_distinguished` | "two meetings that exchanged round and date: a result with no id is linked to neither, and both stay visible"; "real same-home pair…" (2023, 2024, 2026); `tests/integration/admin-fixtures.test.ts` "two entries with one home side…" |
| Opposite-home results link only on a unique match | Rows 2 and 11, after rows 3 to 10 have all failed to object | "opposite home sides tell the two meetings apart unless they change too: current rows link, exchanged rows do not" |
| Never guess between competing fixtures | Rows 5 and 8, `several_candidates`, `competing_fixtures` | "every stored state of two meetings…" (3,840 states: the same answer in every order, no result on two fixtures) |

**Limit the owner should know.** "Unique" means unique among what AFLDB has stored. A result without a provider id can still be linked
to the wrong game when its own meeting is not stored as a scheduled fixture, or changed its home side and the stored row is out of date
(limits 1 and 2 of the rule table). Results from the AFL API settle carry ids and are not affected.

## Still owed in production

Nothing here is deployed to production. A production release must carry PRs #142, #145, #149, #151, #156 and #157, and this cycle's change,
**before the first 2027 fixture settle there**. This decision does not authorise that release.
