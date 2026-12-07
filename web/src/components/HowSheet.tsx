// 「이 결과를 어떻게 찾았나」 (프로토타입 HOW·openHow). 성분·제품·화장대·트러블 화면에서 여는 고정 설명.
// 이 화면들은 AI 를 부르지 않는다: 제품 DB 를 읽고, 코어가 내 기준과 안전 규칙으로 전성분을 확인하고, 적어 둔 출처 이름을 보여 줄 뿐이다.
// 물어보기 답의 실제 단계(progress·도구 파트)는 물어보기 시트가 따로 그린다(HowFound).
// 설명은 화면 말로 쓴다: 해요체 문장으로, 내부 표 이름(성분표·처치표·조합표·판정표)과 「검사」, 「고시」 없이
import { TOPIC, type Judgement } from "@core/mod.ts";
import { withIGa } from "../lib/words";
import { Sheet } from "./layout";

type Kind = "db" | "rule" | "src";
type Step = [string, Kind, string];

const CHECKED = "내 기준과 안전 규칙으로 전성분을 확인해 통과·감점·제외로 나눴어요";
const TABLE: Step = [
  "성분 근거 읽기",
  "src",
  "이 성분이 어디에 효과가 있는지, 근거가 얼마나 센지 정리해 둔 내용을 가져왔어요",
];
const VALUE = (form: string, amount: string): Step[] => [
  TABLE,
  ["같은 형태끼리 묶기", "db", `전성분에서 이 성분이 어떤 형태로 들었는지 찾아 나눴어요(${form})`],
  ["함량 확인", "db", `제품 이름에 적힌 %나 식약처가 기능성 화장품에 정한 함량(${amount})을 봤어요. 둘 다 없으면 함량 모름이에요.`],
  [
    "내 기준으로 확인 · ml당 가격",
    "rule",
    "내 기준과 안전 규칙으로 전성분을 확인했어요. 통과한 제품을 ml당 가격이 낮은 순서로 놓았어요. 연구로 확인된 함량을 벗어난 제품은 따로 표시해요.",
  ],
];

export const HOW: Record<string, Step[]> = {
  pdrn: [
    TABLE,
    ["이 성분이 든 제품 찾기", "db", "전성분에 소듐디엔에이가 든 제품을 찾았어요"],
    ["내 기준으로 확인", "rule", CHECKED],
  ],
  nia: VALUE("나이아신아마이드", "나이아신아마이드 2-5%"),
  vc: VALUE("아스코빅애씨드 / 에틸아스코빌에텔 등", "에틸아스코빌에텔 1-2%"),
  ret: VALUE("레티놀 / 레티닐팔미테이트", "레티놀 2,500IU/g"),
  care: [
    ["트러블 안내 읽기", "src", "고른 상태에서 할 일과 하지 말 것을 가져왔어요"],
    ["약국·병원에서 물어볼 것", "src", "어느 자료에서 나온 말인지 함께 보여 줘요(예: AAD 2024)"],
    ["피부과 안내", "rule", "깊고 아픈 덩어리처럼 집에서 다루기 어려운 상태는 피부과로 안내해요"],
  ],
  routine: [
    ["내 화장대 제품 읽기", "db", "담은 제품의 전성분을 가져왔어요"],
    ["고민에 맞는 성분 맞춰 보기", "rule", "고민마다 쓰는 성분이 담은 제품의 전성분에 있는지 확인했어요"],
    ["루틴 짜기", "rule", "레티놀·AHA·비타민C·벤조일퍼옥사이드(BPO)·나이아신아마이드를 찾아 아침·저녁, 바르는 순서, 요일을 나눴어요"],
    ["같이 쓸 때 지킬 것", "src", "같이 쓰면 안 된다는 말마다 근거가 얼마나 센지와 출처를 보여 줘요"],
  ],
  prod: [
    ["링크나 이름으로 제품 찾기", "db", "올리브영 제품 목록에서 찾았어요"],
    ["내 기준으로 확인", "rule", "내 기준과 안전 규칙의 성분이 전성분에 있는지 확인했어요"],
    ["걸린 기준 이름 보여 주기", "src", "걸린 기준의 이름을 보여 줘요"],
  ],
};

const KIND_LABEL: Record<Kind, string> = { db: "제품 정보", rule: "규칙", src: "출처" };
// 색은 기존 칩 모양을 쓴다
const KIND_CLASS: Record<Kind, string> = { db: "db", rule: "chk", src: "rag" };

export function HowSheet({ topic, judgement, onClose }: { topic: string; judgement?: Judgement; onClose: () => void }) {
  // 따로 적어 두지 않은 성분 주제는 전성분 표기로 제품을 찾는 같은 순서다
  const inci = TOPIC[topic]?.inci;
  let st: Step[] = HOW[topic] ?? (inci
    ? [
      TABLE,
      ["이 성분이 든 제품 찾기", "db", `전성분에 ${inci.slice(0, 3).join(" · ")}${inci.length > 3 ? " 등" : ""}이 든 제품을 찾았어요`],
      ["내 기준으로 확인", "rule", CHECKED],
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
            // 조사는 성분 이름의 받침에 맞춘다(따옴표 뒤에 붙인다)
            ? `‘${f.items[0]}’${withIGa(f.items[0]).slice(f.items[0].length)} ‘${f.rule.label}’에 걸려서 ${f.rule.kind === "out" ? "제외" : "감점"}예요`
            : "내 기준에 걸리는 성분이 없어서 통과예요",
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
        <span className="kind db">제품 정보</span> 제품 목록에서 읽은 것 · <span className="kind chk">규칙</span> 내 기준으로 전성분을 확인한 것 ·{" "}
        <span className="kind rag">출처</span> 어느 자료에서 나온 말인지. 이 화면은 AI 없이 정해 둔 기준으로만 확인해요.
      </p>
    </Sheet>
  );
}

export function HowLink({ onClick }: { onClick: () => void }) {
  return <button type="button" className="how" onClick={onClick}>이 결과를 어떻게 찾았나요</button>;
}
