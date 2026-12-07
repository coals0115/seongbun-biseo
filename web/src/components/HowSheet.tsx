// 「이 결과를 어떻게 찾았나」 (프로토타입 HOW·openHow). 성분·제품·화장대·처치 화면에서 여는 고정 설명.
// 이 화면들은 AI 를 부르지 않는다: 제품 DB 를 읽고, 판정 코어로 규칙을 검사하고, 판정표에 적어 둔 출처 이름을 보여 줄 뿐이다.
// 물어보기 답의 실제 단계(progress·도구 파트)는 물어보기 시트가 따로 그린다(HowFound)
import { TOPIC, type Judgement } from "@core/mod.ts";
import { Sheet } from "./layout";

type Kind = "db" | "rule" | "src";
type Step = [string, Kind, string];

const TABLE: Step = [
  "성분 근거표 읽기",
  "src",
  "성분표에서 쓰임새별 근거 등급과 출처(예: 임상 연구)를 가져옴",
];
const VALUE = (form: string, amount: string): Step[] => [
  TABLE,
  ["같은 형태끼리 묶기", "db", `전성분에서 활성 성분의 형태를 찾아 나눔(${form})`],
  ["함량 확인", "db", `제품명에 적힌 % 또는 기능성 고시 함량(${amount}). 둘 다 없으면 함량 모름`],
  ["내 기준 판정 · ml당 가격", "rule", "내 기준과 안전 규칙으로 전성분을 검사하고, 통과한 제품을 ml당 가격순으로 정렬. 연구 범위를 벗어난 함량은 따로 표시"],
];

export const HOW: Record<string, Step[]> = {
  pdrn: [
    TABLE,
    ["이 성분이 든 제품 찾기", "db", "전성분에 소듐디엔에이가 든 제품"],
    ["내 기준으로 판정", "rule", "내 기준과 안전 규칙으로 전성분을 검사해 통과·감점·제외로 나눔"],
  ],
  nia: VALUE("나이아신아마이드", "나이아신아마이드 2-5%"),
  vc: VALUE("아스코빅애씨드 / 에틸아스코빌에텔 등", "에틸아스코빌에텔 1-2%"),
  ret: VALUE("레티놀 / 레티닐팔미테이트", "레티놀 2,500IU/g"),
  care: [
    ["처치표 읽기", "src", "고른 상태의 할 일과 하지 말 것을 처치표에서 가져옴"],
    ["약국·병원에서 물어볼 것", "src", "처치표의 출처(예: AAD 2024)를 함께 표시"],
    ["피부과 안내", "rule", "깊고 아픈 덩어리처럼 집에서 다루기 어려운 상태는 피부과로 안내"],
  ],
  routine: [
    ["화장대 제품 읽기", "db", "담은 제품의 전성분을 가져옴"],
    ["고민에 맞는 성분 맞춰 보기", "rule", "고민별 성분 목록과 화장대 전성분을 비교"],
    ["루틴 짜기", "rule", "레티놀·AHA·비타민C·BPO·나이아신아마이드를 찾아 규칙에 따라 시간대·순서·요일을 나눔"],
    ["같이 쓸 때 지킬 것", "src", "조합표의 근거 등급(근거 있음 / 약함 / 없음 / 반증됨 / 제형에 따라 다름)과 출처를 표시"],
  ],
  prod: [
    ["링크나 이름으로 제품 찾기", "db", "올리브영 제품 목록에서 찾음"],
    ["전성분 규칙 검사", "rule", "내 기준과 안전 규칙의 성분 목록을 전성분과 비교"],
    ["걸린 규칙 이름 보여 주기", "src", "걸린 규칙의 이름과 기준을 표시"],
  ],
};

const KIND_LABEL: Record<Kind, string> = { db: "데이터", rule: "규칙", src: "출처" };
// 색은 기존 칩 모양을 쓴다
const KIND_CLASS: Record<Kind, string> = { db: "db", rule: "chk", src: "rag" };

export function HowSheet({ topic, judgement, onClose }: { topic: string; judgement?: Judgement; onClose: () => void }) {
  // 따로 적어 두지 않은 성분 주제는 전성분 표기로 제품을 찾는 같은 순서다
  const inci = TOPIC[topic]?.inci;
  let st: Step[] = HOW[topic] ?? (inci
    ? [
      ["성분 근거표 읽기", "src", "성분표에서 쓰임새별 근거 등급과 출처 논문을 가져옴"],
      ["이 성분이 든 제품 찾기", "db", `전성분에 ${inci.slice(0, 3).join(" · ")}${inci.length > 3 ? " 등" : ""}이 든 제품`],
      ["내 기준으로 판정", "rule", "내 기준과 안전 규칙으로 전성분을 검사해 통과·감점·제외로 나눔"],
    ]
    : []);
  if (topic === "prod" && judgement) {
    const f = judgement.found.find((x) => x.rule.kind === "out") ?? judgement.found.find((x) => x.rule.kind === "cut");
    st = st.map((x) =>
      x[1] === "rule"
        ? [
          x[0],
          x[1],
          f
            ? `‘${f.items[0]}’이 ‘${f.rule.label}’ 목록에 있어 ${f.rule.kind === "out" ? "제외" : "감점"}`
            : "내 기준에 걸린 성분이 없어 통과",
        ]
        : x
    );
  }
  return (
    <Sheet title="이 결과를 어떻게 찾았나요" onClose={onClose}>
      <ol className="steps">
        {st.map(([t, k, d], i) => (
          <li className="step" key={i}>
            <span className="n">{i + 1}</span>
            <div>
              <div className="t">
                {t}
                <span className={`kind ${KIND_CLASS[k]}`}>{KIND_LABEL[k]}</span>
              </div>
              <div className="d">{d}</div>
            </div>
          </li>
        ))}
      </ol>
      <p className="note">
        <span className="kind db">데이터</span> 제품 목록 읽기 · <span className="kind chk">규칙</span> 내 기준으로 전성분 검사 ·{" "}
        <span className="kind rag">출처</span> 판정표의 출처. 이 화면은 AI 없이 규칙으로만 판정해요.
      </p>
    </Sheet>
  );
}

export function HowLink({ onClick }: { onClick: () => void }) {
  return <button type="button" className="how" onClick={onClick}>이 결과를 어떻게 찾았나요</button>;
}
