// 전성분 사진 읽기. 제품 포장·상세페이지 사진에서 전성분 글자만 옮겨 적어 돌려준다(내 기준으로 확인하는 일은 화면의 코어가 한다).
// 인증은 chat 함수와 같다(사용자 JWT 를 직접 확인). 물어보기와 같은 횟수 한도(ask_tick)를 쓴다.
//   POST { image: "data:image/jpeg;base64,…" }  →  { text: "정제수, 글리세린, …" }
import { userClient } from "../chat/lib/auth.ts";
import { CORS, errorResponse } from "../chat/lib/http.ts";

const MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const URL_CHAT = "https://integrate.api.nvidia.com/v1/chat/completions";
/** 사진(data URL) 최대 길이. 화면이 긴 변 1600px JPEG 로 줄여 보내므로 보통 300-600KB 다 */
export const MAX_IMAGE_CHARS = 3_000_000;
const LIMIT_10MIN = 20;
const LIMIT_DAY = 200;

export const PROMPT = [
  "이 사진은 화장품 포장이나 상세페이지다. 전성분(모든 성분) 목록에 해당하는 글자만, 보이는 그대로 옮겨 적어라.",
  "성분 이름을 쉼표로 구분해 한 줄로 쓴다. 괄호 안 함량(예: 1%)은 그대로 둔다.",
  "머리말(전성분:), 설명, 사용법, 주의사항, 다른 문장은 쓰지 않는다.",
  "흐려서 못 읽은 성분은 건너뛴다. 보이지 않는 성분을 짐작해서 채우지 않는다.",
  "사진에 전성분 목록이 없거나 글자를 읽을 수 없으면 「없음」이라고만 쓴다.",
].join("\n");

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return errorResponse(405, "POST 만 받아요");
  const who = await userClient(req);
  if (who instanceof Response) return who;
  const key = Deno.env.get("NVIDIA_API_KEY");
  if (!key) return errorResponse(503, "지금은 사진을 읽을 수 없어요. 전성분을 글로 붙여 넣어 주세요.");

  let image: unknown;
  try {
    image = (await req.json())?.image;
  } catch {
    return errorResponse(400, "요청 본문이 JSON 이 아니에요");
  }
  if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
    return errorResponse(400, "이 사진은 읽을 수 없어요. 다른 사진으로 해 보세요.");
  }
  if (image.length > MAX_IMAGE_CHARS) return errorResponse(413, "사진이 너무 커요. 전성분 부분만 가까이 찍어 주세요.");

  try {
    const { data, error } = await who.client.rpc("ask_tick");
    if (error) throw new Error(error.message);
    const row = (Array.isArray(data) ? data[0] : data) as { recent?: number; day?: number } | null;
    if (Number(row?.recent ?? 0) > LIMIT_10MIN) return errorResponse(429, "사진을 많이 읽어서 잠깐 쉬어 가요. 10분쯤 뒤에 다시 찍어 주세요.", "limit_10min");
    if (Number(row?.day ?? 0) > LIMIT_DAY) return errorResponse(429, "오늘 사진을 읽을 수 있는 횟수를 다 썼어요. 전성분을 글로 붙여 넣거나 내일 다시 찍어 주세요.", "limit_day");
  } catch (e) {
    console.error(JSON.stringify({ fn: "read-label", event: "ask_tick_error", message: String(e).slice(0, 200) }));
  }

  let res: Response;
  try {
    res = await fetch(URL_CHAT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        max_tokens: 2000,
        chat_template_kwargs: { enable_thinking: false },
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: image } }] }],
      }),
      signal: AbortSignal.timeout(40_000),
    });
  } catch (e) {
    console.error(JSON.stringify({ fn: "read-label", event: "model_error", name: e instanceof Error ? e.name : "Error" }));
    return errorResponse(504, "사진을 읽는 데 시간이 너무 걸렸어요. 다시 찍어 주세요.");
  }
  if (!res.ok) {
    console.error(JSON.stringify({ fn: "read-label", event: "model_http", status: res.status, body: (await res.text()).slice(0, 300) }));
    return errorResponse(502, "사진을 읽지 못했어요. 잠시 뒤 다시 찍어 주세요.");
  }
  const out = await res.json() as { choices?: { message?: { content?: string } }[] };
  const text = (out.choices?.[0]?.message?.content ?? "").replace(/^\s*전\s*성분\s*[:：]\s*/u, "").trim();
  if (!text || /^[「"']?없음[」"']?\.?$/.test(text) || !text.includes(",")) {
    return errorResponse(422, "사진에서 전성분을 찾지 못했어요. 전성분 글자가 크게 보이게 다시 찍어 주세요.");
  }
  return json({ text: text.slice(0, 8000) });
});
