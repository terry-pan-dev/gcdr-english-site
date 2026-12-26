// Set only after testing the public Apps Script deployment in a signed-out browser.
// The /exec URL is public. Never put a Sheet ID, editor link or credentials here.
const deployment: string =
  "https://script.google.com/macros/s/AKfycbw2GuUFuA_Bl_K-IhIhllaiqAhHtE0yo6hOVu2ZBOae7gQfCHn_HUkWX_PciRRc9moP/exec";
export const newYearLunchEndpoint =
  /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(deployment)
    ? deployment
    : "";
