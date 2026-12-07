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

/** 읽은 전성분 글. 못 읽으면 사용자에게 보여 줄 문장을 담아 던진다 */
export async function readLabel(file: Blob): Promise<string> {
  let image: string;
  try {
    image = await shrinkImage(file);
  } catch {
    throw new Error("이 사진은 열 수 없어요. 다른 사진으로 해 보세요");
  }
  await ensureSession();
  const { data } = await supabase.auth.getSession();
  const jwt = data.session?.access_token;
  if (!jwt) throw new Error("연결을 준비하지 못했어요. 다시 해 주세요");
  let res: Response;
  try {
    res = await fetch(`${supabaseUrl}/functions/v1/read-label`, {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ image }),
    });
  } catch {
    throw new Error("사진을 보내지 못했어요. 연결을 확인하고 다시 해 주세요");
  }
  const body = await res.json().catch(() => null) as { text?: string; error?: string } | null;
  if (!res.ok || !body?.text) throw new Error(body?.error ?? "사진을 읽지 못했어요. 잠시 뒤 다시 해 주세요");
  return body.text;
}
