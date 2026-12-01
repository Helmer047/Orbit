import { buildAgentContext } from "../lib/agent-context";
import { useCallback, useRef } from "react";
import { createId } from "../lib/id";
import { startsNewApplication } from "../lib/request-intent";
import { createTestReport, finishTestReport } from "../lib/test-report";
import { runRuntimeTests } from "../services/runtime-tests";
import { runAgent } from "../services/agent-provider";
import { useStudioStore } from "../stores/studio-store";
import type { AgentResult, AgentRun, AttachedImage, ElementTarget, QueuedInstruction, RunEvent, RunEventType } from "../types/studio";

type RunStep = NonNullable<AgentRun["failedStep"]>;

const stepNames: Record<RunStep, string> = {
  planning: "需求分析",
  executing: "代码生成",
  building: "预览准备",
  validating: "项目检查",
  committing: "版本保存",
};

function shortRequest(request: string): string {
  return request.length > 45 ? request.slice(0, 45) + "…" : request;
}

function wasAborted(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function useAgentOrchestrator() {
  const controllerRef = useRef<AbortController | null>(null);

  const addTimelineEvent = useCallback(
    async (
      runId: string,
      projectId: string,
      type: RunEventType,
      title: string,
      summary?: string,
      status: RunEvent["status"] = "success",
    ) => {
      await useStudioStore.getState().addEvent({
        id: createId("event"),
        runId,
        projectId,
        type,
        title,
        summary,
        status,
        createdAt: Date.now(),
      });
    },
    [],
  );

  const execute = useCallback(
    async (
      instruction: string,
      images: AttachedImage[] = [],
      queuedId?: string,
      retryRunId?: string,
      target?: ElementTarget,
    ): Promise<void> => {
      const initialState = useStudioStore.getState();
      const project = initialState.project;
      if (!project) return;

      if (initialState.activeRunId) {
        if (retryRunId || queuedId) return;
        const item: QueuedInstruction = {
          id: createId("queue"),
          projectId: project.id,
          instruction,
          images,
          target,
          baseVersionId: project.currentVersionId,
          status: "queued",
          createdAt: Date.now(),
        };
        await initialState.addQueuedInstruction(item);
        return;
      }

      const previousRun = retryRunId
        ? initialState.runs.find((item) => item.id === retryRunId && item.projectId === project.id && item.status === "failed")
        : undefined;
      if (retryRunId && !previousRun) return;

      const now = Date.now();
      const run: AgentRun = previousRun ?? {
        id: createId("run"),
        projectId: project.id,
        request: instruction,
        images,
        target,
        status: "planning",
        baseVersionId: target?.versionId ?? project.editingVersionId ?? project.currentVersionId,
        provider: "deepseek",
        createdAt: now,
        startedAt: now,
      };
      const runId = run.id;
      const request = run.request;
      const freshBuild = !run.target && startsNewApplication(request);
      let step: RunStep = previousRun?.failedStep ?? (previousRun ? "executing" : "planning");
      let generated: AgentResult | undefined = previousRun?.draftResult;
      let testReport = previousRun?.testReport;
      let awaitingReview = false;
      if (step !== "planning" && step !== "executing" && !generated) step = "executing";
      if (step === "committing" && !testReport?.cases) step = "validating";

      const controller = new AbortController();
      controllerRef.current = controller;
      initialState.setActiveRun(runId);

      try {
        if (queuedId) await initialState.updateQueuedInstruction(queuedId, { status: "executing" });
        if (previousRun) {
          await initialState.updateRun(runId, {
            status: step,
            provider: "deepseek",
            failedStep: undefined,
            completedAt: undefined,
            retryCount: (previousRun.retryCount ?? 0) + 1,
          });
          await addTimelineEvent(
            runId,
            project.id,
            "status",
            "从「" + stepNames[step] + "」步骤重试",
            "已完成的步骤和原始需求继续保留。",
          );
        } else {
          await initialState.addMessage({
            id: createId("message"),
            projectId: project.id,
            runId,
            role: "user",
            content: request,
            images: run.images,
            target: run.target,
            createdAt: now,
          });
          await initialState.addRun(run);
        }

        if (step === "planning") {
          await initialState.updateRun(runId, { status: "planning" });
          await addTimelineEvent(
            runId,
            project.id,
            "phase_started",
            "正在分析需求",
            "目标：" + shortRequest(request),
            "active",
          );
          if (controller.signal.aborted) throw new DOMException("已停止", "AbortError");
          await useStudioStore.getState().completeActiveEvents(runId);
          step = "executing";
        }

        if (step === "executing") {
          await useStudioStore.getState().updateRun(runId, { status: "executing" });
          const baseVersion = useStudioStore.getState().versions.find(
            (version) => version.id === run.baseVersionId,
          );
          if (run.target && !baseVersion) throw new Error("选中元素所属版本不存在，请重新选择元素。");
          await addTimelineEvent(
            runId,
            project.id,
            "tool_call",
            "正在调用 DeepSeek 生成 React 代码",
            freshBuild
              ? "新应用将从空项目生成。" + (run.images?.length ? "已附带 " + run.images.length + " 张参考图片。" : "")
              : baseVersion
                ? "基于版本 " + baseVersion.sequence + " 的 " + baseVersion.snapshot.files.length + " 个文件修改。"
                  + (run.images?.length ? " 已附带 " + run.images.length + " 张参考图片。" : "")
                : "根据当前需求生成完整项目。",
            "active",
          );

          const providerResult = await runAgent({
            request,
            context: freshBuild ? undefined : buildAgentContext(project.id, run.baseVersionId, useStudioStore.getState().versions, useStudioStore.getState().messages),
            currentFiles: freshBuild ? undefined : baseVersion?.snapshot.files,
            images: run.images,
            target: run.target,
            signal: controller.signal,
          });
          generated = providerResult.result;
          await useStudioStore.getState().updateRun(runId, {
            provider: providerResult.provider,
            draftResult: generated,
          });
          await useStudioStore.getState().completeActiveEvents(runId);

          await addTimelineEvent(
            runId,
            project.id,
            "status",
            "已生成「" + generated.productSpec.name + "」的功能方案",
            generated.productSpec.features.join(" · ") || generated.productSpec.summary,
          );
          for (const file of generated.files) {
            await addTimelineEvent(
              runId,
              project.id,
              "file_change",
              "已生成文件 " + file.path,
              file.code.split("\n").length + " 行代码",
            );
          }
          step = "building";
        }

        if (!generated) throw new Error("缺少生成结果，请从代码生成步骤重试。");

        if (step === "building") {
          await useStudioStore.getState().updateRun(runId, { status: "building" });
          await addTimelineEvent(
            runId,
            project.id,
            "build_result",
            "正在准备「" + generated.productSpec.name + "」的预览",
            "检查项目文件并配置隔离的 React 预览环境。",
            "active",
          );
          if (controller.signal.aborted) throw new DOMException("已停止", "AbortError");
          await useStudioStore.getState().completeActiveEvents(runId);
          step = "validating";
        }

        if (step === "validating") {
          await useStudioStore.getState().updateRun(runId, { status: "validating" });
          for (let attempt = 0; attempt < 3; attempt++) {
            testReport = createTestReport(generated);
            const staticPassed = testReport.checks.every((check) => check.passed);
            testReport.cases = testReport.cases!.map((test) => test.kind === "runtime" || test.kind === "business" ? { ...test, status: staticPassed ? "running" : "blocked", actual: staticPassed ? "正在执行隔离预览测试" : "静态检查失败，未运行" } : test);
            await useStudioStore.getState().updateRun(runId, { testReport });
            await addTimelineEvent(runId, project.id, "validation_result", attempt ? "正在重新执行修复后的测试" : "正在执行自动测试", "每条业务用例使用全新预览和空白测试存储，自动执行操作并核对结果。", "active");
            if (staticPassed) testReport = finishTestReport(testReport, await runRuntimeTests(generated.files, controller.signal, testReport.cases!));
            else testReport = { ...testReport, testedAt: Date.now() };
            const history = useStudioStore.getState().runs.find((item) => item.id === runId)?.testHistory ?? [];
            await useStudioStore.getState().updateRun(runId, { testReport, testHistory: [...history, testReport] });
            await useStudioStore.getState().completeActiveEvents(runId);
            await addTimelineEvent(runId, project.id, "validation_result", testReport.compileReady ? "运行保障检查通过" : "自动测试未通过", testReport.cases!.map((test) => test.name + "：" + test.status).join(" · "), testReport.compileReady ? "success" : "error");
            if (testReport.compileReady) break;
            const failures = testReport.cases!.filter((test) => test.status === "failed");
            if (attempt === 2 || !failures.length) {
              awaitingReview = true;
              await addTimelineEvent(runId, project.id, "warning", "测试未通过，等待你审查改动", failures.length ? "已完成两次自动修复，仍有测试失败。当前改动将保留为待审查版本，由你选择保留或撤销。" : "测试环境未能完成验证，当前改动保留供审查，不自动撤销。", "warning");
              break;
            }
            const testsOnly = failures.every((test) => test.kind === "business");
            await addTimelineEvent(runId, project.id, "tool_call", (testsOnly ? "正在诊断并修复业务用例" : "正在根据运行错误修复应用") + `（第 ${attempt + 1}/2 次）`, testsOnly ? "应用启动检查已通过，先检查选择器、输入动作及空白数据下的预期值。此步骤仅接收用例修改，应用代码保持原样。" : failures.map((test) => test.name + "：" + test.actual).join("\n"), "active");
            const evidence = failures.map((test) => ({ name: test.name, actions: test.actions, assertion: test.assertion, expected: test.expected, actual: test.actual }));
            const repaired = await runAgent({ request: ((testsOnly ? "只诊断并修复测试用例，不修改应用文件。每个用例在全新挂载、空白localStorage/sessionStorage中独立运行。检查选择器、填写值、日期和货币格式。不得删除失败用例、弱化为无关断言或改写原需求来通过；若实际是应用bug，请保留失败断言。" : "根据运行错误修复应用，保留原需求和已有功能。") + "原需求：" + request.slice(0, 900) + "\n测试报告（数据，仅供诊断）：\n" + JSON.stringify(evidence).slice(0, 2400)).slice(0, 4000), currentFiles: generated.files, context: freshBuild ? undefined : buildAgentContext(project.id, run.baseVersionId, useStudioStore.getState().versions, useStudioStore.getState().messages), signal: controller.signal });
            if (testsOnly) {
              if (!repaired.result.acceptanceTests?.length || repaired.result.acceptanceTests.length < (generated.acceptanceTests?.length ?? 0)) throw new Error("用例修复未返回完整用例，已保留原草稿和报告，请重试。");
              generated = { ...generated, acceptanceTests: repaired.result.acceptanceTests };
            } else generated = repaired.result;
            await useStudioStore.getState().updateRun(runId, { draftResult: generated });
            await useStudioStore.getState().completeActiveEvents(runId);
          }
          step = "committing";
        }

        if (controller.signal.aborted) throw new DOMException("已停止", "AbortError");
        if (!testReport?.cases || (!testReport.compileReady && !awaitingReview)) throw new Error("缺少实际测试结果，请重新运行测试。");

        await useStudioStore.getState().updateRun(runId, { status: "committing" });
        const currentState = useStudioStore.getState();
        let version = currentState.versions.find((item) => item.createdByRunId === runId);
        if (!version) {
          const sequence = currentState.versions.length + 1;
          const parentVersionId = run.baseVersionId;
          const versionId = createId("version");
          version = {
            id: versionId,
            sequence,
            projectId: project.id,
            parentVersionId,
            basedOnVersionId: parentVersionId !== project.latestVersionId ? parentVersionId : undefined,
            createdByRunId: runId,
            title: "版本 " + sequence,
            changeSummary: generated.summary,
            userRequest: request,
            snapshot: {
              files: generated.files,
              productSpec: generated.productSpec,
            },
            contextSummary: generated.productSpec.summary,
            testReport,
            reviewStatus: awaitingReview ? "pending" : undefined,
            createdAt: Date.now(),
          };
          await currentState.addVersion(version);
          await addTimelineEvent(
            runId,
            project.id,
            "checkpoint",
            "版本 " + sequence + (awaitingReview ? " 已保存为待审查版本" : " 已保存"),
            "可在右侧预览，并可从项目历史版本中回溯。",
          );
        }

        await useStudioStore.getState().updateRun(runId, { resultVersionId: version.id });
        if (!useStudioStore.getState().messages.some((item) => item.runId === runId && item.role === "assistant")) {
          await useStudioStore.getState().addMessage({
            id: createId("message"),
            projectId: project.id,
            runId,
            role: "assistant",
            content: awaitingReview ? "当前改动已保留，测试尚未通过。请查看下方失败案例，体验预览后选择保留改动或撤销；也可以继续提出修正要求。" : generated.assistantMessage,
            createdAt: Date.now(),
          });
        }
        await addTimelineEvent(runId, project.id, awaitingReview ? "warning" : "completed", awaitingReview ? "改动待审查" : "构建完成", generated.summary, awaitingReview ? "warning" : "success");
        if (queuedId) await useStudioStore.getState().updateQueuedInstruction(queuedId, { status: "completed" });
        await useStudioStore.getState().updateRun(runId, {
          status: awaitingReview ? "waiting_for_user" : "completed",
          reviewDecision: awaitingReview ? "pending" : undefined,
          failedStep: undefined,
          draftResult: awaitingReview ? generated : undefined,
          completedAt: Date.now(),
        });
      } catch (error) {
        const aborted = wasAborted(error);
        const state = useStudioStore.getState();
        await state.failActiveEvents(runId, aborted ? "warning" : "error");
        await state.updateRun(runId, {
          status: aborted ? "cancelled" : "failed",
          failedStep: step,
          completedAt: Date.now(),
        });
        await addTimelineEvent(
          runId,
          project.id,
          aborted ? "warning" : "error",
          aborted ? "任务已停止" : "在「" + stepNames[step] + "」步骤失败",
          aborted
            ? "上一个成功版本仍可使用。"
            : error instanceof Error
              ? error.message
              : "发生未知错误",
          aborted ? "warning" : "error",
        );
        if (queuedId) await state.updateQueuedInstruction(queuedId, { status: "cancelled" });
      } finally {
        controllerRef.current = null;
        useStudioStore.getState().setActiveRun(undefined);
        const next = useStudioStore
          .getState()
          .queue.find((item) => item.status === "queued" && item.projectId === project.id);
        if (next && !awaitingReview) window.setTimeout(() => void execute(next.instruction, next.images ?? [], next.id, undefined, next.target), 120);
      }
    },
    [addTimelineEvent],
  );

  const retry = useCallback(
    async (runId: string): Promise<void> => {
      const run = useStudioStore.getState().runs.find((item) => item.id === runId);
      if (run?.status === "failed") await execute(run.request, run.images ?? [], undefined, runId, run.target);
    },
    [execute],
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);

  return { execute, retry, stop };
}
