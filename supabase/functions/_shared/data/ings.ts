import data from "./prototype.json" with { type: "json" };
import type { Grade } from "./topics.ts";

export const ING: Record<string, { text: string; source: string; grade?: Grade }> = Object.fromEntries(
  Object.entries(data.ING as unknown as Record<string, [string, string, Grade?]>).map(([k, [text, source, grade]]) => [
    k,
    grade === undefined ? { text, source } : { text, source, grade },
  ]),
);
