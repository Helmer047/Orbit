import { useEffect, useRef, useState } from "react";
import { createTestReport, finishTestReport } from "../lib/test-report";
import { runRuntimeTests, useRuntimeTests } from "../services/runtime-tests";
import { useStudioStore } from "../stores/studio-store";
import type { ArtifactVersion, TestReport } from "../types/studio";

const labels = { pending: "待验收", running: "执行中", passed: "通过", failed: "失败", blocked: "未能执行" };
function Cases({ report }: { report: TestReport }) {
  const automated = report.cases?.filter((test) => test.kind === "static" || test.kind === "runtime") ?? [];
  const business = report.cases?.filter((test) => test.kind === "business") ?? [];
  const automatedPassed = automated.filter((test) => test.status === "passed").length;
  const businessPassed = business.filter((test) => test.status === "passed").length;
  const businessFailed = business.filter((test) => test.status === "failed").length;
  return <>
    <details className="test-group test-group-default">
      <summary><span>运行保障检查</span><small>{report.cases ? `${automatedPassed}/${automated.length} 通过` : `${report.checks.filter((check) => check.passed).length}/${report.checks.length} 项静态检查 · 运行测试未执行`}</small></summary>
      {!report.cases && <p>此历史版本仅有静态检查记录。点击“重新测试此版本”可补充运行结果。</p>}
      {!report.cases && report.checks.map((check) => <div className="test-check" key={check.label}>{check.passed ? "✓" : "×"} {check.label}：{check.detail}</div>)}
      {automated.map((test) => <details className={"test-case " + test.status} key={test.id}>
        <summary><span>{test.name}</span><small>{test.status === "pending" ? "待执行" : labels[test.status]}</small></summary>
        <ol>{test.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
        <p><strong>预期：</strong>{test.expected}</p>
        <p><strong>实际：</strong>{test.actual || "尚未执行"}</p>
      </details>)}
    </details>
    <section className="test-group-business" aria-label="业务需求用例">
      <h4>业务需求用例 <small>{business.length ? `${business.length - businessPassed - businessFailed} 项未验证 · ${businessPassed} 项通过${businessFailed ? ` · ${businessFailed} 项失败` : ""}` : "此版本无自动业务用例"}</small></h4>
      {business.length > 0 && <p>每条用例使用空白测试数据独立运行，不读取你的业务记录。</p>}
      {business.map((test) => <details className={"test-case " + test.status} key={test.id}>
      <summary><span>{test.name}</span><small>{labels[test.status]}</small></summary>
      <ol>{test.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
      <p><strong>预期：</strong>{test.expected}</p>
      <p><strong>实际：</strong>{test.actual || "尚未执行"}</p>
    </details>)}
    </section>
  </>;
}

export function TestsPanel({ selectedId }: { selectedId?: string }) {
  const versions = useStudioStore((state) => state.versions);
  const runs = useStudioStore((state) => state.runs);
  const active = useStudioStore((state) => state.activeRunId);
  const update = useStudioStore((state) => state.updateTestReport);
  const testing = useRuntimeTests((state) => Boolean(state.job));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const rerun = async (version: ArtifactVersion) => {
    setBusy(true); setError("");
    controller.current = new AbortController();
    try {
      let report = createTestReport({ ...version.snapshot, summary: version.changeSummary, assistantMessage: "" });
      const previousBusiness = version.testReport.cases?.filter((test) => test.kind === "business");
      if (previousBusiness?.length) report.cases = [...report.cases!.filter((test) => test.kind !== "business"), ...previousBusiness.map((test) => ({ ...test, status: "pending" as const, actual: undefined }))];
      if (report.checks.every((check) => check.passed)) report = finishTestReport(report, await runRuntimeTests(version.snapshot.files, controller.current.signal, report.cases!));
      else report = finishTestReport(report, Object.fromEntries(["compile", "mount", "errors", "storage"].map((id) => [id, { status: "blocked", actual: "静态检查失败，未执行" }])));
      await update(version.id, report);
    } catch (error) { setError(error instanceof Error ? error.message : "测试失败"); }
    finally { setBusy(false); controller.current = null; }
  };
  return <div className="tests-panel">
    <h3>版本测试报告</h3><p>运行保障和业务需求用例均由平台自动执行。展开用例可查看测试步骤与实际结果。</p>
    {busy && <p role="status">正在执行运行测试（每条用例最长 45 秒）… <button onClick={() => controller.current?.abort()}>停止测试</button></p>}
    {error && <p role="alert">{error}</p>}
    {[...runs].reverse().filter((run) => run.testReport && !versions.some((version) => version.createdByRunId === run.id)).map((run) => <details className="test-version" key={run.id} open>
      <summary>待保存版本 · {run.status === "failed" ? "测试／生成失败" : run.status === "cancelled" ? "已停止" : "测试中"}</summary><p>{run.request}</p>
      <Cases report={run.testReport!} />
      {run.testHistory && run.testHistory.length > 1 && <details><summary>前次测试记录</summary>{run.testHistory.slice(0, -1).map((report, i) => <div key={i}><h4>第 {i + 1} 次</h4><Cases report={report} /></div>)}</details>}
    </details>)}
    {[...versions].reverse().map((version) => <details className="test-version" key={version.id} open={version.id === selectedId}>
      <summary>版本 {version.sequence} {version.parentVersionId && "· 基于版本 " + (versions.find((item) => item.id === version.parentVersionId)?.sequence ?? "未知")}</summary>
      <p>{version.changeSummary}</p><button disabled={Boolean(active) || testing || busy} onClick={() => void rerun(version)}>重新测试此版本</button>
      {version.testReport.testedAt && <p>最近测试：{new Date(version.testReport.testedAt).toLocaleString()}</p>}
      <Cases report={version.testReport} />
      {(runs.find((run) => run.id === version.createdByRunId)?.testHistory?.length ?? 0) > 1 && <details><summary>自动修复前的测试记录</summary>{runs.find((run) => run.id === version.createdByRunId)!.testHistory!.slice(0, -1).map((report, i) => <Cases key={i} report={report} />)}</details>}
    </details>)}
    {!versions.length && !runs.some((run) => run.testReport) && <p>生成完成后，会在这里按版本展示测试用例与执行结果。</p>}
  </div>;
}
