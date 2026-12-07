// 전성분 붙여 넣어 확인하기: 성분 비서에 없는 제품도 전성분 글만 있으면 내 기준으로 판정한다
import { Fragment, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { activeRules, ING, judgeInci, parseInciText } from "@core/mod.ts";
import { goodsNoOf } from "../data/products";
import { readLabel } from "../data/readLabel";
import { useAppData } from "../state";
import { IngredientSheet } from "../components/IngredientSheet";
import { PurposeSummary } from "../components/PurposeSummary";
import { Sec, TopBar } from "../components/layout";
import { GR, Grade, ingKind, LV, Stamp } from "../components/verdict";

const KEY = "seongbun.check";
const SAMPLE = "정제수, 글리세린, 나이아신아마이드, 부틸렌글라이콜, 1,2-헥산다이올, 판테놀, 향료, 리모넨";

function readSaved(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export default function Check() {
  const navigate = useNavigate();
  const { rules } = useAppData();
  const [text, setText] = useState(readSaved);
  const [done, setDone] = useState(() => readSaved());
  const [ing, setIng] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);

  const parsed = useMemo(() => (done.trim() ? parseInciText(done) : null), [done]);
  const j = useMemo(() => (parsed ? judgeInci(parsed.inci, activeRules(rules)) : null), [parsed, rules]);
  const pcts = parsed ? Object.entries(parsed.pct) : [];

  const fromPhoto = async (file: File) => {
    setReading(true);
    setPhotoMsg(null);
    try {
      const got = await readLabel(file);
      setText(got);
      run(got);
      setPhotoMsg("사진에서 읽은 글이에요. 틀린 글자가 있으면 아래에서 고친 뒤 다시 판정해 주세요.");
    } catch (e) {
      setPhotoMsg(e instanceof Error ? e.message : "사진을 읽지 못했어요.");
    } finally {
      setReading(false);
    }
  };

  const run = (v: string) => {
    // 올리브영 링크를 붙여 넣었으면 검색으로 보낸다
    if (goodsNoOf(v)) {
      navigate(`/search?q=${encodeURIComponent(v.trim())}`);
      return;
    }
    setDone(v);
    try {
      sessionStorage.setItem(KEY, v);
    } catch {
      // 저장이 막혀도 이번 화면에서는 쓴다
    }
  };

  return (
    <>
      <TopBar title="전성분 확인" />
      <main className="screen">
        <div>
          <Sec label="전성분 넣기" />
          <p className="note" style={{ marginBottom: 10 }}>
            제품 상자의 전성분을 사진으로 찍거나, 쇼핑몰 상세페이지의 전성분을 복사해 붙여 넣으세요. 성분 비서에 없는 제품도 내 기준으로 바로 판정해요.
          </p>
          <label className={"photo-btn" + (reading ? " busy" : "")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            {reading ? "사진에서 전성분을 읽는 중이에요…" : "전성분 사진으로 넣기"}
            <input
              type="file"
              accept="image/*"
              disabled={reading}
              aria-label="전성분 사진 고르기"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void fromPhoto(f);
              }}
            />
          </label>
          {photoMsg ? <p className="live" role="status" style={{ margin: "8px 0 0" }}>{photoMsg}</p> : null}
          <form
            style={{ marginTop: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              run(text);
            }}
          >
            <textarea
              className="paste"
              aria-label="전성분"
              placeholder={`예: ${SAMPLE}`}
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="submit" className="btn-line" style={{ background: "var(--accent)", color: "var(--on-accent)" }} disabled={!text.trim()}>
                판정하기
              </button>
              {!text.trim()
                ? (
                  <button
                    type="button"
                    className="btn-line"
                    onClick={() => {
                      setText(SAMPLE);
                      run(SAMPLE);
                    }}
                  >
                    예시로 해 보기
                  </button>
                )
                : (
                  <button
                    type="button"
                    className="btn-line"
                    onClick={() => {
                      setText("");
                      run("");
                    }}
                  >
                    지우기
                  </button>
                )}
            </div>
          </form>
        </div>

        {parsed && j
          ? parsed.inci.length < 2
            ? <p className="note">성분을 나누지 못했어요. 쉼표로 구분된 전성분 글을 붙여 넣어 주세요.</p>
            : (
              <>
                <div className="verdict">
                  <div className="vtop">
                    <span className={`vbig ${j.level}`}>{LV[j.level][1]}</span>
                    <Stamp level={j.level} />
                  </div>
                  {j.found.length ? null : <p className="note" style={{ margin: 0 }}>내 기준에 걸리는 성분이 없어요.</p>}
                  {j.found.flatMap((f) =>
                    f.items.map((i) => {
                      const d = ING[i];
                      return (
                        <div className="reason" key={`${f.rule.id}-${i}`}>
                          <span className="who" style={{ color: `var(--${f.rule.kind})` }}>{i}</span>
                          <span className="rule">{f.rule.label}</span>
                          {d
                            ? (
                              <p>
                                {d.text} <span className="cite">{d.source}</span>
                                {d.grade ? <>{" "}<Grade n={d.grade} text={GR[d.grade]} /></> : null}
                              </p>
                            )
                            : null}
                        </div>
                      );
                    })
                  )}
                  {rules.size ? null : (
                    <p className="note" style={{ margin: 0 }}>
                      아직 내 기준을 정하지 않아서 안전 규칙만 봤어요.{" "}
                      <button type="button" className="linkbtn" onClick={() => navigate("/criteria")}>내 기준 정하기</button>
                    </p>
                  )}
                </div>

                {pcts.length
                  ? (
                    <div>
                      <Sec label="함량이 적힌 성분" />
                      <div className="good-list">
                        {pcts.map(([k, v]) => <span key={k}>{k} {v}%</span>)}
                      </div>
                    </div>
                  )
                  : null}

                <div className="label">
                  <div className="lh">
                    <b>전성분 {parsed.inci.length}개</b>
                    <span>성분을 누르면 설명을 볼 수 있어요</span>
                  </div>
                  <div className="inci">
                    {parsed.inci.map((i, ix) => {
                      const k = ingKind(i, rules);
                      const suffix = { out: ", 제외 기준", cut: ", 감점 기준", good: ", 눈여겨볼 성분", "": "" }[k];
                      return (
                        <Fragment key={`${i}-${ix}`}>
                          <button type="button" className={k} aria-label={i + suffix} onClick={() => setIng(i)}>{i}</button>{" "}
                        </Fragment>
                      );
                    })}
                  </div>
                  <div className="legend">
                    <span><i style={{ color: "var(--out)" }}>빨강</i> 제외 기준</span>
                    <span><i style={{ color: "var(--cut)" }}>주황</i> 감점 기준</span>
                    <span><i style={{ color: "var(--t1)" }}>굵게</i> 눈여겨볼 성분</span>
                  </div>
                </div>
                <PurposeSummary inci={parsed.inci} onPick={setIng} />
              </>
            )
          : null}
      </main>
      {ing ? <IngredientSheet name={ing} onClose={() => setIng(null)} /> : null}
    </>
  );
}
