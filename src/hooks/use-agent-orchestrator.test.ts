// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentResult, AgentRun, ArtifactVersion, Message, RunEvent } from "../types/studio";

const mockRuntime = vi.hoisted(() => ({ state: null as unknown }));
vi.mock("../stores/studio-store", () => ({
  useStudioStore: { getState: () => mockRuntime.state },
}));
vi.mock("../services/agent-provider", () => ({ runAgent: vi.fn() }));
vi.mock("../services/runtime-tests", () => ({ runRuntimeTests: vi.fn() }));

import { runAgent } from "../services/agent-provider";
import { runRuntimeTests } from "../services/runtime-tests";
import { useAgentOrchestrator } from "./use-agent-orchestrator";

const generated: AgentResult = {
  summary: "完成贪吃蛇游戏",
  assistantMessage: "方向键控制蛇，最高分保存在浏览器中。",
  productSpec: {
    name: "贪吃蛇",
    summary: "可游玩的贪吃蛇游戏",
    audience: "玩家",
    features: ["方向控制", "最高分记录"],
  },
  files: [
    { path: "/App.js", code: "export default function App() { localStorage.setItem('score', '1'); return null; }" },
    { path: "/index.js", code: "import App from './App';" },
    { path: "/styles.css", code: "body { margin: 0; }" },
    { path: "/package.json", code: '{"dependencies":{"react":"*","react-dom":"*"}}' },
  ],
};

function makeState() {
  const state = {
    project: { id: "project-1", name: "游戏", artifactType: "web-app" as const, createdAt: 1, updatedAt: 1 },
    activeRunId: undefined as string | undefined,
    messages: [] as Message[],
    runs: [] as AgentRun[],
    events: [] as RunEvent[],
    versions: [] as ArtifactVersion[],
    queue: [],
    addMessage: async (message: Message) => { state.messages.push(message); },
    addRun: async (run: AgentRun) => { state.runs.push(run); },
    updateRun: async (runId: string, patch: Partial<AgentRun>) => {
      const run = state.runs.find((item) => item.id === runId);
      if (run) Object.assign(run, patch);
    },
    addEvent: async (event: RunEvent) => { state.events.push(event); },
    completeActiveEvents: async (runId: string) => {
      state.events.filter((item) => item.runId === runId && item.status === "active")
        .forEach((item) => { item.status = "success"; });
    },
    failActiveEvents: async (runId: string, status: "error" | "warning") => {
      state.events.filter((item) => item.runId === runId && item.status === "active")
        .forEach((item) => { item.status = status; });
    },
    addVersion: async (version: ArtifactVersion) => { state.versions.push(version); },
    setActiveRun: (runId?: string) => { state.activeRunId = runId; },
    updateQueuedInstruction: async () => {},
    addQueuedInstruction: async () => {},
  };
  mockRuntime.state = state;
  return state;
}

const passedRuntime = Object.fromEntries(["compile", "mount", "errors", "storage"].map((id) => [id, { status: "passed" as const, actual: "test evidence" }]));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(runRuntimeTests).mockResolvedValue(passedRuntime);
});

