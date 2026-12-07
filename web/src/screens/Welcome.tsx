// 시작 화면 `/welcome`: 처음 온 사람에게 이 앱이 하는 일을 실제 결과 한 장으로 보여 주고,
// 구글로 시작하거나 로그인 없이 둘러보게 한다. 앱 데이터(익명 세션)를 만들기 전에 그린다.
// 둘러보기를 고르면 그때 홈이 익명 세션을 만든다
import { keepDots } from "../components/FitCard";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ConcernId, Product, RuleId } from "@core/mod.ts";
import { useProducts } from "../data/products";
import { Art } from "../components/Art";
import { FitMark, Stamp, won } from "../components/verdict";
import { fitOf, type Fit } from "../lib/fit";
import { startGoogle } from "../lib/link";
import { markWelcomed } from "../lib/welcome";

/** 예시로 쓰는 내 피부: 여드름·트러블 고민 + 향 피하기 + 모공 막는 성분 감점 */
const EX_CONCERNS: ConcernId[] = ["acne"];
const EX_RULES = new Set<RuleId>(["frag", "come"]);

interface Example {
  p: Product;
  fit: Fit;
}

/** 인기순 앞에서, 걸리는 점과 맞는 점이 둘 다 있는 사진 있는 제품 하나 */
export function pickExample(products: readonly Product[]): Example | null {
  const ranked = products.filter((p) => p.rank != null && p.img).sort((a, b) => a.rank! - b.rank!);
  for (const p of ranked.slice(0, 400)) {
    const fit = fitOf({ inci: p.inci, rules: EX_RULES, concerns: EX_CONCERNS, product: p });
    const bad = fit.bad.filter((x) => x.ings?.length);
    if (bad.length && fit.good.some((x) => x.ings?.length) && fit.level !== "pass") return { p, fit };
  }
  return null;
}

function Line({ kind, level, text, sub }: { kind: "good" | "bad"; level?: Fit["level"]; text: string; sub?: string }) {
  return (
    <li className="fit-p">
      <FitMark kind={kind} level={level} />
      <span className="fit-b">
        <span className="fit-t">{text}</span>
        {sub ? <span className="fit-s">{sub}</span> : null}
      </span>
    </li>
  );
}

function ExampleCard({ ex }: { ex: Example }) {
  const { p, fit } = ex;
  const bad = fit.bad.find((x) => x.ings?.length);
  const good = fit.good.find((x) => x.ings?.length);
  return (
    <figure className="wl-ex" aria-label="결과 예시">
      <figcaption>예시 · 여드름·트러블 고민에 향을 피하는 사람이 본 결과</figcaption>
      <div className="wl-prod">
        <Art p={p} />
        <span className="wl-prod-tx">
          <span className="wl-brand">{p.brand}</span>
          <span className="wl-nm">{p.displayName}</span>
          <b className="wl-pr">{won(p.price)}</b>
        </span>
      </div>
      <div className="fit wl-fit">
        <div className="fit-top">
          <p className={`fit-h ${fit.tone}`}>{keepDots(fit.headline)}</p>
          <Stamp level={fit.level} />
        </div>
        {bad
          ? (
            <div className="fit-sec">
              <h3>걸리는 점</h3>
              <ul><Line kind="bad" level={fit.level} text={bad.text} sub={bad.sub} /></ul>
            </div>
          )
          : null}
        {good
          ? (
            <div className="fit-sec">
              <h3>맞는 점</h3>
              <ul><Line kind="good" text={good.text} sub={good.ings?.slice(0, 3).join(", ")} /></ul>
            </div>
          )
          : null}
      </div>
    </figure>
  );
}

const GOOGLE = (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export default function Welcome() {
  const navigate = useNavigate();
  const { products, loading } = useProducts();
  const ex = useMemo(() => pickExample(products), [products]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const google = async () => {
    markWelcomed();
    setBusy(true);
    setMsg(null);
    // 처음 온 사람은 이 기기 기록이 없다. 그래서 바로 구글 로그인으로 들어간다(링크는 기록이 있을 때만)
    const r = await startGoogle(false);
    if (!r.ok) {
      setMsg(r.message);
      setBusy(false);
    }
  };
  const browse = () => {
    markWelcomed();
    navigate("/", { replace: true });
  };

  return (
    <div className="welcome">
      <div className="top"><span className="logo">성분 비서</span></div>
      <main className="wl-body">
        <h1 className="wl-h">
          사기 전에,<br />이 제품이 나한테 맞는지
        </h1>
        <p className="wl-lead">
          내 피부 고민과 피하고 싶은 성분을 알려 주면, 제품 전성분을 보고 나한테 맞는지 알려 줘요.
        </p>
        {ex
          ? <ExampleCard ex={ex} />
          : <div className="wl-ex wl-ex-wait" aria-hidden={!loading}>{loading ? "결과 예시를 불러오는 중이에요" : null}</div>}
        <p className="wl-note">걸린 성분을 누르면 왜 걸렸는지와 출처를 볼 수 있어요.</p>
      </main>
      <div className="wl-foot">
        <button type="button" className="btn-google" disabled={busy} onClick={() => void google()}>
          {GOOGLE}
          {busy ? "구글로 이동하는 중이에요" : "구글로 시작하기"}
        </button>
        <button type="button" className="btn-line ghost wl-browse" disabled={busy} onClick={browse}>로그인 없이 둘러보기</button>
        {msg ? <p className="note" role="alert">{msg}</p> : null}
        <p className="note wl-small">
          구글로 시작하면 다른 기기에서도 이어 써요 · <Link to="/privacy">개인정보 처리 안내</Link>
        </p>
      </div>
    </div>
  );
}
