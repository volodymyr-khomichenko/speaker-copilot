/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** True only in the offline single-file preview build. */
declare const __OFFLINE_PREVIEW__: boolean;

/** Shown in the footer so an installed PWA can be checked against the deploy. */
declare const __APP_VERSION__: string;
