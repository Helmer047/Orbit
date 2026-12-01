// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { runtimeProbe } from "./runtime-probe";

const localDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage")!;
const sessionDescriptor = Object.getOwnPropertyDescriptor(window, "sessionStorage")!;
afterEach(() => {
  Object.defineProperty(window, "localStorage", localDescriptor);
  Object.defineProperty(window, "sessionStorage", sessionDescriptor);
  vi.useRealTimers(); vi.restoreAllMocks(); document.body.innerHTML = "";
});
it("实际检测挂载、捕获运行错误，并清理自己的存储测试键", async () => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="root"><button>保存</button></div>';
  localStorage.setItem("business-record", "keep");
  const userStorage = localStorage;
  const send = vi.spyOn(window, "postMessage").mockImplementation(() => {});
  // Isolate injected listeners from other tests.
  const listeners: Array<[string, EventListenerOrEventListenerObject]> = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => { listeners.push([type, listener]); add(type, listener, options); });
  const originalError = console.error;
  try {
    new Function(runtimeProbe("probe-test", window.location.origin))();
    window.dispatchEvent(new ErrorEvent("error", { message: "render exploded" }));
    await vi.advanceTimersByTimeAsync(3200);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ orbitTest: "probe-test", mounted: true, storage: true, errors: ["render exploded"] }), window.location.origin);
    expect(localStorage.getItem("__orbit_test_probe-test")).toBeNull();
    expect(localStorage.getItem("business-record")).toBeNull();
    expect(userStorage.getItem("business-record")).toBe("keep");
    localStorage.clear();
    expect(userStorage.getItem("business-record")).toBe("keep");
  } finally {
    console.error = originalError;
    listeners.forEach(([type, listener]) => window.removeEventListener(type, listener));
    userStorage.removeItem("business-record");
  }
});

it("按 AI 用例操作页面并以真实 DOM 结果判定", async () => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="root"><input data-testid="name"><button data-testid="submit">提交</button><output data-testid="result"></output></div>';
  document.querySelector('button')!.addEventListener('click', () => {
    document.querySelector('output')!.textContent = (document.querySelector('input') as HTMLInputElement).value;
  });
  const send = vi.spyOn(window, "postMessage").mockImplementation(() => {});
  const originalError = console.error;
  try {
    new Function(runtimeProbe("business-test", window.location.origin, [{
      id: "business-0", name: "提交姓名后显示姓名", kind: "business", status: "pending",
      steps: ["输入小明", "提交"], expected: "显示小明",
      actions: [{ action: "fill", selector: '[data-testid="name"]', value: "小明" }, { action: "click", selector: '[data-testid="submit"]' }],
      assertion: { selector: '[data-testid="result"]', containsText: "小明" },
    }]))();
    await vi.advanceTimersByTimeAsync(4000);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ business: { "business-0": expect.objectContaining({ status: "passed", actual: expect.stringContaining("小明") }) } }), window.location.origin);
  } finally { console.error = originalError; }
});
