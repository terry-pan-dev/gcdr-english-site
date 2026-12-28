// Titles and descriptions of the pages, for the browser tab and search engines.
import { isChinese } from ".";
import { pageText } from "./page-text";
import zh from "./pages/page-titles";

export const { tr } = pageText(isChinese ? zh : {});
