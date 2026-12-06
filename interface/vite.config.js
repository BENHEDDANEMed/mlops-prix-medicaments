import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// API_URL : adresse de l'API FastAPI (T17). En developpement, Vite redirige /api vers elle ;
// dans Docker et Kubernetes, c'est nginx qui le fait (nginx/default.conf.template).
const API_URL = process.env.API_URL || "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { "/api": { target: API_URL, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, "") } },
  },
  test: { environment: "jsdom", setupFiles: "./src/test-setup.js", css: false },
});
