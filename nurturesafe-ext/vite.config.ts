import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./manifest.config";

export default defineConfig({
  plugins: [preact(), crx({ manifest })],
  build: {
    target: "es2021",
    rollupOptions: {
      // keep the content-script bundle lean
      output: { chunkFileNames: "assets/[name]-[hash].js" },
    },
  },
  server: { port: 5173, strictPort: true, hmr: { port: 5173 } },
});
