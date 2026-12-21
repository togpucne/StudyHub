import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    allowedHosts: [
      "entering-occupant-unvalued.ngrok-free.dev"
    ],
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
      "/webhook": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
      "/payments": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
      "/sepay": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
});
