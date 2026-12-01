import { afterEach, expect, it, vi } from "vitest";
import { runRuntimeTests, useRuntimeTests } from "./runtime-tests";

afterEach(() => { vi.useRealTimers(); useRuntimeTests.setState({ job: undefined }); });
it("超时返回阻塞而不是通过，并清理测试任务", async () => {
  vi.useFakeTimers();
  const promise = runRuntimeTests([], new AbortController().signal);
  await vi.advanceTimersByTimeAsync(45_000);
  const report = await promise;
  expect(report.compile.status).toBe("blocked");
  expect(useRuntimeTests.getState().job).toBeUndefined();
});
it("停止测试会取消等待，不提交测试通过", async () => {
  const controller = new AbortController();
  const promise = runRuntimeTests([], controller.signal);
  const assertion = expect(promise).rejects.toMatchObject({ name: "AbortError" });
  controller.abort();
  await assertion;
  expect(useRuntimeTests.getState().job).toBeUndefined();
});

it("每条业务用例创建全新预览，前条失败证据不会被后条通过覆盖", async () => {
  const cases = [0, 1].map((i) => ({ id: "business-" + i, kind: "business" as const, status: "pending" as const, name: "金额", steps: [], expected: "100" }));
  const pending = runRuntimeTests([], new AbortController().signal, cases);
  const first = useRuntimeTests.getState().job!;
  expect(first.cases).toHaveLength(1);
  const base = Object.fromEntries(["compile", "mount", "errors", "storage"].map((id) => [id, { status: "passed" as const, actual: "ok" }]));
  first.finish({ ...base, "business-0": { status: "failed", actual: "mismatch" } });
  await Promise.resolve();
  const second = useRuntimeTests.getState().job!;
  expect(second.id).not.toBe(first.id);
  expect(second.cases[0].id).toBe("business-1");
  second.finish({ ...base, "business-1": { status: "passed", actual: "100" } });
  expect((await pending)["business-0"].status).toBe("failed");
});
