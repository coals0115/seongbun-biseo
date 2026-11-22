import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// 환경변수가 비어 있어도 화면이 죽지 않게 자리표시 값을 쓴다(요청은 실패한다).
export const supabase = createClient(
  url ?? "http://127.0.0.1:54321",
  anonKey ?? "missing-anon-key",
);
