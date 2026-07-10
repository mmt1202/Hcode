import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const appServerTarget = process.env.HCODE_APP_SERVER_WS_URL ?? "ws://127.0.0.1:4222";

export default defineConfig({
  base: "./",
  plugins: [react()],
  server: {
    proxy: {
      "/app-server-ws": {
        configure(proxy) {
          proxy.on("proxyReqWs", (proxyReq) => {
            proxyReq.removeHeader("origin");
          });
        },
        target: appServerTarget,
        ws: true,
      },
    },
  },
  test: {
    css: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
  },
});
