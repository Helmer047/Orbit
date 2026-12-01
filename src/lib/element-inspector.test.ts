// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { inspectorSource } from "./element-inspector";

it("only selects in enabled mode, selects the enclosing button, and blocks its normal action", () => {
  document.body.innerHTML = "<main><button><span>保存</span></button></main>";
  const send = vi.spyOn(window, "postMessage").mockImplementation(() => {});
  const action = vi.fn();
  const button = document.querySelector("button")!;
  button.addEventListener("click", action);
  new Function(inspectorSource("test-token", window.location.origin))();
  button.click();
  expect(action).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new MessageEvent("message", {
    source: window, origin: window.location.origin,
    data: { orbitInspector: "wrong-token", type: "mode", enabled: true },
  }));
  button.click();
  expect(action).toHaveBeenCalledTimes(2);
  window.dispatchEvent(new MessageEvent("message", {
    source: window, origin: window.location.origin,
    data: { orbitInspector: "test-token", type: "mode", enabled: true },
  }));
  document.querySelector("span")!.click();
  expect(action).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({
    type: "selected",
    target: expect.objectContaining({ tag: "button", text: "保存", selector: "body > main > button" }),
  }), window.location.origin);
  button.click();
  expect(action).toHaveBeenCalledTimes(3);
  send.mockRestore();
});
