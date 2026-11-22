// 물어보기 대화 저장: conversations(대화 하나)·messages(메시지마다 한 행, parts 는 jsonb).
// RLS 가 본인 행만, messages 는 본인 대화에 속한 것만 쓰게 한다. 숨긴 초안은 부르는 쪽(AskSheet)이
// forStorage 로 빼고 넘긴다
import type { UIMessage } from "ai";
import { defaultDeps, type ProfileDeps } from "./profile";

export interface ConversationSaver {
  /** 아직 저장하지 않은 메시지를 저장한다. 처음 부르면 대화 행을 만든다 */
  save(messages: UIMessage[]): Promise<void>;
}

const titleOf = (messages: UIMessage[]): string | null => {
  const first = messages.find((m) => m.role === "user");
  const t = first?.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim();
  return t ? t.slice(0, 60) : null;
};

/** 대화 하나를 저장하는 저장소. 시트를 새로 열면 새로 만든다 */
export function conversationStore(deps: ProfileDeps = defaultDeps): ConversationSaver & { id(): string | null } {
  let conversationId: string | null = null;
  const saved = new Set<string>();
  let queue: Promise<void> = Promise.resolve();

  async function run(messages: UIMessage[]) {
    const user_id = await deps.getUserId();
    if (!conversationId) {
      const { data, error } = await deps.client.from("conversations")
        .insert({ user_id, title: titleOf(messages) }).select("id").single();
      if (error) throw new Error(`conversations 저장 실패: ${error.message}`);
      conversationId = (data as { id: string }).id;
    }
    const rows = messages
      .filter((m) => !saved.has(m.id))
      .map((m) => ({ id: m.id, conversation_id: conversationId, user_id, role: m.role, parts: m.parts }));
    if (!rows.length) return;
    const { error } = await deps.client.from("messages").upsert(rows);
    if (error) throw new Error(`messages 저장 실패: ${error.message}`);
    rows.forEach((r) => saved.add(r.id));
  }

  return {
    id: () => conversationId,
    // 끝날 때마다 부르므로 앞 저장이 끝난 뒤에 돈다(대화 행을 두 번 만들지 않게)
    save(messages) {
      const next = queue.then(() => run(messages));
      queue = next.catch(() => {});
      return next;
    },
  };
}
