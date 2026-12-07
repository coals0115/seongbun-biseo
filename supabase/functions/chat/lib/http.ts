// 응답 공통: CORS 헤더와 JSON 오류 응답. 오류 글에는 내부 오류 내용을 넣지 않는다.
// 화면은 오류 글(error)을 그대로 보여 주지 않고 상태 코드와 code 로 문구를 고른다(web/src/ask/AskSheet.tsx errorText,
// web/src/data/readLabel.ts labelErrorText). 같은 상태 코드 안에서 화면 문구가 갈려야 하면 code 를 붙인다
export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function errorResponse(status: number, error: string, code?: string): Response {
  return new Response(JSON.stringify(code ? { error, code } : { error }), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8" },
  });
}
