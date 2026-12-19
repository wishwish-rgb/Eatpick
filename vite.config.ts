import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiPort = Number(process.env.PORT || env.PORT || 3001);
  const vitePort = Number(process.env.VITE_PORT || env.VITE_PORT || 5173);
  const previewPort = Number(
    process.env.VITE_PREVIEW_PORT || env.VITE_PREVIEW_PORT || 4173,
  );
  return {
    base: process.env.GITHUB_PAGES === "true" ? "/Eatpick/" : "/",
    plugins: [react()],
    publicDir: "public-light",
    server: {
      port: vitePort,
      strictPort: true,
      proxy: { "/api": `http://127.0.0.1:${apiPort}` },
    },
    preview: {
      host: "127.0.0.1",
      port: previewPort,
      proxy: {},
    },
  };
});
