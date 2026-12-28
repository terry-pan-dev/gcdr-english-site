import type { Config } from "tailwindcss";
import {
  getPrimaryFontFamily,
  getSecondaryFontFamily,
} from "./src/config/fonts";

export default {
  content: {
    relative: true, // To this file, because sites/zh also uses it
    files: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  },
  theme: {
    extend: {
      fontFamily: {
        sans: getPrimaryFontFamily()
          .split(",")
          .map((f) => f.trim().replace(/'/g, "")),
        serif: getSecondaryFontFamily()
          .split(",")
          .map((f) => f.trim().replace(/'/g, "")),
      },
      colors: {
        border: "var(--color-border)",
        input: "var(--color-input)",
        ring: "var(--color-ring)",
        background: "var(--color-background)",
        foreground: "var(--color-foreground)",
        primary: {
          DEFAULT: "var(--color-primary)",
          foreground: "var(--color-primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--color-secondary)",
          foreground: "var(--color-secondary-foreground)",
        },
        destructive: {
          DEFAULT: "var(--color-destructive)",
          foreground: "var(--color-destructive-foreground)",
        },
        muted: {
          DEFAULT: "var(--color-muted)",
          foreground: "var(--color-muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--color-accent)",
          foreground: "var(--color-accent-foreground)",
        },
        popover: {
          DEFAULT: "var(--color-popover)",
          foreground: "var(--color-popover-foreground)",
        },
        card: {
          DEFAULT: "var(--color-card)",
          foreground: "var(--color-card-foreground)",
        },
        // GCDR Theme Colors
        "dark-bg": "var(--dark-bg)",
        "dark-text": "var(--dark-text)",
        "accent-gold": "var(--accent-gold)",
        "dark-card": "var(--dark-card)",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
      },
      spacing: {
        nav: "var(--nav-offset)",
      },
    },
  },
} satisfies Config;