describe("失败步骤重试", () => {
  it("业务断言失败只采纳用例修复，忽略模型返回的应用代码变更", async () => {
    const state = makeState();
    const acceptanceTests = [{ name: "金额增加", steps: ["增加100"], expected: "100", actions: [{ action: "click" as const, selector: "button" }], assertion: { selector: "output", containsText: "100" } }];
    vi.mocked(runAgent).mockResolvedValueOnce({ provider: "deepseek", result: { ...generated, acceptanceTests } })
      .mockResolvedValueOnce({ provider: "deepseek", result: { ...generated, acceptanceTests, files: [{ path: "/App.js", code: "wrong replacement" }] } });
    vi.mocked(runRuntimeTests).mockResolvedValueOnce({ ...passedRuntime, "business-0": { status: "failed", actual: "expected100 observed101" } })
      .mockResolvedValueOnce({ ...passedRuntime, "business-0": { status: "passed", actual: "100" } });
    const { result } = renderHook(() => useAgentOrchestrator());
    await act(async () => { await result.current.execute("添加100元"); });
    expect(vi.mocked(runAgent).mock.calls[1][0].request).toContain("只诊断并修复测试用例");
    expect(state.versions[0].snapshot.files).toEqual(generated.files);
    expect(state.runs[0].testHistory).toHaveLength(2);
  });
  it("编译失败后把错误交给 Agent，修复验证成功才保存版本", async () => {
    const state = makeState();
    vi.mocked(runAgent).mockResolvedValue({ provider: "deepseek", result: generated });
    vi.mocked(runRuntimeTests).mockResolvedValueOnce({ ...passedRuntime, compile: { status: "failed", actual: "SyntaxError: unexpected token" } }).mockResolvedValueOnce(passedRuntime);
    const { result } = renderHook(() => useAgentOrchestrator());
    await act(async () => { await result.current.execute("生成游戏"); });
    expect(runAgent).toHaveBeenCalledTimes(2);
    expect(vi.mocked(runAgent).mock.calls[1][0].request).toContain("SyntaxError");
    expect(state.versions).toHaveLength(1);
    expect(state.versions[0].testReport.compileReady).toBe(true);
    expect(state.runs[0].testHistory).toHaveLength(2);
    expect(state.versions[0].testReport.cases?.filter((test) => test.kind === "business").every((test) => test.status !== "pending")).toBe(true);
  });
  it("两次修复后仍失败时保留待审查版本与三次测试记录", async () => {
    const state = makeState();
    vi.mocked(runAgent).mockResolvedValue({ provider: "deepseek", result: generated });
    vi.mocked(runRuntimeTests).mockResolvedValue({ ...passedRuntime, mount: { status: "failed", actual: "empty root" } });
    const { result } = renderHook(() => useAgentOrchestrator());
    await act(async () => { await result.current.execute("生成游戏"); });
    expect(runAgent).toHaveBeenCalledTimes(3);
    expect(state.versions).toHaveLength(1);
    expect(state.versions[0].reviewStatus).toBe("pending");
    expect(state.runs[0]).toMatchObject({ status: "waiting_for_user", reviewDecision: "pending", draftResult: generated });
    expect(state.runs[0].testHistory).toHaveLength(3);
  });
  it("测试环境阻塞时不让 Agent 盲目修改代码", async () => {
    const state = makeState();
    vi.mocked(runAgent).mockResolvedValue({ provider: "deepseek", result: generated });
    vi.mocked(runRuntimeTests).mockResolvedValue({ ...passedRuntime, compile: { status: "blocked", actual: "network timeout" } });
    const { result } = renderHook(() => useAgentOrchestrator());
    await act(async () => { await result.current.execute("生成游戏"); });
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(state.versions).toHaveLength(1);
    expect(state.versions[0].reviewStatus).toBe("pending");
  });
  it("定向修改使用选中元素的历史版本，重试仍保留目标和源码", async () => {
    const state = makeState();
    state.versions.push({
      id: "old-version", sequence: 1, projectId: "project-1", createdByRunId: "old-run",
      title: "旧版本", changeSummary: "", userRequest: "", contextSummary: "", createdAt: 1,
      snapshot: { files: generated.files, productSpec: generated.productSpec },
      testReport: { compileReady: true, requiredFilesPresent: true, storageDetected: true, checks: [] },
    });
    const target = { versionId: "old-version", selector: "button", tag: "button", text: "开始", html: "<button>开始</button>" };
    vi.mocked(runAgent).mockRejectedValueOnce(new Error("暂时失败"))
      .mockResolvedValueOnce({ provider: "deepseek", result: generated });
    const { result } = renderHook(() => useAgentOrchestrator());
    await act(async () => { await result.current.execute("生成一个红色按钮", [], undefined, undefined, target); });
    expect(vi.mocked(runAgent).mock.calls[0][0]).toMatchObject({ target, currentFiles: generated.files });
    await act(async () => { await result.current.retry(state.runs[0].id); });
    expect(vi.mocked(runAgent).mock.calls[1][0]).toMatchObject({ target, currentFiles: generated.files });
    expect(state.versions.at(-1)?.parentVersionId).toBe("old-version");
    expect(state.messages[0].target).toEqual(target);
  });
  it("复用原对话与运行记录，从代码生成步骤继续", async () => {
    const state = makeState();
    const image = {
      id: "image-1", name: "reference.png", mimeType: "image/png" as const,
      size: 1, dataUrl: "data:image/png;base64,AA==",
    };
    vi.mocked(runAgent)
      .mockRejectedValueOnce(new Error("模型暂时不可用"))
      .mockResolvedValueOnce({ provider: "deepseek", result: generated });
    const { result } = renderHook(() => useAgentOrchestrator());

    await act(async () => { await result.current.execute("生成贪吃蛇游戏", [image]); });
    expect(state.runs[0].status).toBe("failed");
    expect(state.runs[0].failedStep).toBe("executing");
    expect(state.events.some((item) => item.type === "tool_call" && item.status === "error")).toBe(true);

    await act(async () => { await result.current.retry(state.runs[0].id); });
    expect(state.runs).toHaveLength(1);
    expect(state.messages.filter((item) => item.role === "user")).toHaveLength(1);
    expect(state.runs[0].status).toBe("completed");
    expect(state.runs[0].retryCount).toBe(1);
    expect(state.messages[0].images).toEqual([image]);
    expect(vi.mocked(runAgent).mock.calls[1][0].images).toEqual([image]);
    expect(state.versions).toHaveLength(1);
    expect(state.events.filter((item) => item.type === "phase_started")).toHaveLength(1);
    expect(state.events.some((item) => item.title.includes("从「代码生成」步骤重试"))).toBe(true);
  });

  it("已有生成结果时从项目检查步骤继续，不再次请求模型", async () => {
    const state = makeState();
    state.messages.push({
      id: "message-1", projectId: "project-1", runId: "run-1",
      role: "user", content: "生成贪吃蛇游戏", createdAt: 1,
    });
    state.runs.push({
      id: "run-1", projectId: "project-1", request: "生成贪吃蛇游戏",
      status: "failed", failedStep: "validating", draftResult: generated,
      provider: "deepseek", createdAt: 1,
    });
    const { result } = renderHook(() => useAgentOrchestrator());

    await act(async () => { await result.current.retry("run-1"); });
    expect(runAgent).not.toHaveBeenCalled();
    expect(state.runs[0].status).toBe("completed");
    expect(state.versions).toHaveLength(1);
    expect(state.messages.filter((item) => item.role === "user")).toHaveLength(1);
  });
});
