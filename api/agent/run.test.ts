import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "./run";

afterEach(() => vi.restoreAllMocks());

describe("agent API", () => {
  it("returns a configuration error when the DeepSeek key is empty", async () => {
    const originalKey = process.env.DEEPSEEK_API_KEY;
    let statusCode = 200;
    let payload: unknown;
    const response: Parameters<typeof handler>[1] = {
      status(code) { statusCode = code; return this; },
      json(body) { payload = body; },
      setHeader() {},
    };

    try {
      process.env.DEEPSEEK_API_KEY = " ";
      await handler({ method: "POST", body: { request: "生成贪吃蛇游戏" } }, response);
    } finally {
      if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
      else process.env.DEEPSEEK_API_KEY = originalKey;
    }

    expect(statusCode).toBe(503);
    expect(payload).toMatchObject({ code: "DEEPSEEK_NOT_CONFIGURED" });
  });

  it("parses a fenced JSON response without using DeepSeek JSON mode", async () => {
    const originalKey = process.env.DEEPSEEK_API_KEY;
    let statusCode = 200;
    let payload: unknown;
    const response: Parameters<typeof handler>[1] = {
      status(code) { statusCode = code; return this; },
      json(body) { payload = body; },
      setHeader() {},
    };
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '```json\n{"summary":"已生成贪吃蛇游戏"}\n```' } }] }), { status: 200 }));

    try {
      process.env.DEEPSEEK_API_KEY = "test-key";
      await handler({ method: "POST", body: { request: "生成贪吃蛇游戏" } }, response);
    } finally {
      if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
      else process.env.DEEPSEEK_API_KEY = originalKey;
    }

    expect(statusCode).toBe(200);
    expect(payload).toEqual({ summary: "已生成贪吃蛇游戏" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(requestBody.response_format).toBeUndefined();
    expect(requestBody.thinking).toEqual({ type: "disabled" });
  });

  it("reports an upstream timeout instead of leaving generation pending", async () => {
    const originalKey = process.env.DEEPSEEK_API_KEY;
    let statusCode = 200;
    let payload: unknown;
    const response: Parameters<typeof handler>[1] = {
      status(code) { statusCode = code; return this; },
      json(body) { payload = body; },
      setHeader() {},
    };
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new DOMException("Timed out", "TimeoutError"));

    try {
      process.env.DEEPSEEK_API_KEY = "test-key";
      await handler({ method: "POST", body: { request: "生成贪吃蛇游戏" } }, response);
    } finally {
      if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
      else process.env.DEEPSEEK_API_KEY = originalKey;
    }

    expect(statusCode).toBe(504);
    expect(payload).toMatchObject({ error: expect.stringContaining("超时") });
  });

  it("sends attached images as DeepSeek vision content parts", async () => {
    const originalKey = process.env.DEEPSEEK_API_KEY;
    let statusCode = 200;
    const response: Parameters<typeof handler>[1] = {
      status(code) { statusCode = code; return this; },
      json() {},
      setHeader() {},
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"summary":"已参考图片"}' } }],
    }), { status: 200 }));
    const dataUrl = "data:image/png;base64,AA==";

    try {
      process.env.DEEPSEEK_API_KEY = "test-key";
      await handler({
        method: "POST",
        body: { request: "参考图片创建看板", images: [{ name: "design.png", mimeType: "image/png", dataUrl }] },
      }, response);
    } finally {
      if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
      else process.env.DEEPSEEK_API_KEY = originalKey;
    }

    expect(statusCode).toBe(200);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(requestBody.messages[1].content).toEqual([
      { type: "text", text: expect.stringContaining("参考图片创建看板") },
      { type: "image_url", image_url: { url: dataUrl } },
    ]);
  });

  it("rejects unsupported images before contacting DeepSeek", async () => {
    const originalKey = process.env.DEEPSEEK_API_KEY;
    let statusCode = 200;
    const response: Parameters<typeof handler>[1] = {
      status(code) { statusCode = code; return this; },
      json() {},
      setHeader() {},
    };
    const fetchMock = vi.spyOn(globalThis, "fetch");

    try {
      process.env.DEEPSEEK_API_KEY = "test-key";
      await handler({
        method: "POST",
        body: { request: "生成页面", images: [{ mimeType: "image/svg+xml", dataUrl: "data:image/svg+xml;base64,AA==" }] },
      }, response);
    } finally {
      if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
      else process.env.DEEPSEEK_API_KEY = originalKey;
    }

    expect(statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
