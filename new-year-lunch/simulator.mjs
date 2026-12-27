// Test-only Sheet stand-in. Run the real Apps Script request handler with
// fictional rows, without Google credentials or access to any external account.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
export function simulator() {
  const rows = [];
  const builder = {
    requireValueInList() {
      return this;
    },
    setAllowInvalid() {
      return this;
    },
    build() {},
  };
  const ctx = {
    SpreadsheetApp: { newDataValidation: () => builder },
    Utilities: { formatDate: (date) => date.toISOString() },
  };
  const request = runInNewContext(
    readFileSync(new URL("Code.gs", import.meta.url), "utf8") + "\nrequest_",
    ctx,
  );
  const sheet = {
    getLastRow: () => rows.length + 6,
    getMaxRows: () => 1000,
    getRange(row) {
      return {
        getValues: () => rows.map((r) => r.slice()),
        setValues: ([r]) => {
          rows[row - 7] = r.slice();
        },
        setBackground() {},
        clearDataValidations() {},
        setDataValidation() {},
      };
    },
  };
  return {
    rows,
    draft: (r) => {
      const message = ctx.draft_(r[4], r[5], r[3]);
      if (!message) return "";
      const url = new URL("https://mail.google.com/mail/");
      url.search = new URLSearchParams({
        view: "cm",
        fs: "1",
        to: r[6],
        su: message.subject,
        body: message.body,
      });
      return url.href;
    },
    request: (p, now) => JSON.parse(JSON.stringify(request(sheet, p, now))),
  };
}
