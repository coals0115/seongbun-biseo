import { assertEquals } from "jsr:@std/assert@1";
import { isLocalUrl } from "./env.ts";

Deno.test("로컬 주소만 로컬로 본다", () => {
  assertEquals(isLocalUrl("http://127.0.0.1:54321"), true);
  assertEquals(isLocalUrl("http://localhost:54321"), true);
  assertEquals(isLocalUrl("https://abcd.supabase.co"), false);
  assertEquals(isLocalUrl("not a url"), false);
});
