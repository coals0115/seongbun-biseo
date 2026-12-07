// 검색 칸에 글자를 치는 동안 보여 주는 바로 가기: 브랜드·성분·성분 근거 정리·제품
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { TOPIC } from "@core/mod.ts";
import { ingIndex, suggestIngredients } from "../data/ingIndex";
import { searchProducts, storeOf } from "../data/search";
import { inciOfTopic } from "../lib/concernEvidence";
import { useAppData } from "../state";

const squash = (s: string) => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();
/** 근거 정리는 성분 화면에 들어 있다(옛 `/topic/:id` 는 넘기기만 한다) */
const topicTo = (id: string) => {
  const inci = inciOfTopic(id);
  return inci ? `/ing/${encodeURIComponent(inci)}` : `/topic/${id}`;
};

export function SearchSuggest({ text, onPick }: { text: string; onPick?: () => void }) {
  const navigate = useNavigate();
  const { products, markRecent } = useAppData();
  const q = text.trim();
  const found = useMemo(() => {
    const k = squash(q);
    if (!k || /^https?:/i.test(q)) return null;
    const brands = new Map<string, number>();
    for (const p of products) {
      // 다이소 제품은 브랜드 칸이 비어 있어서 파는 곳 이름으로 묶는다
      const b = p.brand || (storeOf(p) === "다이소" ? "다이소" : "");
      if (b && squash(b).includes(k)) brands.set(b, (brands.get(b) ?? 0) + 1);
    }
    const topics = Object.entries(TOPIC).filter(([id, t]) => squash(t.name).includes(k) || id === k || squash(t.alias).includes(k)).slice(0, 2);
    // 근거 정리 줄과 같은 성분 화면으로 가는 성분 줄은 한 번만 보인다
    const topicIngs = new Set(topics.map(([id]) => inciOfTopic(id)));
    const ings = suggestIngredients(ingIndex(products), q, 3).filter((e) => !topicIngs.has(e.name));
    const rank = (r?: number | null) => r ?? 1e9;
    // 치는 동안에는 오타 고치기를 하지 않는다(글자마다 낱말 전체를 견주면 느리다)
    const prods = searchProducts(products, q, { noFix: true }).hits.filter((h) => h.byName)
      .sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || rank(a.p.rank) - rank(b.p.rank)).map((h) => h.p).slice(0, 4);
    return { brands: [...brands].sort((a, b) => b[1] - a[1]).slice(0, 2), topics, ings, prods };
  }, [products, q]);
  if (!found || !(found.brands.length + found.topics.length + found.ings.length + found.prods.length)) return null;
  const go = (to: string) => {
    onPick?.();
    navigate(to);
  };
  return (
    <div className="suggbox" role="listbox" aria-label="바로 가기">
      {found.brands.map(([b, n]) => (
        <button key={"b" + b} type="button" role="option" aria-selected="false" onClick={() => go(`/search?q=${encodeURIComponent(b)}`)}>
          <small>브랜드</small><span>{b}</span><small>{n}개</small>
        </button>
      ))}
      {found.topics.map(([id, t]) => (
        <button key={"t" + id} type="button" role="option" aria-selected="false" onClick={() => go(topicTo(id))}>
          <small>성분 근거</small><span>{t.name}</span><small>{t.home[1]}</small>
        </button>
      ))}
      {found.ings.map((e) => (
        <button key={"i" + e.name} type="button" role="option" aria-selected="false" onClick={() => go(`/ing/${encodeURIComponent(e.name)}`)}>
          <small>성분</small><span>{e.name}</span><small>제품 {e.n}개</small>
        </button>
      ))}
      {found.prods.map((p) => (
        <button
          key={"p" + p.id}
          type="button"
          role="option"
          aria-selected="false"
          onClick={() => {
            markRecent(p.id);
            go(`/product/${p.id}`);
          }}
        >
          <small>제품</small><span>{p.displayName}</span>
        </button>
      ))}
    </div>
  );
}
