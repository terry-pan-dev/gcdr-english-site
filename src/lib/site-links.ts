// Google does not work in mainland China, so the Chinese site uses Bing Maps.
import { isChinese } from "@/i18n";

export const directionsUrl = isChinese
  ? "https://www.bing.com/maps?q=106%20Bonogin%20Road%2C%20Bonogin%20QLD%204213"
  : "https://www.google.com/maps/search/?api=1&query=Gold+Coast+Dharma+Realm+Bonogin+Road+Bonogin+QLD+4213";
