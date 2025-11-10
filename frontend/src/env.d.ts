/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TWITTER_CLIENT_ID: string;
  readonly VITE_DISCORD_CLIENT_ID: string;
  readonly VITE_TELEGRAM_BOT_USERNAME: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
