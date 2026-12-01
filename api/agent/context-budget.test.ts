import { describe, it, expect, vi, afterEach } from "vitest";
import { fitContext, isContextOverflow } from "./context-budget";
import handler from "./run";
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
describe("context budget fallback", () => {
  it("drops history while preserving source and spec", () => {
    const result = fitContext("system", "complete source", { history: "x".repeat(70000), productSpec: { name: "app" } }, 0);
    expect(result?.reduced).toBe(true);
    expect(result?.text).toContain("complete source");
    expect(result?.text).toContain('"name":"app"');
    expect(fitContext("", "x".repeat(64000), {}, 0)).toBeUndefined();
  });
  it("does not classify authentication failures as overflow", () => {
    expect(isContextOverflow(401, "context length")).toBe(false);
    expect(isContextOverflow(400, "context_length_exceeded")).toBe(true);
  });
  it("retries upstream overflow once with smaller history", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test");
    const fetcher = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ error: { code: "context_length_exceeded" } }), { status: 400 }));
    let status = 200; let payload: unknown;
    await handler({ method: "POST", body: { request: "edit", context: { history: ["old"], productSpec: { name: "app" } } } }, { setHeader() {}, status(n) { status = n; return this; }, json(p) { payload = p; } });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(status).toBe(413);
    expect(payload).toMatchObject({ code: "CONTEXT_TOO_LARGE" });
  });
  it("rejects oversized source without a model call", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test");
    const fetcher = vi.spyOn(globalThis, "fetch");
    let status = 200;
    await handler({ method: "POST", body: { request: "edit", currentFiles: [{ path: "/App.js", code: "x".repeat(70000) }] } }, { setHeader() {}, status(n) { status = n; return this; }, json() {} });
    expect(status).toBe(413); expect(fetcher).not.toHaveBeenCalled();
  });
  it("never accepts a length-truncated model response", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ choices: [{ finish_reason: "length", message: { content: '{}' } }] })));
    let payload: unknown;
    await handler({ method: "POST", body: { request: "edit" } }, { setHeader() {}, status() { return this; }, json(p) { payload = p; } });
    expect(payload).toMatchObject({ code: "OUTPUT_TRUNCATED" });
  });
});
