// 「이 결과를 어떻게 찾았나」: 물어보기 답 하나가 실제로 거친 단계.
// data-progress(useChat onData 로만 온다, 분류 결과)와 메시지에 남은 도구·되묻기·트러블 안내·근거 검사 파트로 만든다
import { useState } from "react";
import type { UIMessage } from "ai";
import { dataOf, sealOf, type GroundData } from "./ground";

export type Progress =
  | { step: "classify"; route?: string; layer: number; error?: boolean }
  | { tool: string }
  | { step: "error"; kind: string };

type Kind = "rag" | "db" | "llm" | "chk";
type Step = [string, Kind, string];

// 화면에 보이는 말은 성분을 모르는 사람이 읽는다. LLM·DB·RAG 같은 낱말과 도구 인자 이름(category: …)을 쓰지 않는다
// (2026-12-07 시찰: 「LLM」, 「DB」, 「CHECK」, 「category: 클렌징폼」이 18줄 나왔다)
const ROUTE: Record<string, string> = {
  evidence: "성분의 효과와 근거를 묻는 질문으로 읽었어요",
  products: "어떤 성분이 든 제품을 찾는 질문으로 읽었어요",
  category: "제품을 골라 달라는 질문으로 읽었어요",
  product: "제품 하나를 봐 달라는 질문으로 읽었어요",
  routine: "같이 쓰기·바르는 때를 묻는 질문으로 읽었어요",
  trouble: "지금 난 트러블을 어떻게 할지 묻는 질문으로 읽었어요",
  mark: "자국·색소를 묻는 질문으로 읽었어요",
  derm: "의사가 봐야 하는 질문이라 피부과를 안내했어요",
  other: "화장품 밖의 질문이라 쓰는 법을 안내했어요",
};

const TOOL: Record<string, [string, Kind]> = {
  searchEvidence: ["논문과 식약처 기준에서 근거를 찾았어요", "rag"],
  concernIngredients: ["그 고민에 쓰는 성분을 찾았어요", "db"],
  findProducts: ["그 성분이 든 제품을 찾아 내 기준으로 확인했어요", "db"],
  findCategory: ["제품을 찾아 내 기준으로 확인했어요", "db"],
  getProduct: ["제품의 전성분을 내 기준으로 확인했어요", "db"],
  checkRoutine: ["아침·저녁 어디에 쓰는지, 같이 써도 되는지 확인했어요", "db"],
  checkIngredients: ["붙여 넣은 전성분을 내 기준으로 확인했어요", "db"],
  careFor: ["상태에 맞는 할 일을 찾았어요", "db"],
};

const KIND_LABEL: Record<Kind, string> = { rag: "출처", db: "제품 정보", llm: "질문 읽기", chk: "확인" };

/** 도구 입력에서 사람이 읽을 것만 한국어로: 무엇으로 찾았나 */
const INPUT_LABEL: Record<string, string> = {
  query: "찾은 말",
  ingredient: "성분",
  category: "종류",
  concern: "고민",
  maxPrice: "최대 가격",
};
const brief = (x: unknown) => {
  if (!x || typeof x !== "object") return "";
  return Object.entries(x as Record<string, unknown>)
    .filter(([k, v]) => k in INPUT_LABEL && v != null && v !== "")
    .map(([k, v]) => `${INPUT_LABEL[k]}: ${k === "maxPrice" && typeof v === "number" ? `${v.toLocaleString("ko-KR")}원` : String(v)}`)
    .join(" · ");
};

