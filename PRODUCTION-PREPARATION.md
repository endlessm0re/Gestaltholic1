# Production preparation for 6032a75

Apply on release/production-preparation, starting from a clean checkout. No migration,
deployment, configuration activation or secret update is included.

Run npm run preflight with Node 24. It checks configuration, builds, tests, validates
the existing policy hashes, checks Google settings against an offline fixture and
rehearses database and booking operations in memory. The rehearsal repeats a subset
of the tests. A passing result does not establish live readiness.

Run node scripts/compare-policies.mjs ../Gestaltholic-Policy-Comparison.html to export
the three sets of policy sections. The review preview changes section 2 for both
documents. Compare each language to the actual approved text. Preserve draft history
when adding final snapshots. Check the draft-only sentence in the terms, references
to planned services, pending provider/location checks and backup retention language.
The public and Google review digests cover prelaunch.js. Re-review affected content
before recording new digests. Do not simply rename the drafts or disable failing tests.

The current production config selects the admin calendar. It keeps customer bookings,
email login, delivery and news closed. The new build checks pin production resources,
Access identity settings, asset routing and cron. Review intentional target changes
in scripts/production-targets.mjs. Direct dashboard and Wrangler edits bypass npm checks.

The date, time and calendar return link in admin messages are staging-only. The
booking privacy snapshot describes generic notices. Decide the final wording and
behavior together before carrying any staging convenience into production.

Before a separate release, check the live Worker version, schema and bindings,
restore rehearsal, role separation, retention procedures, reminder inbox results
and signed webhook handling. Keep the optional news setup separate. Prepare a
booking-only candidate before adding delivery. Review the automatic deployment
settings before merging. Worker rollback cannot undo records or sent mail.

## Version C review record

The project owner contact reported lawyer approval of C. The exact preview sections
from 6032a75 are preserved in review/version-c.json. This file is outside the public
site. It is a record of the selected wording, not a runtime switch or certification.
C describes booking and notifications as disabled. It retains the draft terms
sentence and pending provider, retention and processing statements. Reconcile these
with the actual release before issuing new versions. Preserve this copy unchanged.
