export const EMBED_DIM = 2048;

/** size 개씩 묶어 순서대로 임베딩한다. 차원이 2048 이 아니면 throw. */
export async function embedBatches(
  texts: string[],
  embed: (batch: string[]) => Promise<number[][]>,
  size = 16,
): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += size) {
    const batch = texts.slice(i, i + size);
    const vecs = await embed(batch);
    if (vecs.length !== batch.length) throw new Error(`임베딩 개수 불일치: ${vecs.length} != ${batch.length}`);
    for (const v of vecs) {
      if (v.length !== EMBED_DIM) throw new Error(`임베딩 차원이 ${EMBED_DIM} 이 아니다: ${v.length}`);
      out.push(v);
    }
  }
  return out;
}

export function nvidiaEmbed(apiKey: string): (batch: string[]) => Promise<number[][]> {
  return async (batch) => {
    const res = await fetch("https://integrate.api.nvidia.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "nvidia/nemotron-3.5-embed-1b",
        input: batch,
        input_type: "passage",
        encoding_format: "float",
      }),
    });
    if (!res.ok) throw new Error(`NVIDIA 임베딩 실패: HTTP ${res.status}`);
    const json = await res.json() as { data: { index: number; embedding: number[] }[] };
    return [...json.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
  };
}
