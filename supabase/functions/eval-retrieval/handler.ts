// 임시 검색 평가 함수의 요청 처리. 평가가 끝나면 함수를 지우고 EVAL_TOKEN 을 해제한다.
// 서비스의 searchEvidence 를 구성만 바꿔 그대로 부른다(성분 이름으로 한 번 더 찾는 단계까지 같다)
import { searchEvidence } from "../chat/tools.ts";
import type { Embedder } from "../chat/lib/embed.ts";
import type { Reranker } from "../chat/lib/rerank.ts";
import type { DocHit, Store } from "../chat/lib/store.ts";

export interface EvalDeps {
  token: string | undefined;
  store: Store;
  embed: Embedder;
  rerank: Reranker;
  /** 임베딩이 있는 documents 조각 전부(공개 표) */
  corpus: () => Promise<{ id: string; title: string; content: string }[]>;
}

const MODES = ["vector", "hybrid", "rerank"] as const;
type Mode = (typeof MODES)[number];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** 글이 같은지를 걸린 시간으로 알 수 없게 비교한다 */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
}

export function makeEvalHandler(deps: EvalDeps): (req: Request) => Promise<Response> {
  return async (req) => {
    if (!deps.token || !same(req.headers.get("authorization") ?? "", `Bearer ${deps.token}`)) {
      return json({ error: "unauthorized" }, 401);
    }
    if (req.method !== "POST") return json({ error: "POST 만 받는다" }, 405);
    const body = await req.json().catch(() => null) as { query?: unknown; mode?: unknown } | null;
    try {
      if (body?.mode === "corpus") return json({ docs: await deps.corpus() });
      const mode = body?.mode as Mode;
      const query = typeof body?.query === "string" ? body.query.trim().slice(0, 500) : "";
      if (!MODES.includes(mode) || !query) return json({ error: "mode(vector|hybrid|rerank|corpus)와 query 가 필요하다" }, 400);

      // 임계값을 정할 때 쓰는 값: 원래 질문으로 한 첫 검색의 최고 코사인 유사도
      let topSimilarity: number | null = null;
      const seen = (hits: DocHit[]) => {
        if (topSimilarity === null) topSimilarity = hits.length ? Math.max(...hits.map((h) => h.similarity)) : 0;
        return hits;
      };
      const store: Store = {
        ...deps.store,
        searchDocs: async (...a) => seen(await deps.store.searchDocs(...a)),
        searchHybrid: async (...a) => seen(await deps.store.searchHybrid(...a)),
      };
      let rerankFailed = false;
      const rerank: Reranker = async (q, hits) => {
        try {
          return await deps.rerank(q, hits);
        } catch (e) {
          rerankFailed = true;
          throw e;
        }
      };
      const started = performance.now();
      const { hits } = await searchEvidence(
        { store, embed: deps.embed, rules: new Set(), evidence: { mode, minTopSimilarity: null }, rerank },
        { query },
      );
      return json({ hits, topSimilarity, rerankFailed, ms: Math.round(performance.now() - started) });
    } catch (e) {
      return json({ error: (e instanceof Error ? e.message : "Error").slice(0, 200) }, 502);
    }
  };
}
