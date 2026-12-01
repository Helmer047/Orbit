import { create } from "zustand";
import type { ProjectFile, TestCase } from "../types/studio";

export type RuntimeResults = Record<string, { status: TestCase["status"]; actual: string }>;
interface TestJob { id: string; files: ProjectFile[]; cases: TestCase[]; finish: (result: RuntimeResults) => void }
export const useRuntimeTests = create<{ job?: TestJob }>(() => ({}));

export function runRuntimeTests(files: ProjectFile[], signal: AbortSignal, cases: TestCase[] = []): Promise<RuntimeResults> {
  const business = cases.filter((test) => test.kind === "business");
  if (business.length <= 1) return runSinglePreview(files, signal, cases);
  return (async () => {
    const combined: RuntimeResults = {};
    for (let i = 0; i < business.length; i++) {
      const result = await runSinglePreview(files, signal, [business[i]]);
      for (const [key, value] of Object.entries(result)) {
        if (!combined[key] || combined[key].status === "passed") combined[key] = value;
      }
      if (["compile", "mount", "errors", "storage"].some((id) => result[id]?.status !== "passed")) {
        business.slice(i + 1).forEach((test) => { combined[test.id] = { status: "blocked", actual: "运行保障检查失败，未执行后续业务用例" }; });
        break;
      }
    }
    return combined;
  })();
}

function runSinglePreview(files: ProjectFile[], signal: AbortSignal, cases: TestCase[]): Promise<RuntimeResults> {
  if (signal.aborted) return Promise.reject(new DOMException("已停止", "AbortError"));
  if (useRuntimeTests.getState().job) return Promise.reject(new Error("已有测试正在执行，请稍后重试。"));
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); useRuntimeTests.setState({ job: undefined }); };
    const abort = () => { if (settled) return; settled = true; cleanup(); reject(new DOMException("已停止", "AbortError")); };
    const finish = (result: RuntimeResults) => { if (settled) return; settled = true; cleanup(); resolve(result); };
    const timer = setTimeout(() => finish(Object.fromEntries(["compile", "mount", "errors", "storage", ...cases.filter((test) => test.kind === "business").map((test) => test.id)].map((id) => [id, {
      status: "blocked", actual: "测试预览 45 秒内未完成；可能是编译器网络连接或应用启动问题，请重试。",
    }]))), 45_000);
    signal.addEventListener("abort", abort, { once: true });
    useRuntimeTests.setState({ job: { id: crypto.randomUUID(), files, cases, finish } });
  });
}
