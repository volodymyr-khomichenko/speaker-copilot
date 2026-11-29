import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  define: {
    __OFFLINE_PREVIEW__: "false",
    __APP_VERSION__: JSON.stringify("0.2.4")
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["icons/icon.svg"],
      manifest: {
        name: "Speaker Copilot",
        short_name: "Speaker Copilot",
        description:
          "A stage copilot for live speakers. Timed sections that advance themselves, SOS rescue notes, and a post-talk report.",
        theme_color: "#F6F7F9",
        background_color: "#F6F7F9",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          }
        ]
      },
      workbox: {
        // Drop the previous precache when this shell is installed.
        cacheId: "speaker-copilot-demo-2",
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallback: "index.html",
        // OAuth returns to /?code=. Load that navigation from the network.
        navigateFallbackDenylist: [/[?&]code=/, /error_description/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/[^/]*\.supabase\.co\/.*/i,
            handler: "NetworkOnly"
          }
        ]
      }
    })
  ]
});
