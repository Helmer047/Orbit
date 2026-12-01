import { describe, expect, it } from "vitest";
import { codeSelectionTarget } from "./code-selection";

describe("代码引用", () => {
  it("保留精确片段、所属版本和行范围，末尾换行不多算一行", () => {
    const source = "first\nsecond\nthird";
    expect(codeSelectionTarget("v1", "/App.js", source, 2, 13)).toMatchObject({
      kind: "code", versionId: "v1", filePath: "/App.js",
      code: "rst\nsecond\n", startLine: 1, endLine: 2, selector: "/App.js:1-2",
    });
    expect(codeSelectionTarget("v2", "/App.js", source, 6, 12)?.selector).toBe("/App.js:2");
  });
  it("忽略空选区，拒绝越界和过大的引用", () => {
    expect(codeSelectionTarget("v1", "/App.js", "abc", 1, 1)).toBeUndefined();
    expect(() => codeSelectionTarget("v1", "/App.js", "abc", -1, 2)).toThrow("无效");
    expect(() => codeSelectionTarget("v1", "/App.js", "abc", 0, 4)).toThrow("无效");
    expect(() => codeSelectionTarget("v1", "/App.js", "a".repeat(4001), 0, 4001)).toThrow("4000");
  });
});
