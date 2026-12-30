import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [
    tanstackStart({
      prerender: { enabled: true, autoSubfolderIndex: true, failOnError: true },
    }),
    react(),
  ],
});
