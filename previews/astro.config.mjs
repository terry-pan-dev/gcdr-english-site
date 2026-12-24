import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import { resolve } from "node:path";
export default defineConfig({
  site: "https://gcdr.org.au",
  srcDir: "./previews/site",
  publicDir: ".preview-assets",
  outDir: "/tmp/gcdr-forms-preview",
  cacheDir: "/tmp/gcdr-preview-cache",
  integrations: [react(), tailwind({ applyBaseStyles: false })],
  vite: { resolve: { alias: { "@": resolve("src") } } },
});
