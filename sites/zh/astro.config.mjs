// The Chinese site. It uses the pages in src/, and builds into its own folder,
// so that the English and Chinese builds do not overwrite each other.
import { defineConfig } from "astro/config";
import { siteConfig } from "../../astro.config.mjs";

process.env.PUBLIC_SITE_LOCALE = "zh";

export default defineConfig({
  ...siteConfig,
  site: "https://cn.gcdr.org.au",
  srcDir: "../../src",
  publicDir: "../../public",
  outDir: "./dist",
});
