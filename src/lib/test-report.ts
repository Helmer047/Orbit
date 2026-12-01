import type { AgentResult, TestCase, TestReport } from "../types/studio";
import { validateGeneratedFiles } from "./validation";

export function createTestReport(result: AgentResult): TestReport {
  const report = validateGeneratedFiles(result.files);
  const cases: TestCase[] = report.checks.map((check, i) => ({
    id: "static-" + i, name: check.label, kind: "static", status: check.passed ? "passed" : "failed",
    steps: ["扫描项目文件及声明的依赖（不执行应用）"], expected: check.label + "符合平台规则", actual: check.detail,
  }));
  for (const [id, name, expected] of [
    ["compile", "React 实际编译", "代码可由预览编译器加载并执行"],
    ["mount", "应用挂载", "#root 内出现可渲染的内容"],
    ["errors", "启动运行异常", "挂载后 3 秒内无未捕获异常、Promise 拒绝或 console.error"],
    ["storage", "浏览器存储读写", "临时测试键写入、读取、删除成功（不代表业务持久化已通过）"],
  ]) cases.push({ id, name, kind: "runtime", status: "pending", steps: ["在独立测试预览中加载当前代码", expected], expected });
  (result.acceptanceTests ?? []).slice(0, 8).forEach((test, i) => cases.push({ ...test, id: "business-" + i, kind: "business", status: "pending" }));
  return { ...report, compileReady: false, cases };
}

export function finishTestReport(report: TestReport, results: Record<string, { status: TestCase["status"]; actual: string }>): TestReport {
  const cases = report.cases!.map((test) => results[test.id] ? { ...test, ...results[test.id] } : test.kind === "business" ? { ...test, status: "blocked" as const, actual: "测试环境未返回执行结果，未能验证" } : test);
  return { ...report, cases, testedAt: Date.now(), compileReady: cases.filter((test) => test.kind === "static" || test.kind === "runtime").every((test) => test.status === "passed") && !cases.some((test) => test.kind === "business" && test.status === "failed") };
}
