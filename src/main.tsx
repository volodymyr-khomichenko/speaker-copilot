import { StrictMode } from "react";
import { inject } from "@vercel/analytics";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo";
import "./index.css";
import App from "./App.tsx";
import { startPwaUpdates } from "./pwa";

// Privacy-friendly, cookieless page analytics (views only).
// Talks stay on the device. Optional Google sign-in syncs them to the user's own Supabase row.
inject();
startPwaUpdates();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
