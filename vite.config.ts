import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// When the Django backend is ready, requests to /api are proxied to it in development.
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { output: { manualChunks: { charts: ["recharts"], vendor: ["react", "react-dom", "react-router-dom"] } } } },
  server: { port: 5173, proxy: { "/api": "http://localhost:8000" } },
});
