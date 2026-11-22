const url = Deno.env.get("CHAT_URL") ?? "http://127.0.0.1:54321/functions/v1/chat";

const res = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "안녕" }] }] }),
});
const raw = await res.text();
if (!res.ok) {
  console.error(`smoke: HTTP ${res.status}\n${raw.slice(0, 2000)}`);
  Deno.exit(1);
}

const events = raw.split("\n")
  .filter((l) => l.startsWith("data: ") && l !== "data: [DONE]")
  .map((l) => JSON.parse(l.slice(6)));
const types = events.map((e) => e.type as string);
const text = events.filter((e) => e.type === "text-delta").map((e) => e.delta).join("");

const missing: string[] = [];
if (!types.includes("start")) missing.push("start");
if (!events.some((e) => e.type === "data-progress" && e.data?.step === "ready")) missing.push("data-progress");
if (!text.includes("런타임 확인")) missing.push("text-delta");
if (!types.includes("finish")) missing.push("finish");

if (missing.length) {
  console.error(`smoke: missing ${missing.join(", ")}\nevents: ${JSON.stringify(types)}\n${raw.slice(0, 2000)}`);
  Deno.exit(1);
}
console.log("smoke: ok (start, data-progress, text-delta, finish)");
