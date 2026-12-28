/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Neon Auth URL for the branch this build talks to. */
  readonly VITE_NEON_AUTH_URL?: string
  /** House4Rent API (Neon Function) base URL for that branch. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
