// 로그인·내 기준·화장대·제품 중 못 읽은 것이 있으면 화면 위에 한 줄로 알리고 다시 읽게 한다
import { useState } from "react";
import { useAppData } from "../state";

export function LoadBanner() {
  const { loadError, retry } = useAppData();
  const [busy, setBusy] = useState(false);
  if (!loadError) return null;
  return (
    <div className="loadbanner" role="alert">
      <p>
        불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.
        <small>{loadError}</small>
      </p>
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
