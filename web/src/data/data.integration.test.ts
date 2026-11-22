import { afterAll, describe, expect, it } from "vitest";
import { supabase } from "../lib/supabase";
import { ensureSession } from "../lib/session";
import { profileApi } from "./profile";
import { shelfApi } from "./shelf";
import { loadProducts, searchProducts } from "./products";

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
    expect(p).toEqual({ rules: ["frag"], concerns: ["acne"] }); // 한 칸만 바꿔도 다른 칸이 남는다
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
});
