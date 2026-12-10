// 전성분 사진 읽기: 사진을 줄여 read-label 함수에 보내고, 읽은 전성분 글을 받는다
import { ensureSession } from "../lib/session";
import { supabase, supabaseUrl } from "../lib/supabase";

const MAX_SIDE = 1600;

/** 긴 변을 1600px 로 줄인 JPEG data URL. 폰 사진(4-12MB)을 그대로 보내지 않는다 */
export async function shrinkImage(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export const PHOTO_FAIL = "사진을 읽지 못했어요. 잠시 뒤 다시 찍어 주세요.";

/**
 * 함수 오류를 사용자 문장으로. 서버의 오류 글(JSON { error })은 화면에 그대로 쓰지 않는다(「POST 만 받아요」,
 * 「요청 본문이 JSON 이 아니에요」 같은 개발자 말이 섞여 있다). 상태 코드(와 서버가 붙인 code)로 할 수 있는 일을 말한다
 */
export function labelErrorText(status: number, code?: string): string {
  if (status === 401 || status === 403) return "연결이 끊겼어요. 새로고침한 뒤 다시 찍어 주세요.";
  if (status === 413) return "사진이 너무 커요. 전성분 부분만 가까이 찍어 주세요.";
  if (status === 422 && code === "truncated") return "글이 길어 다 읽지 못했어요. 나눠 찍어 주세요.";
  if (status === 422) return "사진에서 전성분을 찾지 못했어요. 전성분 글자가 크게 보이게 다시 찍어 주세요.";
  if (status === 429) {
    return code === "limit_day"
      ? "오늘 사진을 읽을 수 있는 횟수를 다 썼어요. 전성분을 글로 붙여 넣거나 내일 다시 찍어 주세요."
      : "사진을 많이 읽어서 잠깐 쉬어 가요. 10분쯤 뒤에 다시 찍어 주세요.";
  }
  if (status === 400) return "이 사진은 읽을 수 없어요. 다른 사진으로 해 보세요.";
  if (status === 503) return "지금은 사진을 읽을 수 없어요. 전성분을 글로 붙여 넣어 주세요.";
  // 405(요청 모양이 틀림: 옛 화면 파일일 때)와 500(서버 설정)은 다시 찍어도 같아서 새로고침을 권한다
  if (status < 500 || status === 500) return "사진을 보내지 못했어요. 새로고침한 뒤 다시 찍어 주세요.";
  return PHOTO_FAIL;
}

/** 읽은 전성분 글. 못 읽으면 사용자에게 보여 줄 문장을 담아 던진다 */
export async function readLabel(file: Blob): Promise<string> {
  let image: string;
  try {
    image = await shrinkImage(file);
  } catch {
    throw new Error("이 사진은 열 수 없어요. 다른 사진으로 해 보세요.");
  }
  await ensureSession();
  const { data } = await supabase.auth.getSession();
  const jwt = data.session?.access_token;
  if (!jwt) throw new Error("연결을 준비하지 못했어요. 다시 찍어 주세요.");
  let res: Response;
  try {
    res = await fetch(`${supabaseUrl}/functions/v1/read-label`, {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ image }),
    });
  } catch {
    throw new Error("사진을 보내지 못했어요. 인터넷 연결을 확인하고 다시 찍어 주세요.");
  }
  const body = await res.json().catch(() => null) as { text?: string; error?: string; code?: string } | null;
  if (!res.ok) {
    console.warn("[성분 비서] 사진 읽기 오류:", res.status, String(body?.error ?? "").slice(0, 200));
    throw new Error(labelErrorText(res.status, body?.code));
  }
  if (!body?.text) throw new Error(PHOTO_FAIL);
  return body.text;
}
