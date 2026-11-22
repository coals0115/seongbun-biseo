// 서버 오류 로그. Supabase 대시보드의 Edge Functions > chat > Logs 에서 본다(Sentry Deno SDK 는 쓰지 않는다:
// DSN 없이 확인할 수 없어서). 한 줄 JSON 이라 로그 화면에서 event 이름으로 찾을 수 있다.
// 오류 내용은 여기에만 남기고 화면(응답)에는 보내지 않는다

const STACK_LINES = 6;

export function logError(event: string, err: unknown, extra: Record<string, unknown> = {}): void {
  const error = err instanceof Error
    ? { name: err.name, message: err.message, stack: err.stack?.split("\n").slice(0, STACK_LINES).join("\n") }
    : { name: "NonError", message: String(err) };
  console.error(JSON.stringify({ level: "error", fn: "chat", event, ...extra, error, at: new Date().toISOString() }));
}
