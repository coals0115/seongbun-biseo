// 응답 캐시(13주차). LangChain 모델 캐시 자리에 꽂아, 「그 호출의 입력 전체 + 옵션」이 똑같을 때만 저장된 답을 쓴다.
// 사용자 기준·보는 제품·도구 결과·대화가 다르면 입력이 달라 키가 다르다. 의미가 비슷한 질문에는 쓰지 않는다
import { BaseCache, deserializeStoredGeneration, serializeGeneration } from "@langchain/core/caches";
import type { Generation } from "@langchain/core/outputs";
import { cacheKey, cacheRow, readCache, writeCache } from "./cache_db.ts";
import type { CacheDb, CacheRow } from "./cache_db.ts";
import { EMBED_MODEL } from "./embed.ts";
import type { Embedder } from "./embed.ts";
import { background } from "./service.ts";

type Stored = Parameters<typeof deserializeStoredGeneration>[0];

/**
 * 저장된 메시지 id 를 뗀다. 그대로 쓰면 화면의 글 파트(이번 실행의 run-id)와 근거 검사 결과의 draftId 가 어긋나
 * 통과한 답이 화면에 안 나온다
 */
const withoutId = (g: Stored): Stored => g.message ? { ...g, message: { ...g.message, data: { ...g.message.data, id: undefined } } } : g;

/**
 * llmKey 는 모델 매개변수·도구 정의·tool_choice·출력 형식을 담은 글이다. LangGraph 가 호출 옵션에 넣는
 * executionInfo(실행마다 새 checkpoint·task id)도 거기 들어가서, 빼지 않으면 한 번도 안 맞는다
 */
const chatKey = (prompt: string, llmKey: string) => cacheKey(llmKey.replace(/(^|,)executionInfo:\{[^{}]*\}/, ""), prompt);

/** 요청 하나의 캐시. 새 답은 바로 쓰지 않고 모아 두었다가, 요청이 끝까지 통과했을 때만 flush 한다 */
export class RequestCache extends BaseCache<Generation[]> {
  private pending = new Map<string, CacheRow>();
  private dropped = false;
  /** 한 번 실패하면 이 요청에서는 더 읽지 않는다(느린 DB 를 호출마다 기다리지 않게) */
  private down = false;

  constructor(private db: CacheDb, private userId: string) {
    super();
  }

  async read(key: string): Promise<unknown> {
    if (this.down) return null;
    try {
      return await readCache(this.db, key);
    } catch {
      this.down = true;
      return null;
    }
  }

  /** 임베딩처럼 틀릴 일이 없는 값은 바로 쓴다 */
  writeNow(key: string, kind: CacheRow["kind"], value: unknown): void {
    if (!this.down) background(writeCache(this.db, [cacheRow(key, kind, value, this.userId)]));
  }

  async lookup(prompt: string, llmKey: string): Promise<Generation[] | null> {
    const value = await this.read(await chatKey(prompt, llmKey));
    // 여기서 던지면 모델 호출이 실패하므로, 모양이 깨진 값은 없는 것으로 본다
    try {
      return Array.isArray(value) ? value.map((g) => deserializeStoredGeneration(withoutId(g))) : null;
    } catch {
      return null;
    }
  }

  async update(prompt: string, llmKey: string, value: Generation[]): Promise<void> {
    const key = await chatKey(prompt, llmKey);
    this.pending.set(key, cacheRow(key, "chat", value.map(serializeGeneration), this.userId));
  }

  /** 근거 검사 실패·다시 쓰기·지우기·오류·끊김: 이 요청의 것을 통째로 버린다 */
  discard(): void {
    this.dropped = true;
  }

  async flush(): Promise<void> {
    if (!this.dropped) await writeCache(this.db, [...this.pending.values()]);
  }
}

/** 질문(query) 임베딩만 글마다 캐시한다. 문서(passage)는 그대로 부른다 */
export function cachedEmbedder(base: Embedder, cache: RequestCache): Embedder {
  return async (texts, kind, meta) => {
    if (kind !== "query") return await base(texts, kind, meta);
    const keys = await Promise.all(texts.map((t) => cacheKey("embed", EMBED_MODEL, kind, t)));
    const found = await Promise.all(keys.map((k) => cache.read(k)));
    const missing = texts.map((_, i) => i).filter((i) => !Array.isArray(found[i]));
    if (meta) meta.hits += texts.length - missing.length;
    const fresh = missing.length ? await base(missing.map((i) => texts[i]), kind, meta) : [];
    missing.forEach((i, n) => {
      found[i] = fresh[n];
      cache.writeNow(keys[i], "embed", fresh[n]);
    });
    return found as number[][];
  };
}
