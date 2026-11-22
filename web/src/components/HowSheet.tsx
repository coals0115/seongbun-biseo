// 「이 결과를 어떻게 찾았나」 (프로토타입 HOW·openHow). 성분·제품 화면에서 여는 고정 설명.
// 물어보기 답의 실제 단계(progress·도구 파트)는 물어보기 시트가 따로 그린다
import type { Judgement } from "@core/mod.ts";
import { Sheet } from "./layout";

type Kind = "rag" | "db" | "llm" | "chk";
type Step = [string, Kind, string];

export const HOW: Record<string, Step[]> = {
  pdrn: [["질문 이해", "llm", "성분 효과 질문이라 근거를 찾아야 한다고 판단"], ["성분사전에서 PDRN 찾기", "rag", "「연어」「DNA」 설명 문단"], ["논문 초록에서 효과 근거 찾기", "rag", "「재생」을 wound healing, collagen 같은 영어 단어로도 찾음"], ["이 성분이 든 제품 찾기 · 판정", "db", "성분 = 소듐디엔에이, 내 기준으로 규칙 검사"], ["근거 검사", "chk", "문장마다 출처가 그 말을 하는지 확인 → 통과"]],
  nia: [["논문 초록에서 효과 근거 찾기", "rag", "「피지」「붉은기」를 sebum, erythema 문단으로 찾음"], ["이 성분이 든 제품 찾기", "db", "성분 = 나이아신아마이드"], ["전성분 가져오기 · 판정", "db", "켜 둔 기준 그대로 규칙 검사"], ["근거 검사", "chk", "효과 문장의 출처 확인 → 통과"]],
  vc: [["논문 초록에서 형태별 근거 찾기", "rag", "순수 비타민C와 유도체의 흡수·효과 문단(Pinnell 2001 등)"], ["같은 형태끼리 묶기", "db", "아스코빅애씨드 / 에틸아스코빌에텔을 따로"], ["함량 확인", "db", "제품명 % 또는 고시 원료 기능성(에틸아스코빌에텔 1-2%). 둘 다 없으면 함량 모름"], ["ml당 가격 계산 · 판정", "db", "내 기준 통과한 것만 가격순"], ["근거 검사", "chk", "「유도체도 똑같다」처럼 근거보다 센 문장을 고쳐 쓰게 함"]],
  ret: [["논문 초록에서 형태별 근거 찾기", "rag", "레티놀·레티날·레티닐팔미테이트의 효과 농도 문단(Duell 1997)"], ["같은 형태끼리 묶기", "db", "레티놀 / 레티닐팔미테이트를 따로"], ["함량 확인", "db", "제품명 % 또는 고시 원료 기능성(레티놀 2,500IU/g). 둘 다 없으면 함량 모름"], ["ml당 가격 계산 · 판정", "db", "내 기준 통과한 것만 가격순, 0.25% 넘으면 「더 늘지 않음」 표시"], ["근거 검사", "chk", ""]],
  care: [["상태 되묻기", "llm", "「뾰루지 났어」만으로는 처치를 정할 수 없어 상태를 고르게 함(멀티턴)"], ["상태별 처치 근거 찾기", "rag", "처치 리서치·습윤 상처 치유·AAD 2024 가이드라인 문단"], ["붙일 것·바를 것 찾기", "db", "의약외품·의료기기·일반의약품은 식약처 공공 API, 화장품은 수집 DB"], ["내 기준 + 안전 규칙 판정", "db", "스테로이드 같은 안전 규칙은 내 기준과 상관없이 늘 켜 둠"], ["위험 신호 확인", "llm", "깊고 아픈 덩어리면 집 처치 대신 피부과 안내"], ["근거 검사", "chk", "처치 문장마다 출처 확인 → 통과"]],
  routine: [["고민에 맞는 성분 찾기", "db", "고민마다 근거가 있는 성분 목록과 화장대 전성분을 맞춰 봄"], ["활성 성분 뽑기", "db", "레티놀·AHA·비타민C·BPO·나이아신아마이드"], ["성분 이름으로 되는 규칙 검사", "db", "AHA → 다음 날 아침 선크림, 레티놀 → 저녁. 이름만으로 판단되는 것만"], ["「같이 쓰면 안 된다」 주장의 근거 찾기", "rag", "논문·학회 문단을 찾아 근거 있음 / 약함 / 없음 / 반증됨 / 제형에 따라 다름으로 나눔"], ["제형 정보가 필요한지 판단", "llm", "BPO+레티노이드, 비타민C처럼 함량·pH에 따라 갈리는 건 단정하지 않음"], ["루틴 짜기", "llm", "시간대, 순서, 레티놀·AHA 날 나누기"], ["근거 검사", "chk", "「같이 쓰면 안 돼요」처럼 근거보다 세게 쓴 문장을 고쳐 쓰게 함"]],
  prod: [["링크나 이름으로 제품 찾기", "db", "미리 모아 둔 제품 DB"], ["전성분 가져오기 · 판정", "db", "내 기준으로 규칙 검사 → 걸린 성분 표시"], ["걸린 성분이 왜 문제인지 찾기", "rag", "고시 별표, 착향제 연구, 면포 유발 근거 문단"], ["설명 쓰기", "llm", "찾은 문단만 보고 쓰라고 지시"], ["근거 검사", "chk", ""]],
};

const KIND_LABEL: Record<Kind, string> = { rag: "RAG", db: "DB", llm: "LLM", chk: "CHECK" };

export function HowSheet({ topic, judgement, onClose }: { topic: string; judgement?: Judgement; onClose: () => void }) {
  let st = HOW[topic] ?? [];
  if (topic === "prod" && judgement) {
    const c = judgement.found.find((f) => f.rule.kind === "cut");
    const o = judgement.found.find((f) => f.rule.kind === "out");
    st = st.map((x) =>
      x[1] === "chk"
        ? [
          x[0],
          x[1],
          c
            ? `「${c.items[0]} 때문에 여드름이 난다」처럼 세게 쓴 문장을 「근거 약함」으로 고쳐 쓰게 함`
            : o
            ? `「${o.items[0]}」이 정말 ${o.rule.label} 목록에 있는지 출처로 다시 확인`
            : "문장마다 출처가 그 말을 하는지 확인 → 통과",
        ]
        : x
    );
  }
  return (
    <Sheet title="이 결과를 어떻게 찾았나" onClose={onClose}>
      <ol className="steps">
        {st.map(([t, k, d], i) => (
          <li className="step" key={i}>
            <span className="n">{i + 1}</span>
            <div>
              <div className="t">
                {t}
                <span className={`kind ${k}`}>{KIND_LABEL[k]}</span>
              </div>
              <div className="d">{d}</div>
            </div>
          </li>
        ))}
      </ol>
      <p className="note">
        <span className="kind rag">RAG</span> 미리 넣어 둔 근거 문서에서 뜻으로 찾기 · <span className="kind db">DB</span>{" "}
        제품 조회와 규칙 검사 · <span className="kind chk">CHECK</span> 근거 검사 에이전트
      </p>
    </Sheet>
  );
}

export function HowLink({ onClick }: { onClick: () => void }) {
  return <button type="button" className="how" onClick={onClick}>이 결과를 어떻게 찾았나</button>;
}
