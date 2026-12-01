// Conservative UTF-8 byte estimate, not a model-specific tokenizer.
export function estimateTokens(text: string) { return new TextEncoder().encode(text).length; }
export function fitContext(system: string, required: string, memory: unknown, imageCount: number, minimal = false) {
  const configured = Number(process.env.ORBIT_CONTEXT_WINDOW);
  const window = Number.isFinite(configured) && configured >= 16000 ? configured : 64000;
  const budget = window - 8000 - 2000 - imageCount * 4096;
  const object = memory && typeof memory === "object" && !Array.isArray(memory) ? memory as Record<string, unknown> : undefined;
  const reduced = object ? { ...object, history: [], recentMessages: [] } : undefined;
  const smallest = object ? { baseVersionId: object.baseVersionId, productSpec: object.productSpec, testEvidenceScope: object.testEvidenceScope, contextNotice: "History omitted for context budget; do not infer missing decisions." } : undefined;
  const candidates = minimal ? [smallest] : [object, reduced, smallest];
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const text = required + (candidate ? "\nBranch reference data (latest request overrides history; code is authoritative):\n" + JSON.stringify(candidate) : "");
    const estimated = estimateTokens(system + text);
    if (estimated <= budget) return { text, estimated, budget, reduced: minimal || i > 0 };
  }
  return undefined;
}
export function isContextOverflow(status: number, detail: string) {
  return [400, 413, 422].includes(status) && /context_length_exceeded|maximum context length|context.{0,40}(exceed|limit|length)|too many tokens|prompt.{0,30}too long/i.test(detail);
}
