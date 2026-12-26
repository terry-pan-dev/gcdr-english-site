# Registration decisions

The preview uses fictional data. Require a photo from the main overnight applicant only. Accompanying guests do not need photos. Keep registration photos separate from publication consent.

Before implementing uploads or connecting Google services, remind Joel and confirm together which account and Drive folder will own the photos, who can access them, when to delete them, and which accounts will own the Sheet, deploy Apps Script and send email. These decisions are still open.

## Before deployment

Review these decisions with Joel and the organiser before enabling live registrations.

- Confirm the arrival time for packing dinner. The preview counts an arrival strictly after 11 am Brisbane time when dinner is requested on arrival day. Confirm what happens exactly at the cutoff.
- Confirm whether late requests and increases need manual approval or automatic confirmation. Confirm the handling of reductions and cancellations separately. The preview assumes immediate reductions and cancellations. Notify the organiser of day visitor cancellations and volunteer lunch additions or cancellations only for affected dates from noon Brisbane time the previous day, based on the change in confirmed portions including guests.
- Test the actual account’s email quota against a busy day, including notifications and retries. Review the Traditional Chinese copy with a fluent reader.
- The local volunteer preview uses first and last name with no code or email. Use fictional names. Matching names share a schedule until the server restarts. Before deployment decide how to distinguish duplicate names and verify new devices, for example with organiser approval.
- Day visitors may opt in to remember name and email. Group size is the same for every date. Decide on repeat registrations using the same email before connecting live submissions.
- When dinner is requested without an arrival time, count the dinner and flag the arrival time for the organiser to confirm. Review this handling with the organiser.

## Proposed live workbook upgrades and history

These are design notes for the future Google Sheets integration. The temporary local workbook has no live migration or archiving service.

- Keep a schema version and stable record IDs. Map columns by unique keys, validate headers and relationships, and fail visibly on unexpected changes. Never infer identity from the row number or a person's name.
- Rehearse each upgrade against a restricted copy. Record a backup and prevent simultaneous writes during the change. Prefer adding columns with safe defaults. Preserve unknown columns. Convert old fields in stages and keep the original data until verification.
- Run an upgrade only for its expected source version. Reapply validations and protections. Compare record IDs and counts, check guest and booking links, and reconcile pending, confirmed, breakfast and packed meal totals across affected dates. Record the new version only after checks pass. Restore the backup before resuming writes if checks fail.
- Show current and upcoming dates by default. Provide past events through a history filter and keep unresolved decisions and correspondence visible. Never discard a stay or recurring plan merely because its start date has passed. Preserve earlier exceptions when a volunteer changes future lunches. Keep a separate dated kitchen snapshot if reporting must reproduce earlier totals after changes to repeating plans.
- Agree retention and access for photos, health notes, emergency contacts and backup copies separately from aggregate meal counts. Avoid building an attendance history. Do not enable automatic deletion without an agreed policy.

### Overnight privacy in the connected preview

Organiser notes are for logistics only. Keep health and contact details out of notes. Notes remain in the in-memory organiser view and are excluded from the workbook and applicant responses. Use fictional data only.

Settings defaults to 90 days after the later of retreat end or departure. On access, the simulated clock determines when to clear the health response, applicant email, phone and address, emergency contact fields and photo reference. Names, notes and other answers remain. The sample clock stays on 5 December 2026 outside tests.

Before launch agree on ownership of Drive files, access, retention exceptions and disposal of originals, copies, exports and backups. A live deployment needs scheduled cleanup and access controls.

## Sending account and organiser access

Authorised volunteer reviewers may approve overnight applications through their own logins. Keep spreadsheet access, settings and export permission separate from review permission. The local preview has no access controls and is for fictional data only. Before deployment enforce permissions in the backend, including download routes. Use a single verified GCDR sender for all reviewers and confirm the monitored reply address separately.

The local Settings check defaults to disconnected. For an authorised SES test only, set GCDR_TEST_SES_PROFILE and GCDR_TEST_SES_REGION on the preview server with the AWS CLI installed. The check reads that account and region's sending quota without sending mail. No production provider has been selected.
