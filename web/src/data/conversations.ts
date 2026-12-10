// 물어보기 대화 저장: conversations(대화 하나)·messages(메시지마다 한 행, parts 는 jsonb).
// RLS 가 본인 행만, messages 는 본인 대화에 속한 것만 쓰게 한다. 숨긴 초안은 부르는 쪽(AskSheet)이
// forStorage 로 빼고 넘긴다
import type { UIMessage } from "ai";
import { forStorage } from "../ask/transport";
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

/** 대화 하나를 저장하는 저장소. 시트를 새로 열면 새로 만든다. resume 을 주면 그 대화에 이어서 저장한다 */
export function conversationStore(
  deps: ProfileDeps = defaultDeps,
  resume?: { id: string; saved: string[] },
): ConversationSaver & { id(): string | null } {
  let conversationId: string | null = resume?.id ?? null;
  const saved = new Set<string>(resume?.saved);
  let queue: Promise<void> = Promise.resolve();

  async function run(messages: UIMessage[]) {
    const user_id = await deps.getUserId();
    if (!conversationId) {
      const { data, error } = await deps.client.from("conversations")
        .insert({ user_id, title: titleOf(messages) }).select("id").single();
      if (error) throw new Error(`conversations 저장 실패: ${error.message}`);
      conversationId = (data as { id: string }).id;
    }
    // 한 번에 넣는 행은 DB 기본값(now())이면 시각이 같아 다시 읽을 때 순서를 잃는다. 1ms 씩 벌려 넣는다
    const at = Date.now();
    const rows = messages
      .filter((m) => !saved.has(m.id))
      .map((m, i) => ({
        id: m.id,
        conversation_id: conversationId,
        user_id,
        role: m.role,
        parts: m.parts,
        created_at: new Date(at + i).toISOString(),
      }));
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

export interface ResumedConversation {
  messages: UIMessage[];
  store: ConversationSaver;
}

/**
 * 가장 최근 대화를 읽는다. 없으면 null, 읽기 오류는 던진다.
 * 저장된 행도 forStorage 로 한 번 더 걸러 검사를 통과하지 못한 초안은 되살리지 않는다
 */
export async function loadLatestConversation(deps: ProfileDeps = defaultDeps): Promise<ResumedConversation | null> {
  const user_id = await deps.getUserId();
  const latest = await deps.client.from("conversations").select("id")
    .eq("user_id", user_id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (latest.error) throw new Error(`conversations 읽기 실패: ${latest.error.message}`);
  const id = (latest.data as { id: string } | null)?.id;
  if (!id) return null;
  const { data, error } = await deps.client.from("messages").select("id,role,parts,created_at")
    .eq("conversation_id", id).order("created_at");
  if (error) throw new Error(`messages 읽기 실패: ${error.message}`);
  const rows = (data ?? []) as (UIMessage & { created_at: string })[];
  // 시각이 같은 옛 행(한 번에 저장한 질문과 답)은 질문을 앞에 둔다
  const messages = [...rows]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || Number(b.role === "user") - Number(a.role === "user"))
    .map((r) => forStorage({ id: r.id, role: r.role, parts: r.parts }))
    .filter((m): m is UIMessage => m !== null);
  return messages.length ? { messages, store: conversationStore(deps, { id, saved: rows.map((r) => r.id) }) } : null;
}
