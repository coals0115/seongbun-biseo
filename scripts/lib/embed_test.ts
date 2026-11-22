import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { embedBatches } from "./embed.ts";

Deno.test("묶음은 16개씩, 순서를 지킨다", async () => {
  const calls: number[] = [];
  const out = await embedBatches(Array.from({ length: 35 }, (_, i) => String(i)), async (b) => { calls.push(b.length); return b.map((t) => Array(2048).fill(Number(t))); });
  assertEquals(calls, [16, 16, 3]);
  assertEquals(out.map((v) => v[0]), Array.from({ length: 35 }, (_, i) => i));
});
Deno.test("차원이 2048 이 아니면 멈춘다", async () => {
  await assertRejects(() => embedBatches(["a"], async () => [[1, 2]]));
});
