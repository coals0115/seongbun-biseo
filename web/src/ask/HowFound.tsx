// 「이 결과를 어떻게 찾았나」: 물어보기 답 하나가 실제로 거친 단계.
// data-progress(useChat onData 로만 온다, 분류 결과)와 메시지에 남은 도구·되묻기·처치·근거 검사 파트로 만든다
import { useState } from "react";
import type { UIMessage } from "ai";
import { dataOf, sealOf, type GroundData } from "./ground";

export type Progress =
  | { step: "classify"; route?: string; layer: number; error?: boolean }
  | { tool: string }
  | { step: "error"; kind: string };

type Kind = "rag" | "db" | "llm" | "chk";
type Step = [string, Kind, string];

const ROUTE: Record<string, string> = {
  evidence: "성분 효과·근거 질문",
  products: "성분이 든 제품 찾기",
  category: "종류별 제품 찾기",
  product: "제품 하나 보기",
  routine: "루틴·같이 쓰기",
  trouble: "트러블 처치",
  mark: "자국·색소",
  derm: "피부과 안내",
  other: "화장품 밖 질문·인사 → 안내",
};
const LAYER: Record<number, string> = { 0: "분류 실패", 1: "키워드 규칙", 2: "예시 문장과 비교(임베딩)", 3: "LLM 분류" };

const TOOL: Record<string, [string, Kind]> = {
  searchEvidence: ["근거 문서 검색(RAG)", "rag"],
  concernIngredients: ["고민에 맞는 성분 찾기", "db"],
  findProducts: ["성분이 든 제품 찾기 · 판정", "db"],
  findCategory: ["종류별 제품 찾기 · 판정", "db"],
  getProduct: ["제품 찾기 · 판정", "db"],
  checkRoutine: ["루틴·같이 쓰기 규칙 검사", "db"],
  checkIngredients: ["붙여 넣은 전성분 판정", "db"],
  careFor: ["처치표 찾기", "db"],
};

const KIND_LABEL: Record<Kind, string> = { rag: "RAG", db: "DB", llm: "LLM", chk: "CHECK" };

const brief = (x: unknown) => {
  if (!x || typeof x !== "object") return "";
  return Object.entries(x as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
    .join(" · ");
};

/** 단계 목록. 순서는 분류 → 메시지 파트 순서 */
export function howSteps(progress: Progress[], message: UIMessage | undefined): Step[] {
  const steps: Step[] = [];
  for (const p of progress) {
    if ("step" in p && p.step === "classify") {
      // 1층은 낱말 규칙, 2층은 예시 문장 임베딩 비교, 3층은 LLM
      steps.push([
        "질문 분류",
        p.layer === 3 ? "llm" : p.layer === 2 ? "rag" : "db",
        p.error ? "분류하지 못해 근거 검색으로 넘어감" : `${ROUTE[p.route ?? ""] ?? p.route} (${LAYER[p.layer] ?? p.layer})`,
      ]);
    }
  }
  // 고정 글(키 없음 문장 등)은 근거 검사를 거치지 않으므로 그 글의 검사 결과는 단계로 안 보인다
  const fixed = new Set(
    (message?.parts ?? []).map(sealOf).filter((s) => s?.kind === "fixed").map((s) => s!.id),
  );
  for (const part of message?.parts ?? []) {
    if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
      const t = part as { toolName?: string; type: string; input?: unknown; state?: string };
      const name = t.toolName ?? t.type.slice(5);
      const [label, kind] = TOOL[name] ?? [name, "db" as Kind];
      steps.push([label, kind, brief(t.input) + (t.state === "output-error" ? " · 실패" : "")]);
      continue;
    }
    if (part.type === "data-ask") steps.push(["상태 되묻기", "llm", "상태마다 처치가 달라서 먼저 물어봄"]);
    if (part.type === "data-care") steps.push(["처치표 찾기", "db", "고른 상태의 처치 순서와 하지 말 것"]);
    const g = dataOf<GroundData>(part, "ground");
    if (!g || g.preamble || g.empty || g.fixed || fixed.has(g.draftId)) continue;
    if (g.error) steps.push(["근거 검사", "chk", "오류가 나서 답을 숨김"]);
    else if (g.pass && Array.isArray(g.scrubbed)) {
      // scrubbed 가 빈 목록이면 지운 문장 없이 글만 바뀐 것이다(다시 쓴 답에서 답 문장이 빠져 「근거를 못 찾았어요」를 붙임)
      const how = g.fallback
        ? "다시 쓴 답도 출처와 맞지 않아 기본 안내로 바꿈"
        : g.scrubbed.length
        ? `출처와 맞지 않는 문장 ${g.scrubbed.length}개를 지움`
        : "출처로 확인되지 않은 답 문장을 빼고 근거를 못 찾았다고 밝힘";
      steps.push(["근거 검사", "chk", how]);
    } else if (g.pass) steps.push(["근거 검사", "chk", g.replaces ? "다시 쓴 답을 출처와 대조 → 통과" : "문장마다 출처와 대조 → 통과"]);
    else steps.push(["근거 검사", "chk", `출처와 맞지 않는 문장 ${g.unsupported?.length ?? 0}개 → 다시 씀`]);
  }
  if (progress.some((p) => "step" in p && p.step === "error")) steps.push(["오류", "chk", "답을 끝까지 만들지 못함"]);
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
