// 응답 공통: CORS 헤더와 JSON 오류 응답. 오류 글에는 내부 오류 내용을 넣지 않는다
export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function errorResponse(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8" },
  });
}
