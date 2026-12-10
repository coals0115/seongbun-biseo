// 운영 현황 `/ops`(12-09 설계 3절). 탭에 없고 「내 피부」 맨 아래 링크로 들어온다.
// 누가 볼 수 있는지는 서버(RPC)가 정한다. 화면은 못 읽으면 「볼 수 없는 화면이에요」만 보인다
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Sec, TopBar } from "../components/layout";
import { loadOps, type OpsSummary } from "../data/ops";
import { useAppData } from "../state";

const DAYS = 7;
const KRW_PER_USD = 1400;
const STATUS: Record<string, string> = { error: "오류", limited: "한도 거절", aborted: "중단" };

const n = (v: number) => Math.round(v).toLocaleString("ko-KR");
const seconds = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)}초` : "-");
const rate = (hits: number, calls: number) => (calls ? `${Math.round((hits / calls) * 100)}%` : "-");
const usd = (v: number) => `$${v > 0 && v < 0.01 ? v.toFixed(4) : v.toFixed(2)}`;
/** "2026-12-11" → "12/11" */
const shortDate = (d: string) => d.slice(5).replace("-", "/");
const KST = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const when = (at: string) => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? at : KST.format(d);
};

function Stats({ items }: { items: [string, string][] }) {
  return (
    <dl className="ops-stats">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 가로 막대 목록. 가장 큰 값이 칸을 다 채운다 */
function Bars({ label, items }: { label: string; items: { name: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="ops-bars" aria-label={label}>
      {items.map((i) => (
        <li key={i.name}>
          <span className="ops-name">{i.name}</span>
          <span className="ops-track" aria-hidden="true">
            <i style={{ width: `${(i.value / max) * 100}%` }} />
          </span>
          <span className="ops-val">{i.text}</span>
        </li>
      ))}
    </ul>
  );
}

function Rows({ label, items }: { label: string; items: { key: string; title: string; value: string; sub: string }[] }) {
  return (
    <ul className="ops-rows" aria-label={label}>
      {items.map((i) => (
        <li key={i.key}>
          <b>{i.title}</b>
          <span>{i.value}</span>
          <small>{i.sub}</small>
        </li>
      ))}
    </ul>
  );
}

function Card({ title, empty, children }: { title: string; empty?: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <Sec label={title} />
      {empty ? <p className="note flat">{empty}</p> : children}
    </section>
  );
}

function Summary({ s }: { s: OpsSummary }) {
  const t = s.total;
  if (!t.requests && !t.calls && !s.days.some((d) => d.requests || d.calls) && !s.tools.length && !s.recent_errors.length) {
    return (
      <div>
        <p className="verdict-line">아직 기록이 없어요</p>
        <p className="note flat">최근 {DAYS}일 동안 쌓인 요청이 없어요. 물어보기를 한 번 쓰면 여기에 보여요.</p>
      </div>
    );
  }
  // 응답 시간은 기간 합계가 없다(날짜별 중앙값을 다시 평균하면 틀린다). 요청이 있는 마지막 날 값을 보인다
  const last = [...s.days].reverse().find((d) => d.requests);
  // 토큰이 있는데 비용이 0이면 서버에 가격이 없는 것이다
  const priced = t.cost_usd > 0 || !(t.input_tokens + t.output_tokens);
  const month = (t.cost_usd / DAYS) * 30;
  const purposeSum = s.purposes.reduce((a, p) => a + p.tokens, 0);
  return (
    <>
      <Card title={`최근 ${DAYS}일`}>
        <Stats
          items={[
            ["요청", n(t.requests)],
            ["오류", n(t.errors)],
            ["한도 거절", n(t.limited)],
            ["캐시 적중률", rate(t.cache_hits, t.calls)],
            ["입력 토큰", n(t.input_tokens)],
            ["출력 토큰", n(t.output_tokens)],
          ]}
        />
      </Card>

      {last
        ? (
          <Card title="응답 시간">
            <Stats items={[["응답 시간 중앙값", seconds(last.ms_p50)], ["느린 5% 기준", seconds(last.ms_p95)]]} />
            <p className="note flat gap-top">{shortDate(last.date)} 하루 값이에요.</p>
          </Card>
        )
        : null}

      <Card title="추정 비용">
        <Stats items={[["기간 합계", priced ? usd(t.cost_usd) : "가격 미확인"], ["30일 예상", priced ? usd(month) : "가격 미확인"]]} />
        <p className="note flat gap-top">NVIDIA 무료 모델이라 실제 요금은 0원. 상용 API였다면의 가정</p>
        {priced
          ? <p className="note flat">1달러 = {n(KRW_PER_USD)}원으로 기간 합계 약 {n(t.cost_usd * KRW_PER_USD)}원, 30일 예상 약 {n(month * KRW_PER_USD)}원이에요.</p>
          : null}
      </Card>

      <Card title="날짜별 요청" empty={s.days.length ? undefined : "날짜별 기록이 없어요"}>
        <Bars label="날짜별 요청" items={s.days.map((d) => ({ name: shortDate(d.date), value: d.requests, text: n(d.requests) }))} />
      </Card>

      <Card title="날짜별 토큰" empty={s.days.length ? undefined : "날짜별 기록이 없어요"}>
        <Bars
          label="날짜별 토큰"
          items={s.days.map((d) => ({ name: shortDate(d.date), value: d.input_tokens + d.output_tokens, text: n(d.input_tokens + d.output_tokens) }))}
        />
      </Card>

      {s.days.length
        ? (
          <Card title="날짜별 자세히">
            <Rows
              label="날짜별 자세히"
              items={s.days.map((d) => ({
                key: d.date,
                title: shortDate(d.date),
                value: priced ? usd(d.cost_usd) : "",
                sub: `오류 ${n(d.errors)} · 거절 ${n(d.limited)} · 중앙값 ${seconds(d.ms_p50)} · 느린 5% ${seconds(d.ms_p95)} · 캐시 ${rate(d.cache_hits, d.calls)}`,
              }))}
            />
          </Card>
        )
        : null}

      <Card title="목적별 토큰" empty={s.purposes.length ? undefined : "모델 호출 기록이 없어요"}>
        <Bars
          label="목적별 토큰"
          items={s.purposes.map((p) => ({ name: p.purpose, value: p.tokens, text: `${n(p.tokens)} · ${rate(p.tokens, purposeSum)}` }))}
        />
      </Card>

      <Card title="도구별 호출" empty={s.tools.length ? undefined : "도구를 쓴 기록이 없어요"}>
        <Rows
          label="도구별 호출"
          items={s.tools.map((x) => ({ key: x.name, title: x.name, value: `${n(x.calls)}번`, sub: `오류 ${n(x.errors)} · 중앙값 ${seconds(x.ms_p50)}` }))}
        />
      </Card>

      <Card title="최근 오류" empty={s.recent_errors.length ? undefined : "최근 오류가 없어요"}>
        <Rows
          label="최근 오류"
          items={s.recent_errors.map((e, i) => ({ key: `${i}-${e.at}`, title: when(e.at), value: STATUS[e.status] ?? e.status, sub: e.route }))}
        />
      </Card>
    </>
  );
}

export default function Ops() {
  const { sessionReady, loadError } = useAppData();
  const navigate = useNavigate();
  // undefined: 읽는 중, null: 볼 수 없음
  const [data, setData] = useState<OpsSummary | null>();
  useEffect(() => {
    // 로그인 전에 부르면 운영자도 거절된다
    if (!sessionReady) return;
    let alive = true;
    void loadOps(DAYS).then((s) => alive && setData(s));
    return () => {
      alive = false;
    };
  }, [sessionReady]);
  const denied = data === null || (!sessionReady && !!loadError);
  return (
    <>
      <TopBar title="운영 현황" />
      <main className="screen">
        {denied
          ? (
            <>
              <h1 className="hello">볼 수 없는 화면이에요</h1>
              <button type="button" className="btn-line" onClick={() => navigate("/")}>홈으로 가기</button>
            </>
          )
          : data
          ? <Summary s={data} />
          : <p className="note" role="status">불러오는 중이에요</p>}
      </main>
    </>
  );
}
