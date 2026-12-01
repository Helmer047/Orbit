import { z } from "zod";
import type { AgentResult, AttachedImage, ElementTarget, ProjectFile } from "../types/studio";

const responseSchema = z.object({
  summary: z.string(),
  assistantMessage: z.string(),
  productSpec: z.object({
    name: z.string(),
    summary: z.string(),
    audience: z.string(),
    features: z.array(z.string()),
  }),
  files: z.array(
    z.object({
      path: z.string().startsWith("/"),
      code: z.string(),
    }),
  ),
  acceptanceTests: z.array(z.object({ name: z.string().max(120), steps: z.array(z.string().max(500)).min(1).max(8), expected: z.string().max(500), actions: z.array(z.object({ action: z.enum(["click", "fill"]), selector: z.string().max(200), value: z.string().max(200).optional() })).max(8).optional(), assertion: z.object({ selector: z.string().max(200), containsText: z.string().max(200) }).optional() })).min(1).max(8),
});

interface AgentRequest {
  request: string;
  currentFiles?: ProjectFile[];
  context?: ReturnType<typeof import("../lib/agent-context").buildAgentContext>;
  images?: AttachedImage[];
  target?: ElementTarget;
  signal?: AbortSignal;
}

export interface AgentProviderResult {
  result: AgentResult;
  provider: "deepseek";
}

export async function runAgent({ request, currentFiles, context, images, target, signal }: AgentRequest): Promise<AgentProviderResult> {
  let response: Response;
  try {
    response = await fetch("/api/agent/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        request,
        currentFiles,
        context,
        target,
        images: images?.map(({ name, mimeType, dataUrl }) => ({ name, mimeType, dataUrl })),
      }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("智能体请求连接中断，请检查网络和服务状态后重试。", { cause: error });
  }

  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("智能体接口未返回 JSON，请检查服务端路由配置。");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("智能体接口返回的数据无法解析，请稍后重试。");
  }

  if (!response.ok) {
    const message = typeof payload === "object" && payload && "error" in payload
      ? String(payload.error)
      : `智能体请求失败（HTTP ${response.status}）。`;
    throw new Error(message);
  }

  const parsed = responseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("AI 返回的项目数据格式不正确，请重试。");
  }
  return { result: parsed.data, provider: "deepseek" };
}
