import { assert, assertEquals } from "@std/assert";
import { logError, logInfo } from "./log.ts";

function capture(fn: () => void): string[] {
  const lines: string[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => lines.push(a.map(String).join(" "));
  try {
    fn();
  } finally {
    console.error = orig;
  }
  return lines;
}

Deno.test("logError: 한 줄 JSON(fn·event·error.name·error.message·추가 값·시각)", () => {
  const lines = capture(() => logError("graph_error", new RangeError("too deep"), { kind: "recursion" }));
  assertEquals(lines.length, 1);
  const rec = JSON.parse(lines[0]);
  assertEquals(rec.level, "error");
  assertEquals(rec.fn, "chat");
  assertEquals(rec.event, "graph_error");
  assertEquals(rec.kind, "recursion");
  assertEquals(rec.error.name, "RangeError");
  assertEquals(rec.error.message, "too deep");
  assert(typeof rec.error.stack === "string" && rec.error.stack.split("\n").length <= 6);
  assert(!Number.isNaN(Date.parse(rec.at)));
});

Deno.test("logError: Error 가 아닌 값도 message 로 남긴다", () => {
  const rec = JSON.parse(capture(() => logError("tool_error", "boom", { tool: "findProducts" }))[0]);
  assertEquals(rec.error, { name: "NonError", message: "boom" });
  assertEquals(rec.tool, "findProducts");
});

Deno.test("logInfo: 한 줄 JSON(level info·fn·event·추가 값·시각)", () => {
  const lines: string[] = [];
  const orig = console.log;
  console.log = (...a: unknown[]) => lines.push(a.map(String).join(" "));
  try {
    logInfo("tone_trace", { trace: ["검색: a\nb"] });
  } finally {
    console.log = orig;
  }
  assertEquals(lines.length, 1);
  assert(!lines[0].includes("\n"));
  const rec = JSON.parse(lines[0]);
  assertEquals([rec.level, rec.fn, rec.event], ["info", "chat", "tone_trace"]);
  assertEquals(rec.trace, ["검색: a\nb"]);
  assert(!Number.isNaN(Date.parse(rec.at)));
});
