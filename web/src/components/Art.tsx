// 제품 사진 자리. 사진(image_url)이 없는 제품은 병 그림을 종류별로 그린다
import { useState } from "react";
import type { Product } from "@core/mod.ts";

type Shape = "dropper" | "jar" | "tall" | "tube" | "pump" | "patch";

// 프로토타입 수집 데이터의 종류별 모양 그대로
const SHAPE: Record<string, Shape> = {
  세럼: "dropper",
  크림: "jar",
  패드: "jar",
  마스크: "patch",
  패치: "patch",
  선크림: "tube",
  클렌저: "tube",
  토너: "tall",
  기타: "tall",
  "바디·미스트": "pump",
  로션: "pump",
};

// 프로토타입 수집 데이터에 쓰인 색 12가지
const COLORS = [
  "#f0b49a", "#e3b3c4", "#b3d6a8", "#c4b9e2", "#f0d58a", "#a7cfe0",
  "#e6c98e", "#e2c08f", "#a9bcdc", "#d6c2e8", "#9cc8b9", "#e8a9ad",
];

function colorOf(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

const CAP = "#2a2a30", HL = "rgba(255,255,255,.55)", LAB = "rgba(255,255,255,.7)";

function Bottle({ shape, c }: { shape: Shape; c: string }) {
  const body = {
    dropper: (
      <>
        <rect x="38" y="6" width="24" height="16" rx="6" fill={CAP} />
        <rect x="43" y="20" width="14" height="10" fill={CAP} />
        <rect x="26" y="30" width="48" height="64" rx="12" fill={c} />
        <rect x="34" y="50" width="32" height="26" rx="3" fill={LAB} />
        <rect x="31" y="36" width="5" height="48" rx="2.5" fill={HL} />
      </>
    ),
    jar: (
      <>
        <rect x="18" y="34" width="64" height="16" rx="5" fill={CAP} />
        <rect x="16" y="48" width="68" height="44" rx="12" fill={c} />
        <rect x="30" y="58" width="40" height="22" rx="3" fill={LAB} />
        <rect x="22" y="54" width="5" height="32" rx="2.5" fill={HL} />
      </>
    ),
    tall: (
      <>
        <rect x="40" y="4" width="20" height="14" rx="4" fill={CAP} />
        <rect x="30" y="18" width="40" height="78" rx="10" fill={c} />
        <rect x="36" y="44" width="28" height="30" rx="3" fill={LAB} />
        <rect x="34" y="24" width="5" height="64" rx="2.5" fill={HL} />
      </>
    ),
    tube: (
      <>
        <path d="M30 8h40l-4 70H34z" fill={c} />
        <rect x="38" y="78" width="24" height="18" rx="4" fill={CAP} />
        <rect x="38" y="26" width="24" height="30" rx="3" fill={LAB} />
        <path d="M34 12h5l-2 58h-3z" fill={HL} />
      </>
    ),
    pump: (
      <>
        <path d="M44 4h22v6H52v8h-8z" fill={CAP} />
        <rect x="40" y="16" width="20" height="12" rx="3" fill={CAP} />
        <rect x="28" y="28" width="44" height="68" rx="12" fill={c} />
        <rect x="35" y="50" width="30" height="26" rx="3" fill={LAB} />
        <rect x="32" y="34" width="5" height="54" rx="2.5" fill={HL} />
      </>
    ),
    patch: (
      <>
        <rect x="14" y="22" width="72" height="56" rx="8" fill={c} />
        <circle cx="34" cy="42" r="9" fill={LAB} />
        <circle cx="58" cy="42" r="7" fill={LAB} />
        <circle cx="44" cy="62" r="6" fill={LAB} />
        <circle cx="68" cy="62" r="8" fill={LAB} />
        <rect x="14" y="22" width="72" height="8" rx="4" fill={HL} />
      </>
    ),
  }[shape];
  return <svg viewBox="0 0 100 100" aria-hidden="true">{body}</svg>;
}

export function Art({ p }: { p: Product }) {
  const c = colorOf(p.id);
  const [broken, setBroken] = useState(false);
  // 사진이 있으면 사진을, 없거나 못 받으면 종류별 그림을 보여 준다
  if (p.img && !broken) {
    return (
      <span className="art">
        <img src={p.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      </span>
    );
  }
  return (
    <span className="art" style={{ background: `${c}33` }}>
      <Bottle shape={SHAPE[p.cat] ?? "tall"} c={c} />
    </span>
  );
}
