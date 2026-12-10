// 톤 대화를 배포한 chat-v2 에 실제로 물어보고 답 글·선택지·근거·제품 수를 찍는다.
// 실행: SUPABASE_URL=… SUPABASE_ANON_KEY=… deno run -A scripts/eval/tone-chat.ts
const base = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_ANON_KEY");
if (!base || !key) throw new Error("SUPABASE_URL 과 SUPABASE_ANON_KEY(공개 키)를 환경변수로 넣어 주세요");

const login = await fetch(`${base}/auth/v1/signup`, { method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: "{}" });
const token = (await login.json()).access_token as string;
if (!token) throw new Error("익명 로그인 실패");

const SCENARIOS: string[][] = [
  ["칙칙한 피부톤 개선하고 싶어", "어둡다기보다 누런 느낌이에요", "하루에 몇 번 발라?"],
  ["하얘지고 싶어", "잘 모르겠어", "타고난 색보다 하얘질 수 있어?"],
  ["얼굴이 칙칙해", "팔 안쪽보다 얼굴이 어두워요"],
  ["안색이 안 좋아 보여", "거칠고 푸석해"],
  ["미백에 효과가 있는 성분이 뭐야?"],
];

for (const turns of SCENARIOS) {
  const messages: unknown[] = [];
  console.log("\n=== " + turns[0]);
  for (const [n, q] of turns.entries()) {
    messages.push({ id: `u${n}`, role: "user", parts: [{ type: "text", text: q }] });
    const at = Date.now();
    const res = await fetch(`${base}/functions/v1/chat-v2`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ messages }),
    });
    const body = await res.text();
    let text = "";
    let id = "";
    let tone: { options?: string[]; card?: { strength: string; products?: { confirmedTotal: number; functionalTotal: number } } } | undefined;
    for (const line of body.split("\n")) {
      if (!line.startsWith("data: {")) continue;
      const c = JSON.parse(line.slice(6));
      if (c.type === "text-start") id = c.id;
      if (c.type === "text-delta") text += c.delta;
      if (c.type === "data-tone") tone = c.data.data;
      if (c.type === "data-ground" && c.data.data.text) text = c.data.data.text;
    }
    console.log(`\n> ${q}  (${res.status}, ${((Date.now() - at) / 1000).toFixed(1)}s${tone ? ", tone" : ", 기존 길"})`);
    console.log(text || body.slice(0, 300));
    if (tone?.options?.length) console.log("  [선택지]", tone.options.join(" | "));
    if (tone?.card) {
      const p = tone.card.products;
      console.log(`  [근거 ${tone.card.strength}]` + (p ? ` [제품 5%이상 ${p.confirmedTotal}, 기능성 ${p.functionalTotal}]` : ""));
    }
    messages.push({ id: `a${n}`, role: "assistant", parts: [{ type: "text", text, providerMetadata: { seongbun: { id, kind: "fixed" } } }] });
  }
}
