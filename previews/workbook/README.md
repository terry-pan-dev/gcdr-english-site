# Connected registration preview

Run from the project root in WSL. The organiser and sample forms share one temporary set of records. Use only fictional names, contact details, health notes and photos. Closing the server clears the records and invalidates management links and workbook revisions.

    PYTHONPATH=/tmp/gcdr-xlsx PORT=8770 node previews/run.mjs

Open http://localhost:8770/registration/ for the organiser. Public previews are at /retreat/, /lunch/ and /volunteer/. The gear controls retention. Edit a day visitor’s confirmed lunches in People. Review pending portions through Kitchen.

The gear links to /spreadsheet.xlsx, a snapshot of fictional records generated with openpyxl. Install the optional dependency with the command below. No spreadsheet editor or layout page is served. The live Google spreadsheet has yet to be created.

The server reads src/data/events.ts at startup using Node 22.14 or newer. Rebuild and restart after changing events. All scheduled events are highlighted. Set registration.lunch or registration.overnight on the event to include it in the respective preview form. There is no opening date. The organiser also lists multi-day retreats for planning. Its test clock is 5 December 2026.

Settings and sample changes last until restart. Approval mode governs new late day visitor portions. Existing pending requests stay pending. The packing time is exclusive. Overnight counts include approved guests and volunteers for each night before departure, excluding volunteers’ dates away. A volunteer still receives selected meals on departure day. Bulk decisions reset email status when a decision changes. No messages leave the preview.

## Archived editor instructions

Open http://localhost:8770/workbook/ and http://localhost:8770/registration/. Use the links in the workbook footer for the matching public forms. The Excel download and import options additionally need Python 3 with openpyxl. To use an isolated installation in WSL

    python3 -m pip install --target /tmp/gcdr-xlsx openpyxl==3.1.5
    PYTHONPATH=/tmp/gcdr-xlsx PORT=8770 node previews/run.mjs

The browser grid saves directly. Kitchen totals update on save. Switching back to the organiser refreshes its view. In the workbook choose Registration details to read an application and its accompanying guests. The 2026 sample retreat is separate from the December 2027 public forms. Start Kitchen on the relevant date or open the workbook from the organiser on that day. The 14-day window can be moved. One-off dates, guests, dates away and stays supplement weekly plans. Each meal counts at most once per person before adding guests. Dates away take priority over every meal. For an ongoing stay, leave Stay until blank.

For a new person, save the People entry to generate its ID, then add dated rows. Use one Visitor dates row per booking date. Pending is separate from Confirmed. The decision dropdown applies only to pending portions. Cancel clears all portions on that date. The day visitor form applies the selected group size to new lunches and changes to the overall group size. A manual correction to an individual date is retained on unrelated edits.

The downloaded Excel file is a snapshot. Edit its blue cells, save, and import in the same server session. Keep the sheet names, headers and generated IDs. The preview recalculates Kitchen after import. A stale workbook is rejected, as are formulas and invalid rows. The Excel file includes fictional application details but excludes photo binaries and management links. Registration details is a browser view over the Registrations, Applicant details and Guests tabs. Import only files exported from the current session. Input files are limited to 5 MB compressed, 20 MB uncompressed and 50,000 rows per sheet in the preview.

Run the checks from the project root

    PYTHONPATH=/tmp/gcdr-xlsx node --test previews/*.test.mjs previews/workbook/exchange.test.mjs

This prototype has no live Google integration, authentication, photo storage or email delivery. The volunteer name lookup is for local trials only. The sample clock and event catalogue are fixed. See ../registration-notes.md before connecting accounts.

# Earlier standalone layout sample

From the project root in WSL run `python3 -m http.server 8769 --bind 127.0.0.1 --directory previews/workbook` and open http://localhost:8769/. The workbook is independent of the organiser and form servers.

## Regenerating the sample

The editable source is model.mjs. The checks use HyperFormula 3.1.0 (GPL edition), XlsxWriter and openpyxl as local development tools. With these installed and available in your environment, run from this directory

    node check.mjs /tmp/gcdr-workbook.json
    python3 build.py /tmp/gcdr-workbook.json

The first step checks baseline figures, approval changes, the pack threshold, adjustments and missing arrival times. The second writes the XLSX and browser data and checks the saved formula and cached results.

## Earlier sample scope

Use fictional data. Insert rows within the Excel tables to extend them. Kitchen shows a rolling 14 days from Settings. Blue cells are inputs. For a group, enter the decision once on Applications. Guest rows look up dates and status using the group ID. Use Approved or Declined to resolve a pending Day visitors increase. Confirmed is for bookings with no extra request. Guest counts in Adjustments are additional portions. Use a negative count for a day away.

The sample omits identity verification, private information, uploads, delivery and automated imports. Cutoff settings describe the intended submission rule. They do not reclassify requests. A live version would need a Google Sheets import test with the Brisbane time zone, Australian locale, date formats, dropdowns and formulas verified. Recheck the sample against organiser decisions before any deployment.
