import { CONCERN, REFKW } from "../data/concerns.ts";
import type { ConcernId } from "../data/concerns.ts";

/** 말 한 줄에서 고민과 갈래를 읽는다. 알아들은 갈래는 되묻지 않는다 */
export function concernsFromText(text: string): { id: ConcernId; ref: string | null }[] {
  let got = (Object.keys(CONCERN) as ConcernId[]).filter((c) => CONCERN[c].kw.test(text));
  // 「여드름 자국」「여드름 흉터」는 자국 고민이다. 지금 나는 게 아니면 여드름으로 잡지 않는다
  if (got.includes("tone") && /자국|흔적|흉터/.test(text) && !/나요|올라|좁쌀|고름|뾰루지|트러블/.test(text)) {
    got = got.filter((c) => c !== "acne");
  }
  return got.map((id) => {
    let ref: string | null = null;
    const rk = REFKW[id];
    if (rk) {
      for (const [lab, re] of Object.entries(rk)) {
        if (re.test(text)) {
          ref = lab;
          break;
        }
      }
    }
    return { id, ref };
  });
}
