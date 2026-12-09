import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { HEALTH_API_TARGET } = loadEnv(mode, process.cwd(), "");
  const proxy = { "/api": HEALTH_API_TARGET || "http://127.0.0.1:4300" };

  return {
    plugins: [react()],
    server: { port: 5280, strictPort: true, proxy },
    preview: { port: 5280, strictPort: true, proxy },
  };
});
