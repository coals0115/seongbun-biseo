// Supabase 주소·공개 키. 배포(PROD)에서 비어 있으면 조용히 localhost 로 가지 않고 바로 멈춘다
type Env = { PROD?: boolean; VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string };

export function supabaseConfig(env: Env): { url: string; anonKey: string } {
  const url = env.VITE_SUPABASE_URL || undefined;
  const anonKey = env.VITE_SUPABASE_ANON_KEY || undefined;
  if (env.PROD) {
    const missing = [!url && "VITE_SUPABASE_URL", !anonKey && "VITE_SUPABASE_ANON_KEY"].filter(Boolean);
    if (missing.length) {
      throw new Error(`배포 환경변수가 비어 있다: ${missing.join(", ")}. 빌드 전에 설정해야 한다`);
    }
  }
  // 개발에서는 비어 있어도 화면이 죽지 않게 로컬 스택 자리표시 값을 쓴다(요청은 실패한다)
  return { url: url ?? "http://127.0.0.1:54321", anonKey: anonKey ?? "missing-anon-key" };
}
