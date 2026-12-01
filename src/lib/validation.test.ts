import { describe, expect, it } from "vitest";
import { validateGeneratedFiles } from "./validation";

describe("validateGeneratedFiles", () => {
  it("accepts a complete persistent React project", () => {
    const report = validateGeneratedFiles([
      { path: "/App.js", code: "localStorage.setItem('item', '1')" },
      { path: "/index.js", code: "render()" },
      { path: "/styles.css", code: "body {}" },
      { path: "/package.json", code: '{"dependencies":{"react":"latest"}}' },
    ]);

    expect(report.requiredFilesPresent).toBe(true);
    expect(report.storageDetected).toBe(true);
    expect(report.checks.every((check) => check.passed)).toBe(true);
  });

  it("reports missing required files", () => {
    const report = validateGeneratedFiles([{ path: "/App.js", code: "export default function App() {}" }]);

    expect(report.requiredFilesPresent).toBe(false);
    expect(report.compileReady).toBe(false);
  });

  it("rejects unsafe runtime APIs and unsupported dependencies", () => {
    const report = validateGeneratedFiles([
      { path: "/App.js", code: "eval('alert(1)')" },
      { path: "/index.js", code: "render()" },
      { path: "/styles.css", code: "body {}" },
      { path: "/package.json", code: '{"dependencies":{"unknown-package":"latest"}}' },
    ]);

    expect(report.checks.find((check) => check.label === "沙箱安全检查")?.passed).toBe(false);
    expect(report.checks.find((check) => check.label === "导出依赖检查")?.passed).toBe(false);
  });
});
