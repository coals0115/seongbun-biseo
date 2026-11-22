import { describe, expect, it } from "vitest";
import { supabaseConfig } from "./config";

describe("supabaseConfig", () => {
  it("배포(PROD)에서 주소나 키가 없으면 무엇이 빠졌는지 말하며 던진다", () => {
    expect(() => supabaseConfig({ PROD: true })).toThrow(/VITE_SUPABASE_URL.*VITE_SUPABASE_ANON_KEY/);
    expect(() => supabaseConfig({ PROD: true, VITE_SUPABASE_URL: "https://x.supabase.co" })).toThrow(
      /VITE_SUPABASE_ANON_KEY/,
    );
  });

  it("배포에서 둘 다 있으면 그대로 쓴다", () => {
    expect(supabaseConfig({ PROD: true, VITE_SUPABASE_URL: "https://x.supabase.co", VITE_SUPABASE_ANON_KEY: "k" }))
      .toEqual({ url: "https://x.supabase.co", anonKey: "k" });
  });

  it("개발에서는 비어 있으면 로컬 스택 자리표시 값을 쓴다", () => {
    expect(supabaseConfig({ PROD: false })).toEqual({ url: "http://127.0.0.1:54321", anonKey: "missing-anon-key" });
  });
});
