# Review before publication

Keep raw operational records and draft publication text outside the checkout in a restricted directory. Use synthetic examples in tests and retain only approved summaries in the repository.

Check the full fetched base and reviewed tip with the exact proposed title and body in a private UTF-8 file. Run the command from the reviewed checkout.

    node tools/dev/publication.mjs BASE_SHA TIP_SHA PROPOSAL_FILE

Require exit zero before push and before opening or updating the proposal. Check again whenever the tip, base or text changes. Exit one reports categories without reproducing matches. Exit two means the check could not finish. Stop on either. The command checks the specified range and proposal. Repeat for each proposed branch. Check tag annotations separately.

The identity hook covers author and committer information. The evidence checker targets known value patterns. A procedure can reveal where access is kept without containing a credential. Review operational context manually, including images, tables, diagrams and relationships spread across lines. The command runs locally and cannot enforce checks on a different client or an edited web description.
