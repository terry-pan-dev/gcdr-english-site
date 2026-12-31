/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    exclude: ["node_modules", "dist", "build", ".astro", ".sst"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/**",
        "dist/**",
        "build/**",
        ".astro/**",
        ".sst/**",
        "**/*.d.ts",
        "**/*.config.*",
        "**/test/**",
      ],
    },
  },
  resolve: {
    alias: [
      {
        find: "astro:transitions/client",
        replacement: path.resolve(__dirname, "./src/test/astroTransitions.ts"),
      },
      {
        find: "astro:middleware",
        replacement: path.resolve(__dirname, "./src/test/astroMiddleware.ts"),
      },
      { find: /^@\//, replacement: `${path.resolve(__dirname, "./src")}/` },
      // The ui components import packages with a version, such as "sonner@2.0.3"
      { find: /^(.+)@\d+\.\d+\.\d+$/, replacement: "$1" },
    ],
  },
});
