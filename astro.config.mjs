import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import aws from "astro-sst";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The Chinese site uses the same config (sites/zh/astro.config.mjs)
export const siteConfig = {
  site: "https://gcdr.org.au",
  output: "static",
  adapter: aws(),
  redirects: {
    "/master-about": {
      status: 301,
      destination: "/master-hua",
    },
    "/gcdr": {
      status: 301,
      destination: "/about",
    },
    "/events/Guan-Yin-English-2026": {
      status: 301,
      destination: "/events/2026/guan-yin-english",
    },
    // Addresses of the old Chinese site that start like a folder of this site.
    // They do not come to src/pages/[...old].astro. /register is a page.
    "/about-us": { status: 301, destination: "/about" },
    "/gallery-masonry": { status: 301, destination: "/gallery" },
  },
  // PageChange.astro selects the links of which the page loads early
  prefetch: { prefetchAll: false },
  build: {
    inlineStylesheets: "never", // Ensure CSS is kept as external files for SSR
  },
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
      configFile: path.resolve(__dirname, "./tailwind.config.ts"),
    }),
    mdx(),
    sitemap({
      // Exclude admin pages, and pages that only one of the sites has
      filter: (page) =>
        !page.includes("/admin") &&
        !page.endsWith("/register/") &&
        !new RegExp(
          process.env.PUBLIC_SITE_LOCALE === "zh" ? "/blog/$" : "/about-gcdr/$",
        ).test(page),
    }),
  ],
  vite: {
    // Remove console.log and debugger statements in production builds only
    esbuild: {
      drop:
        process.env.NODE_ENV === "production" ? ["console", "debugger"] : [],
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        "sonner@2.0.3": "sonner",
        "react-resizable-panels@2.1.7": "react-resizable-panels",
        "lucide-react@0.487.0": "lucide-react",
        "class-variance-authority@0.7.1": "class-variance-authority",
        "@radix-ui/react-tooltip@1.1.8": "@radix-ui/react-tooltip",
        "@radix-ui/react-toggle@1.1.2": "@radix-ui/react-toggle",
        "@radix-ui/react-toggle-group@1.1.2": "@radix-ui/react-toggle-group",
        "@radix-ui/react-switch@1.1.3": "@radix-ui/react-switch",
        "@radix-ui/react-slot@1.1.2": "@radix-ui/react-slot",
        "@radix-ui/react-separator@1.1.2": "@radix-ui/react-separator",
        "@radix-ui/react-select@2.1.6": "@radix-ui/react-select",
        "@radix-ui/react-scroll-area@1.2.3": "@radix-ui/react-scroll-area",
        "@radix-ui/react-label@2.1.2": "@radix-ui/react-label",
        "@radix-ui/react-dropdown-menu@2.1.6": "@radix-ui/react-dropdown-menu",
        "@radix-ui/react-dialog@1.1.6": "@radix-ui/react-dialog",
      },
    },
  },
};

export default defineConfig(siteConfig);