/** 단계 목록. 순서는 질문 읽기 → 찾은 것(같은 일은 한 줄로) → 확인. 근거 확인은 마지막 결과 한 줄만 */
export function howSteps(progress: Progress[], message: UIMessage | undefined): Step[] {
  const steps: Step[] = [];
  for (const p of progress) {
    if ("step" in p && p.step === "classify") {
      steps.push([
        "질문을 읽었어요",
        p.layer === 3 ? "llm" : p.layer === 2 ? "rag" : "db",
        p.error ? "질문 종류를 가리지 못해 근거부터 찾았어요" : ROUTE[p.route ?? ""] ?? "",
      ]);
    }
  }
  // 고정 글(키 없음 문장 등)은 근거 검사를 거치지 않으므로 그 글의 검사 결과는 단계로 안 보인다
  const fixed = new Set(
    (message?.parts ?? []).map(sealOf).filter((s) => s?.kind === "fixed").map((s) => s!.id),
  );
  let check: Step | null = null;
  for (const part of message?.parts ?? []) {
    if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
      const t = part as { toolName?: string; type: string; input?: unknown; state?: string };
      const name = t.toolName ?? t.type.slice(5);
      const [label, kind] = TOOL[name] ?? ["필요한 자료를 찾았어요", "db" as Kind];
      const d = brief(t.input) + (t.state === "output-error" ? " · 불러오지 못했어요" : "");
      // 같은 일을 여러 번 했으면 한 줄로 모은다
      const same = steps.find((x) => x[0] === label);
      if (same) same[2] = [same[2], d].filter(Boolean).join(" / ");
      else steps.push([label, kind, d]);
      continue;
    }
    // 답 뒤의 「이어서 물어보기」 버튼(chat/prompts.ts NEXT_QUESTION)은 찾는 단계가 아니다
    if (part.type === "data-ask" && dataOf<{ question: string }>(part, "ask")?.question !== "이어서 물어보기") {
      steps.push(["상태를 먼저 물었어요", "llm", "상태마다 할 일이 달라요"]);
    }
    if (part.type === "data-care") steps.push(["상태에 맞는 할 일을 찾았어요", "db", "할 일 순서와 하지 말 것"]);
    const g = dataOf<GroundData>(part, "ground");
    if (!g || g.preamble || g.empty || g.fixed || fixed.has(g.draftId)) continue;
    const title = "답을 출처와 맞춰 봤어요";
    if (g.error) check = [title, "chk", "확인하다 문제가 생겨 답을 보여 드리지 않았어요"];
    else if (g.pass && Array.isArray(g.scrubbed)) {
      const how = g.fallback
        ? "출처로 확인되지 않는 내용이 많아 답을 내지 않았어요"
        : g.scrubbed.length
        ? `출처로 확인되지 않는 문장 ${g.scrubbed.length}개를 뺐어요`
        : "출처로 확인되지 않는 답은 빼고 근거를 못 찾았다고 밝혔어요";
      check = [title, "chk", how];
    } else if (g.pass) check = [title, "chk", g.replaces ? "확인되지 않는 문장을 고친 뒤 다시 맞춰 봤어요" : "문장마다 출처와 맞았어요"];
    else check = [title, "chk", "확인되지 않는 문장이 있어 고쳐 썼어요"];
  }
  if (check) steps.push(check);
  if (progress.some((p) => "step" in p && p.step === "error")) steps.push(["답을 끝까지 만들지 못했어요", "chk", ""]);
  return steps;
}

export function HowFound({ progress, message }: { progress: Progress[]; message: UIMessage | undefined }) {
  const [open, setOpen] = useState(false);
  const steps = howSteps(progress, message);
  if (!steps.length) return null;
  return (
    <div className="howfound">
      <button type="button" className="how" aria-expanded={open} onClick={() => setOpen(!open)}>
        이 결과를 어떻게 찾았나요
      </button>
      {open
        ? (
          <ol className="steps">
            {steps.map(([t, k, d], i) => (
              <li className="step" key={i}>
                <span className="n">{i + 1}</span>
                <div>
                  <div className="t">
                    {t}
                    <span className={`kind ${k}`}>{KIND_LABEL[k]}</span>
                  </div>
                  {d ? <div className="d">{d}</div> : null}
                </div>
              </li>
            ))}
          </ol>
        )
        : null}
    </div>
  );
}
