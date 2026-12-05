import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base "./" + hash routing lets the build run from any static host (GitHub Pages, Netlify, Vercel).
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
});
