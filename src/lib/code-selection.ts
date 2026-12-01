import type { ElementTarget } from "../types/studio";

export function codeSelectionTarget(versionId: string, filePath: string, source: string, from: number, to: number): ElementTarget | undefined {
  if (from === to) return undefined;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > source.length || from > to) throw new Error("代码选区无效，请重新选择。");
  if (to - from > 4000) throw new Error("一次最多引用 4000 个字符，请缩小选区。");
  const code = source.slice(from, to);
  const startLine = source.slice(0, from).split("\n").length;
  const endLine = source.slice(0, to - 1).split("\n").length;
  return { kind: "code", versionId, filePath, startLine, endLine, code,
    selector: filePath + ":" + startLine + (startLine === endLine ? "" : "-" + endLine),
    tag: "code", text: code.slice(0, 300), html: "" };
}
