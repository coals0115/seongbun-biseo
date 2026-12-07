// 물어보기 시트를 열 때 읽는다(React.lazy). 묶음을 못 읽으면(배포 직후 옛 파일 등) 시트를 닫고 안내하며,
// 「다시 시도」는 import 를 새로 한다(lazy 는 실패한 import 를 기억하므로 새 lazy 를 만든다)
import { Component, lazy, Suspense, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import type { AskContext } from "./transport";
import type { AskSheetProps } from "./AskSheet";

export const ASK_LOAD_FAIL = "물어보기를 열지 못했어요. 새로고침한 뒤 다시 눌러 주세요.";

export type AskRequest = { key: number; text?: string };
type Loader = () => Promise<{ AskSheet: ComponentType<AskSheetProps> }>;
const defaultLoad: Loader = () => import("./AskSheet");

class LoadBoundary extends Component<{ children: ReactNode; onError: () => void }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

export function AskHost({ request, context, onClose, onRetry, load = defaultLoad }: {
  request: AskRequest | null;
  context: AskContext;
  onClose: () => void;
  onRetry: (r: AskRequest) => void;
  load?: Loader;
}) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<AskRequest | null>(null);
  // attempt 가 바뀌면 import 를 새로 한다
  const Sheet = useMemo(() => lazy(() => load().then((m) => ({ default: m.AskSheet }))), [load, attempt]);
  const key = request?.key;
  useEffect(() => {
    if (key !== undefined) setFailed(null); // 새로 열면 지난 실패 안내는 지운다
  }, [key]);
  return (
    <>
      {request
        ? (
          <LoadBoundary
            key={attempt}
            onError={() => {
              setFailed(request);
              setAttempt((a) => a + 1);
              onClose();
            }}
          >
            <Suspense fallback={null}>
              <Sheet key={request.key} context={context} initialText={request.text} onClose={onClose} />
            </Suspense>
          </LoadBoundary>
        )
        : null}
      {failed
        ? (
          <div className="loadbanner askfail" role="alert">
            <p>{ASK_LOAD_FAIL}</p>
            <button
              type="button"
              onClick={() => {
                const r = failed;
                setFailed(null);
                onRetry({ key: Date.now(), text: r.text });
              }}
            >
              다시 시도
            </button>
          </div>
        )
        : null}
    </>
  );
}
