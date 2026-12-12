import { fileURLToPath } from "node:url";
import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

Deno.test("--fixture 는 행 수만 출력하고 DB 에 쓰지 않는다", async () => {
  // 닿지 않는 주소를 준다. upsert 를 시도하면 연결 오류로 종료 코드 1 이 된다.
  const out = await new Deno.Command(Deno.execPath(), {
    args: ["run", "-A", `${ROOT}scripts/ingest-drugs.ts`, "--fixture"],
    env: { SUPABASE_URL: "http://127.0.0.1:9", SUPABASE_SERVICE_ROLE_KEY: "not-a-key" },
    stdout: "piped",
    stderr: "piped",
  }).output();
  const stdout = new TextDecoder().decode(out.stdout);
  const stderr = new TextDecoder().decode(out.stderr);
  assertEquals(out.code, 0, stderr);
  assertStringIncludes(stdout, "drugs (fixture): 3 rows");
  assertStringIncludes(stdout, "DB 에 쓰지 않았다");
  assertEquals(stdout.includes("upserted"), false);
});
