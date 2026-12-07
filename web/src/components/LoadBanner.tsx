// 로그인·내 기준·화장대·제품 중 못 읽은 것이 있으면 화면 위에 한 줄로 알리고 다시 읽게 한다
import { useEffect, useState } from "react";
import { useAppData } from "../state";

export function LoadBanner() {
  const { loadError, retry } = useAppData();
  const [busy, setBusy] = useState(false);
  // 내부 오류 글(「profiles 읽기 실패: TypeError: Failed to fetch」)은 화면에 쓰지 않고 콘솔에만 남긴다
  useEffect(() => {
    if (loadError) console.error("[성분 비서] 불러오기 실패:", loadError);
  }, [loadError]);
  if (!loadError) return null;
  return (
    <div className="loadbanner" role="alert">
      <p>연결이 불안정해서 불러오지 못했어요. 다시 시도해 주세요.</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void retry().finally(() => setBusy(false));
        }}
      >
        다시 시도
      </button>
    </div>
  );
}
