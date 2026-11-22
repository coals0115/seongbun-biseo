import { afterAll, describe, expect, it } from "vitest";
import { supabase } from "../lib/supabase";
import { ensureSession } from "../lib/session";
import { profileApi } from "./profile";
import { shelfApi } from "./shelf";
import { loadProducts, searchProducts } from "./products";
import { conversationStore } from "./conversations";

// 로컬 스택(.env.local 의 주소)에 닿지 않으면 건너뛴다.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const reachable = await (async () => {
  if (!url || !import.meta.env.VITE_SUPABASE_ANON_KEY) return false;
  // 진짜 서비스에 쓰지 않도록 로컬 주소일 때만 돌린다
  try {
    if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) return false;
  } catch {
    return false;
  }
  try {
    const r = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string },
      signal: AbortSignal.timeout(2000),
    });
    return r.ok;
  } catch {
    return false;
  }
})();

describe.skipIf(!reachable)("데이터 훅 통합(로컬 Supabase)", () => {
  const deps = { client: supabase, getUserId: async () => (await ensureSession()).userId };
  const profile = profileApi(deps);
  const shelf = shelfApi(deps);
  let userId = "";

  afterAll(async () => {
    // 이 테스트가 만든 행을 지운다(본인 행만 RLS 로 보인다)
    if (userId) {
      await supabase.from("conversations").delete().eq("user_id", userId);
      await supabase.from("shelf_items").delete().eq("user_id", userId);
      await supabase.from("profiles").delete().eq("user_id", userId);
    }
    await supabase.auth.signOut();
  });

  it("익명 로그인 → setRule frag 저장 → 다시 읽으면 frag", async () => {
    userId = (await ensureSession()).userId;
    expect((await profile.read()).rules).toEqual([]); // 새 사용자는 모두 꺼짐
    await profile.saveRules(["frag"]);
    expect((await profile.read()).rules).toEqual(["frag"]);
    await profile.saveConcerns(["acne"]);
    const p = await profile.read();
    expect(p).toEqual({ rules: ["frag"], concerns: ["acne"], skin: null, answers: {} }); // 한 칸만 바꿔도 다른 칸이 남는다
  });

  it("피부 타입과 되묻기 답을 저장하고 다시 읽는다", async () => {
    const before = await profile.read();
    await profile.save({ ...before, skin: "지성", answers: { acne: "고름이 잡힘" } });
    expect(await profile.read()).toEqual({
      rules: ["frag"],
      concerns: ["acne"],
      skin: "지성",
      answers: { acne: "고름이 잡힘" },
    });
  });

  it("화장대 담기·빼기 왕복", async () => {
    const [first] = await loadProducts({ cat: "세럼" });
    expect(first).toBeDefined();
    expect(await shelf.list()).toEqual([]);
    await shelf.add(first.id);
    await shelf.add(first.id); // 두 번 담아도 한 줄
    expect(await shelf.list()).toEqual([first.id]);
    await shelf.remove(first.id);
    expect(await shelf.list()).toEqual([]);
  });

  it("제품 283개를 읽고 이름으로 찾는다", async () => {
    const all = await loadProducts();
    expect(all.length).toBeGreaterThan(200);
    expect(typeof all[0].price).toBe("number");
    const hit = await searchProducts("나이아신아마이드");
    expect(hit.length).toBeGreaterThan(0);
    const byLink = await searchProducts(
      `https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=${all[0].id}`,
    );
    expect(byLink.map((p) => p.id)).toEqual([all[0].id]);
  });
  it("물어보기 대화를 저장하고 두 번째 저장은 새 메시지만 더한다", async () => {
    const store = conversationStore(deps);
    const u1 = { id: `t-${crypto.randomUUID()}`, role: "user" as const, parts: [{ type: "text" as const, text: "질문" }] };
    const a1 = {
      id: `t-${crypto.randomUUID()}`,
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "답", providerMetadata: { seongbun: { id: "fixed-1", kind: "fixed" } } }],
    };
    await store.save([u1, a1]);
    const u2 = { id: `t-${crypto.randomUUID()}`, role: "user" as const, parts: [{ type: "text" as const, text: "다음" }] };
    await store.save([u1, a1, u2]);
    const { data: convs } = await supabase.from("conversations").select("id,title");
    expect(convs).toEqual([{ id: store.id(), title: "질문" }]);
    const { data: msgs } = await supabase.from("messages").select("id,role,parts").eq("conversation_id", store.id()!)
      .order("created_at");
    expect(msgs?.map((m) => m.id).sort()).toEqual([u1.id, a1.id, u2.id].sort());
    expect(msgs?.find((m) => m.id === a1.id)?.parts).toEqual(a1.parts);
  });
});
