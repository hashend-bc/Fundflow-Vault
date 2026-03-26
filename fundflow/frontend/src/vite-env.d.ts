/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FUND_FLOW_ADDRESS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
