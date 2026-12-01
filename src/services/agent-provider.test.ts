import { afterEach, describe, expect, it, vi } from "vitest";
import { runAgent } from "./agent-provider";

afterEach(() => vi.restoreAllMocks());

describe("runAgent", () => {
  it("shows the missing-key error instead of generating the demo task app", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({ error: "未配置 DeepSeek API Key。" }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    ));

    await expect(runAgent({ request: "生成贪吃蛇游戏" })).rejects.toThrow("未配置 DeepSeek API Key");
  });

  it("does not replace a failed request with the demo task app", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network unavailable"));

    await expect(runAgent({ request: "生成贪吃蛇游戏" })).rejects.toThrow("智能体请求连接中断");
  });

  it("uses the actual model result for the requested application", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      summary: "已生成贪吃蛇游戏。",
      assistantMessage: "可以开始游玩。",
      productSpec: { name: "贪吃蛇", summary: "可玩的游戏", audience: "玩家", features: ["方向控制"] },
      files: [{ path: "/App.js", code: "export default function App() { return null; }" }],
      acceptanceTests: [{ name: "方向控制", steps: ["按方向键"], expected: "蛇改变方向" }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const result = await runAgent({ request: "生成贪吃蛇游戏" });
    expect(result.provider).toBe("deepseek");
    expect(result.result.productSpec.name).toBe("贪吃蛇");
  });

  it("forwards selected images to the server-side agent route", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      summary: "参考图片生成",
      assistantMessage: "已生成页面",
      productSpec: { name: "看板", summary: "数据看板", audience: "用户", features: [] },
      files: [],
      acceptanceTests: [{ name: "页面展示", steps: ["打开页面"], expected: "显示内容" }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    const image = {
      id: "image-1", name: "reference.png", mimeType: "image/png" as const,
      size: 1, dataUrl: "data:image/png;base64,AA==",
    };

    await runAgent({ request: "参考图片生成看板", images: [image] });

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.images).toEqual([{ name: image.name, mimeType: image.mimeType, dataUrl: image.dataUrl }]);
  });
});
