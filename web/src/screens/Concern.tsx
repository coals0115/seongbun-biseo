// 고민 화면 `/concern/:id`(설계서 4.5). 묶음 A 가 만든 빈 틀이고, 묶음 C 가 이 파일을 채운다.
// 지금은 그 고민에 쓰는 성분이 든 제품 목록만 보여 준다(성분 줄, 상태 고르기, 선크림 안내, 물어보기는 아직 없다)
import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CONCERN, type ConcernId } from "@core/mod.ts";
import { ProductResults } from "../components/ProductResults";
import { TopBar } from "../components/layout";
import { findIng } from "../lib/fit";
import { useAppData } from "../state";

export default function Concern() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { products, loading, error } = useAppData();
  const c = Object.hasOwn(CONCERN, id) ? CONCERN[id as ConcernId] : null;
  const hits = useMemo(
    () => (c ? products.filter((p) => c.ings.some((i) => findIng(p.inci, i))).map((p) => ({ p, byName: false })) : []),
    [products, c],
  );
  if (!c) {
    return (
      <>
        <TopBar title="고민" />
        <main className="screen">
          <p className="note">없는 고민이에요.</p>
          <button type="button" className="btn-line" onClick={() => navigate("/")}>홈으로 가기</button>
        </main>
      </>
    );
  }
  return (
    <>
      <TopBar title="고민" />
      <main className="screen">
        <h1 className="hello">{c.t}</h1>
        {error ? <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> : null}
        {loading
          ? <p className="note">제품을 불러오는 중이에요.</p>
          : (
            <ProductResults
              hits={hits}
              concerns={[id as ConcernId]}
              label="이 성분이 든 제품"
              empty={<p className="note">이 고민에 쓰는 성분이 든 제품이 아직 없어요.</p>}
            />
          )}
      </main>
    </>
  );
}
