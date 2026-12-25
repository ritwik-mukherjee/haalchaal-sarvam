import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { assetsInlineLimit: 0 }, // small font subsets would otherwise sit in the CSS, used or not
  server: {
    port: 5178,
    strictPort: true,
    // Keep the browser's Host header: the API compares it with Origin to block other sites.
    proxy: { "/api": { target: `http://127.0.0.1:${process.env.PORT || 8788}`, changeOrigin: false } },
  },
});
