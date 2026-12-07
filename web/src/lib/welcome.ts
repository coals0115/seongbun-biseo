// 시작 화면(/welcome)을 한 번 지나갔는지. 브라우저 저장이 막히면 이번 방문 동안만 기억한다
const KEY = "seongbun.welcomed";
let memo = false;

/** 이미 이 앱을 쓰던 브라우저인가: 로그인 세션(sb-…-auth-token)이나 최근 본 제품이 남아 있다 */
function usedBefore(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? "";
      if (/^sb-.*-auth-token$/.test(k) || k === "seongbun.recent") return true;
    }
  } catch {
    // 읽지 못하면 처음 온 사람으로 본다
  }
  return false;
}

export function welcomed(): boolean {
  if (memo) return true;
  try {
    if (localStorage.getItem(KEY) === "1") return (memo = true);
  } catch {
    return false;
  }
  // 시작 화면이 생기기 전부터 쓰던 사람에게는 보이지 않는다
  if (usedBefore()) {
    markWelcomed();
    return true;
  }
  return false;
}

export function markWelcomed(): void {
  memo = true;
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // 이번 방문 동안만 기억한다
  }
}

/** 로그아웃: 다음에 열면 시작 화면부터 */
export function forgetWelcomed(): void {
  memo = false;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 지우지 못해도 로그아웃 직후에는 시작 화면으로 보낸다
  }
}
