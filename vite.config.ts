import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    extensions: [".js", ".jsx", ".ts", ".tsx", ".json"],
    alias: {
      "sonner@2.0.3": "sonner",
      "react-resizable-panels@2.1.7": "react-resizable-panels",
      "lucide-react@0.487.0": "lucide-react",
      "figma:asset/f9dac75ce9e12aba10202006ff47f7c37ea46a33.png": path.resolve(
        __dirname,
        "./src/assets/f9dac75ce9e12aba10202006ff47f7c37ea46a33.png",
      ),
      "figma:asset/c8367a591975cc33957b0c6bb3b4f9d0a17c9c3c.png": path.resolve(
        __dirname,
        "./src/assets/c8367a591975cc33957b0c6bb3b4f9d0a17c9c3c.png",
      ),
      "figma:asset/613127d6253458124fba09d80d9e1a3ee9a328d8.png": path.resolve(
        __dirname,
        "./src/assets/613127d6253458124fba09d80d9e1a3ee9a328d8.png",
      ),
      "figma:asset/3da468f570793a4e09a4fdf4d2467dcd65e5923a.png": path.resolve(
        __dirname,
        "./src/assets/3da468f570793a4e09a4fdf4d2467dcd65e5923a.png",
      ),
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
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    target: "esnext",
    outDir: "build",
  },
  server: {
    port: 3000,
    open: true,
  },
});
