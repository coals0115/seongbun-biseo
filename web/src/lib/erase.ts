// 내 기록 모두 지우기: 이 사용자의 물어보기 대화·담은 제품·내 피부를 지운다.
// 표마다 「본인 행만」 권한(RLS)이 있어서 브라우저에서 내 행만 지울 수 있다. 다 지운 뒤 로그아웃하고 시작 화면으로 간다
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** 지우는 순서: 대화 글 → 대화 → 담은 제품 → 내 피부 */
export const ERASE_TABLES = ["messages", "conversations", "shelf_items", "profiles"] as const;

export async function eraseMine(client: Pick<SupabaseClient, "auth" | "from" | "rpc"> = supabase): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data } = await client.auth.getUser();
  const uid = data.user?.id;
  if (!uid) return { ok: false, message: "연결을 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요." };
  for (const t of ERASE_TABLES) {
    const { error } = await client.from(t).delete().eq("user_id", uid);
    if (error) {
      console.warn("지우기 실패", t, error.message);
      return { ok: false, message: "기록을 다 지우지 못했어요. 잠시 뒤 다시 눌러 주세요." };
    }
  }
  // 내 질문으로 만든 저장해 둔 답(llm_cache)은 브라우저가 직접 못 지워서 함수로 지운다.
  // 실패해도(함수가 아직 없어도) 지우기는 성공으로 본다. 저장해 둔 답은 만료로도 지워진다
  try {
    const { error } = await client.rpc("erase_my_cache");
    if (error) console.warn("지우기 실패", "erase_my_cache", error.message);
  } catch (e) {
    console.warn("지우기 실패", "erase_my_cache", e);
  }
  return { ok: true };
}
