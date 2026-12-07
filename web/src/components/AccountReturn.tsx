// 구글에서 돌아온 뒤 한 번 할 일(앱 맨 아래에 늘 놓인다).
// 1) 익명 기록을 구글에 붙이려 했는데 그 구글 계정에 이미 기록이 있었다(ALREADY_LINKED):
//    그 계정으로 로그인할지 묻는다. 로그인하기 전에 이 기기에서 고른 것을 적어 둔다(stashCarry)
// 2) 적어 둔 것을 들고 다른 계정으로 들어왔다: 이 기기에서 고른 것을 그 계정에 더할지 한 번 묻는다.
//    담은 제품은 합치고, 고민·피하고 싶은 것은 그 계정에 아무것도 없을 때만 옮긴다(기존 계정 우선)
import { useCallback, useEffect, useState } from "react";
import type { ConcernId, RuleId } from "@core/mod.ts";
import { useAppData } from "../state";
import {
  accountInfo,
  ALREADY_LINKED,
  clearCarry,
  readCarry,
  signInGoogle,
  stashCarry,
  takeReturnError,
  type Carry,
} from "../lib/link";
import { Sheet, Toast } from "./layout";

/** 들고 온 것을 지금 계정에 더한다. 고민·기준은 지금 계정이 비었을 때만 옮긴다 */
export async function applyCarry(
  c: Carry,
  d: Pick<ReturnType<typeof useAppData>, "concerns" | "rules" | "shelf" | "setConcerns" | "setRule" | "setRef" | "addToShelf">,
): Promise<void> {
  for (const id of c.shelf) if (!d.shelf.includes(id)) await d.addToShelf(id);
  if (!d.concerns.length && c.concerns.length) {
    await d.setConcerns(c.concerns as ConcernId[]);
    for (const [k, v] of Object.entries(c.refs)) if (typeof v === "string") await d.setRef(k as ConcernId, v);
  }
  if (!d.rules.size) for (const r of c.rules) await d.setRule(r as RuleId, true);
}

const carryText = (c: Carry) =>
  [c.shelf.length ? `담은 제품 ${c.shelf.length}개` : "", c.concerns.length ? `고민 ${c.concerns.length}개` : "", c.rules.length ? `피하고 싶은 것 ${c.rules.length}개` : ""]
    .filter(Boolean).join(", ");

export function AccountReturn() {
  const data = useAppData();
  const [ask, setAsk] = useState<"linked" | "carry" | null>(null);
  const [carry, setCarry] = useState<Carry | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clearToast = useCallback(() => setToast(null), []);

  // 1) 붙이기에 실패하고 돌아왔다
  useEffect(() => {
    const err = takeReturnError();
    if (err === ALREADY_LINKED) setAsk("linked");
    else if (err) setToast(err);
  }, []);

  // 2) 들고 온 것이 있고, 내 피부·내 루틴을 다 읽었다
  const ready = data.sessionReady && data.profileReady !== false && data.shelfReady;
  useEffect(() => {
    if (!ready || ask) return;
    const c = readCarry();
    if (!c) return;
    let alive = true;
    void accountInfo().then((me) => {
      if (!alive) return;
      // 아직 익명이거나 같은 사용자로 돌아왔으면 더할 것이 없다(기다린다 / 버린다)
      if (me.state !== "linked") return;
      if (me.id && me.id === c.from) return clearCarry();
      if (!carryText(c)) return clearCarry();
      setCarry(c);
      setAsk("carry");
    });
    return () => {
      alive = false;
    };
  }, [ready, ask]);

  const loginExisting = async () => {
    setBusy(true);
    const me = await accountInfo();
    stashCarry({
      from: me.id,
      concerns: [...data.concerns],
      rules: [...data.rules],
      refs: { ...data.refs } as Record<string, string>,
      shelf: [...data.shelf],
    });
    const r = await signInGoogle(undefined, { origin: location.origin, pathname: "/" });
    if (!r.ok) {
      clearCarry();
      setBusy(false);
      setAsk(null);
      setToast(r.message);
    }
  };

  const add = async () => {
    if (!carry) return;
    setBusy(true);
    try {
      await applyCarry(carry, data);
      setToast("이 기기에서 고른 것을 더했어요");
    } catch {
      setToast("더하지 못했어요. 내 피부와 내 루틴에서 다시 골라 주세요");
    }
    clearCarry();
    setBusy(false);
    setAsk(null);
  };

  return (
    <>
      {ask === "linked"
        ? (
          <Sheet title="이미 기록이 있는 구글 계정이에요" onClose={() => setAsk(null)}>
            <p className="ing-plain">
              그 계정으로 로그인하면 그 계정의 고민과 내 루틴을 봐요. 이 기기에서 고른 것은 로그인한 뒤에 더할지 물어볼게요.
            </p>
            <button type="button" className="btn-line main" disabled={busy} onClick={() => void loginExisting()}>
              {busy ? "구글로 이동하는 중이에요" : "그 계정으로 로그인하기"}
            </button>
            <button type="button" className="btn-line ghost" disabled={busy} onClick={() => setAsk(null)}>이 기기에서 계속 쓰기</button>
          </Sheet>
        )
        : null}
      {ask === "carry" && carry
        ? (
          <Sheet title="이 기기에서 고른 것을 더할까요?" onClose={() => { clearCarry(); setAsk(null); }}>
            <p className="ing-plain">로그인하기 전에 이 기기에서 고른 {carryText(carry)}가 있어요.</p>
            <p className="ing-small">담은 제품은 계정의 내 루틴에 합치고, 고민과 피하고 싶은 것은 계정에 아직 없을 때만 옮겨요.</p>
            <button type="button" className="btn-line main" disabled={busy} onClick={() => void add()}>더하기</button>
            <button
              type="button"
              className="btn-line ghost"
              disabled={busy}
              onClick={() => {
                clearCarry();
                setAsk(null);
              }}
            >
              더하지 않기
            </button>
          </Sheet>
        )
        : null}
      {toast ? <Toast msg={toast} onDone={clearToast} /> : null}
    </>
  );
}
