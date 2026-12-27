// Archived setup for a fresh spreadsheet-bound project only. Do not include in the standalone deployment.
const HELP =
  "Choose Approve or Decline in D, then click Email applicant in C. Check the Gmail sender before sending. Or copy the message from L.";
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("GCDR Lunch")
    .addItem("Create kitchen tab", "setup_")
    .addToUi();
}
// Run once from the Sheet menu. A trailing underscore keeps this private.
function setup_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw Error("Open the script editor from the Google Sheet.");
  if (book.getSheetByName(TAB))
    throw Error("Lunch tab already exists. Nothing was changed.");
  PropertiesService.getScriptProperties().setProperty("SHEET_ID", book.getId());
  const s = book.insertSheet(TAB);
  s.getRange("A1:J1")
    .merge()
    .setValue("New Year lunch  ·  " + EVENT)
    .setFontSize(17);
  s.getRange("A2:D3").setValues([
    ["Total lunches", "Confirmed", "Awaiting approval", "Adjustment"],
    ["=MAX(0,B3+D3)", "=SUM(B7:B)", "=SUM(C7:C)", 0],
  ]);
  s.getRange("A4:J4")
    .merge()
    .setValue(
      "Only confirmed portions and the adjustment count. Enter extra lunches or a negative adjustment in D3.",
    );
  s.getRange("A5:J5").merge().setValue(HELP);
  s.getRange(6, 1, 1, HEADER.length).setValues([HEADER]);
  for (const a of ["A1:J1", "A6:L6"])
    s.getRange(a)
      .setBackground("#304d3e")
      .setFontColor("#ffffff")
      .setFontWeight("bold");
  s.getRange("A2:D3").setBackground("#edf3ea").setFontWeight("bold");
  s.getRange("A3:D3").setFontSize(19);
  s.getRange("C3").setBackground("#fff0ce");
  s.getRange("D3")
    .setBackground("#e2effa")
    .setDataValidation(
      SpreadsheetApp.newDataValidation()
        .requireFormulaSatisfied("=AND(ISNUMBER(D3),D3=INT(D3))")
        .setAllowInvalid(false)
        .build(),
    );
  s.setRowHeights(1, 6, 34);
  [209, 110, 165, 134, 110, 175, 255, 172, 184, 250].forEach((n, i) =>
    s.setColumnWidth(i + 1, n),
  );
  s.setFrozenRows(6);
  s.hideColumns(11, 1);
  s.setColumnWidth(12, 270);
  s.getRange("L7:L").setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  s.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule()
      .whenNumberGreaterThan(0)
      .setBackground("#fff0ce")
      .setRanges([s.getRange("C7:C")])
      .build(),
  ]);
  for (const a of ["A1:J1", "A2:D2", "A3:C3", "A4:J6", "A7:C", "E7:I", "K7:L"])
    s.getRange(a).protect().setWarningOnly(true);
}
