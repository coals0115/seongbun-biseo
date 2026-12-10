// 임시 검색 평가 함수. 서비스와 같은 임베딩 모델·채팅 모델·DB 를 쓴다(documents 는 공개 표라 anon 키로 읽는다).
// 비밀값 EVAL_TOKEN 이 있어야 하며, 평가가 끝나면 함수를 지우고 비밀값을 해제한다(docs/eval-log.md)
import { createClient } from "@supabase/supabase-js";
import { nvidiaChat } from "../chat/lib/chat_model.ts";
import { nvidiaEmbedder } from "../chat/lib/embed.ts";
import { llmReranker } from "../chat/lib/rerank.ts";
import { supabaseStore } from "../chat/lib/supabase_store.ts";
import { makeEvalHandler } from "./handler.ts";

const apiKey = Deno.env.get("NVIDIA_API_KEY");
if (!apiKey) throw new Error("NVIDIA_API_KEY 가 없다");
const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function corpus() {
  const out: { id: string; title: string; content: string }[] = [];
  for (let from = 0;; from += 1000) {
    const { data, error } = await client.from("documents").select("id, title, content")
      .not("embedding", "is", null).order("id").range(from, from + 999);
    if (error) throw new Error(`documents 읽기 실패: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

Deno.serve(makeEvalHandler({
  token: Deno.env.get("EVAL_TOKEN"),
  store: supabaseStore(client),
  embed: nvidiaEmbedder(apiKey),
  rerank: llmReranker(nvidiaChat(apiKey, 0)),
  corpus,
}));
