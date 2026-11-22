/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** 없으면 `${VITE_SUPABASE_URL}/functions/v1/chat` */
  readonly VITE_CHAT_URL?: string;
  /** 없으면 Sentry 를 켜지 않는다 */
  readonly VITE_SENTRY_DSN?: string;
}
