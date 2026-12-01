import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  CircleStop,
  Clock3,
  Code2,
  Download,
  FileCode2,
  FlaskConical,
  GitBranch,
  History,
  ImagePlus,
  MousePointer2,
  Monitor,
  PanelLeftClose,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Smartphone,
  Sparkles,
  TerminalSquare,
  X,
} from "lucide-react";
import { useAgentOrchestrator } from "./hooks/use-agent-orchestrator";
import { readImageFile, validateImageFiles } from "./lib/attached-images";
import { localizeLegacyText } from "./lib/localize-legacy";
import { exportVersion } from "./services/export-project";
import { useStudioStore } from "./stores/studio-store";
import type { AgentRun, ArtifactVersion, AttachedImage, ElementTarget, RunEvent } from "./types/studio";

import { TestsPanel } from "./components/TestsPanel";
const RuntimeTestHost = lazy(() => import("./components/RuntimeTestHost"));

const GeneratedSandbox = lazy(() => import("./components/GeneratedSandbox"));

const examples = [
  "创建一个可以添加、筛选和完成任务的轻量项目管理工具",
  "生成一个习惯追踪器，包含连续天数、进度和本地持久化",
  "制作一个个人财务看板，可以记录收支并按分类统计",
];

const eventIcons: Record<RunEvent["type"], typeof Sparkles> = {
  phase_started: Sparkles,
  status: Clock3,
  tool_call: TerminalSquare,
  file_change: FileCode2,
  build_result: Box,
  validation_result: FlaskConical,
  checkpoint: GitBranch,
  warning: Clock3,
  error: CircleStop,
  completed: Check,
};

function Sidebar({ versions, selectedVersion, collapsed, onToggle }: { versions: ArtifactVersion[]; selectedVersion?: ArtifactVersion; collapsed: boolean; onToggle: () => void }) {
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(new Set());
  const projects = useStudioStore((state) => state.projects);
  const project = useStudioStore((state) => state.project);
  const activeRunId = useStudioStore((state) => state.activeRunId);
  const previewVersionId = useStudioStore((state) => state.previewVersionId);
  const setPreviewVersion = useStudioStore((state) => state.setPreviewVersion);
  const setEditingVersion = useStudioStore((state) => state.setEditingVersion);
  const createProject = useStudioStore((state) => state.createProject);
  const selectProject = useStudioStore((state) => state.selectProject);

  return (
    <aside className={collapsed ? "sidebar sidebar-collapsed" : "sidebar"}>
      <div className="logo-row">
        <div className="logo-mark"><span /><span /><span /></div>
        <strong>Orbit</strong>
        <button className="icon-button collapse-button" aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"} aria-expanded={!collapsed} onClick={onToggle}><PanelLeftClose size={17} /></button>
      </div>

      <button className="new-project" disabled={Boolean(activeRunId)} onClick={() => void createProject()}><Plus size={16} /><span>新建项目</span></button>

      <div className="project-label">我的项目 <span>{projects.length}</span></div>
      <div className="project-list">
        {projects.map((item) => {
          const isActive = item.id === project?.id;
          const expanded = isActive && !collapsedProjects.has(item.id);
          return (
            <div className="project-group" key={item.id}>
              <button
                className={isActive ? "project-card active" : "project-card"}
                aria-expanded={expanded}
                disabled={Boolean(activeRunId && !isActive)}
                onClick={() => {
                  setCollapsedProjects((current) => {
                    const next = new Set(current);
                    if (isActive && !next.has(item.id)) next.add(item.id); else next.delete(item.id);
                    return next;
                  });
                  if (!isActive) void selectProject(item.id);
                }}
              >
                <span className="project-icon"><Code2 size={17} /></span>
                <span className="project-copy"><strong>{item.name}</strong><small>React 网页应用</small></span>
                {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>

              {expanded && (
                <div className="project-versions">
                  <div className="history-heading"><span>历史版本</span><History size={14} /></div>
                  <div className="version-list">
                    {[...versions].reverse().map((version) => {
                      const isSelected = version.id === previewVersionId;
                      const isCurrent = version.id === project?.currentVersionId;
                      return (
                        <button
                          key={version.id}
                          className={isSelected ? "version-item selected" : "version-item"}
                          onClick={() => setPreviewVersion(version.id)}
                        >
                          <span className="version-dot" />
                          <span className="version-copy">
                            <strong>版本 {version.sequence}{version.reviewStatus === "pending" ? " · 待审查" : ""}</strong>
                            <small>{localizeLegacyText(version.changeSummary)}</small>
                          </span>
                          {isCurrent && <span className="current-pill">当前</span>}
                        </button>
                      );
                    })}
                    {!versions.length && <p className="empty-versions">成功构建的版本会显示在这里。</p>}
                  </div>
                  {selectedVersion && selectedVersion.id !== project?.currentVersionId && (
                    <button className="edit-version" onClick={() => void setEditingVersion(selectedVersion.id)}>
                      <GitBranch size={15} /> 从版本 {selectedVersion.sequence} 继续编辑
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

    </aside>
  );
}

function TimelineEvent({ event }: { event: RunEvent }) {
  const Icon = eventIcons[event.type];
  return (
    <div className={"timeline-event " + event.status}>
      <div className="event-node">
        {event.status === "active" ? <span className="spinner" /> : <Icon size={13} />}
      </div>
      <div className="event-body">
        <strong>{localizeLegacyText(event.title)}</strong>
        {event.summary && <p>{localizeLegacyText(event.summary)}</p>}
      </div>
    </div>
  );
}

function RunCard({
  run,
  events,
  retry,
  retryDisabled,
}: {
  run?: AgentRun;
  events: RunEvent[];
  retry: (runId: string) => Promise<void>;
  retryDisabled: boolean;
}) {
  const isWorking = Boolean(run && !["completed", "failed", "cancelled"].includes(run.status));
  const [expanded, setExpanded] = useState(isWorking);
  useEffect(() => {
    setExpanded(Boolean(run && !["completed", "failed", "cancelled"].includes(run.status)));
  }, [run?.status]);

  const lastEvent = events.at(-1);
  const statusLabel = run?.status === "completed"
    ? "任务已完成"
    : run?.status === "failed"
      ? "任务失败"
      : run?.status === "cancelled"
        ? "任务已停止"
        : "智能体正在工作";

  return (
    <div className="run-card">
      <div className="run-card-header">
        <span>{statusLabel}</span>
        <div className="run-card-actions">
          <small>{run?.provider === "deepseek" ? "DeepSeek" : "演示模式"}</small>
          {!isWorking && (
            <button onClick={() => setExpanded((value) => !value)}>
              {expanded ? "收起步骤" : "查看 " + events.length + " 个步骤"}
              {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          )}
        </div>
      </div>
      {expanded ? (
        <div className="timeline">{events.map((event) => <TimelineEvent key={event.id} event={event} />)}</div>
      ) : lastEvent ? (
        <div className={"run-summary " + lastEvent.status}>
          {lastEvent.status === "success" ? <Check size={15} /> : <CircleStop size={15} />}
          <div><strong>{localizeLegacyText(lastEvent.title)}</strong>{lastEvent.summary && <span>{localizeLegacyText(lastEvent.summary)}</span>}</div>
        </div>
      ) : null}
      {run?.status === "failed" && (
        <div className="run-retry">
          <span>可从失败步骤继续，已完成的步骤会保留。</span>
          <button disabled={retryDisabled} onClick={() => void retry(run.id)}><RefreshCw size={14} /> 从失败步骤重试</button>
        </div>
      )}
    </div>
  );
}

function ReviewPanel({ run }: { run: AgentRun }) {
  const project = useStudioStore((state) => state.project);
  const active = useStudioStore((state) => state.activeRunId);
  const resolve = useStudioStore((state) => state.resolveReview);
  const preview = useStudioStore((state) => state.setPreviewVersion);
  const versions = useStudioStore((state) => state.versions);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const decide = async (decision: "kept" | "reverted") => {
    setSaving(true); setError("");
    try { await resolve(run.id, decision); } catch { setError("保存审查决定失败，请重试。"); } finally { setSaving(false); }
  };
  const current = project?.currentVersionId === run.resultVersionId;
  return <div className="review-panel">
    <strong>{run.reviewDecision === "pending" ? "测试未通过 · 请审查当前改动" : run.reviewDecision === "kept" ? "已选择保留改动" : "已撤销本次改动"}</strong>
    <p>测试结果可能来自应用问题，也可能是用例判断不准确。当前改动已保留，可预览或继续在对话中提出修正要求。</p>
    {run.testReport?.cases?.filter((test) => test.status === "failed" || test.status === "blocked").map((test) => <details key={test.id} open={test.status === "failed"}>
      <summary>{test.name} · {test.status === "failed" ? "失败" : "未能验证"}</summary>
      <p>预期：{test.expected}</p><p>实际：{test.actual}</p>
    </details>)}
    <div className="version-actions">
      <button onClick={() => preview(run.resultVersionId)}>预览本次改动</button>
      {run.reviewDecision === "pending" && <>
        <button disabled={!!active || saving || !current} onClick={() => void decide("kept")}>保留改动，不撤销</button>
        <button disabled={!!active || saving || !current} onClick={() => void decide("reverted")}>{run.baseVersionId ? "撤销，恢复到版本 " + (versions.find((item) => item.id === run.baseVersionId)?.sequence ?? "原版本") : "撤销，恢复空项目"}</button>
      </>}
    </div>
    {run.reviewDecision === "pending" && !current && <p>当前已切换版本，为避免覆盖后续改动，此处仅供查看。</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

function ConversationPanel({ target, clearTarget }: { target?: ElementTarget; clearTarget: () => void }) {
  const project = useStudioStore((state) => state.project);
  const messages = useStudioStore((state) => state.messages);
  const runs = useStudioStore((state) => state.runs);
  const events = useStudioStore((state) => state.events);
  const versions = useStudioStore((state) => state.versions);
  const queue = useStudioStore((state) => state.queue);
  const activeRunId = useStudioStore((state) => state.activeRunId);
  const previewVersionId = useStudioStore((state) => state.previewVersionId);
  const setPreviewVersion = useStudioStore((state) => state.setPreviewVersion);
  const setEditingVersion = useStudioStore((state) => state.setEditingVersion);
  const { execute, retry, stop } = useAgentOrchestrator();
  const [prompt, setPrompt] = useState("");
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [imageError, setImageError] = useState("");
  const [readingImages, setReadingImages] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const followLatestRef = useRef(true);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll && followLatestRef.current) scroll.scrollTop = scroll.scrollHeight;
  }, [messages.length, events.length, queue.length]);

  const submit = () => {
    const value = prompt.trim() || (images.length
      ? "请根据上传的参考图片生成或修改网页应用，并实现图片所展示的主要交互。"
      : "");
    if (!value || readingImages) return;
    followLatestRef.current = true;
    const attachedImages = images;
    setPrompt("");
    setImages([]);
    setImageError("");
    clearTarget();
    void execute(value, attachedImages, undefined, undefined, target);
  };

  const addImages = async (files: File[]) => {
    if (!files.length || readingImages) return;
    const error = validateImageFiles(files, images);
    if (error) {
      setImageError(error);
      return;
    }
    setReadingImages(true);
    setImageError("");
    try {
      const attached = await Promise.all(files.map(readImageFile));
      setImages((current) => [...current, ...attached]);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "图片读取失败，请重试。");
    } finally {
      setReadingImages(false);
    }
  };

  const latestVersionForRun = (runId: string) => versions.find((version) => version.createdByRunId === runId);

  return (
    <section className="conversation-panel">
      <header className="panel-header">
        <div>
          <div className="panel-kicker"><span className="live-dot" /> 智能体工作区</div>
          <h2>{project?.name ?? "新网页应用"}</h2>
        </div>
        <div className="header-mode"><Bot size={15} /> 智能体团队</div>
      </header>

      <div
        className="conversation-scroll"
        ref={scrollRef}
        onScroll={(event) => {
          const scroll = event.currentTarget;
          followLatestRef.current = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 100;
        }}
      >
        {!messages.length && (
          <div className="welcome-block">
            <div className="welcome-orbit"><Sparkles size={22} /></div>
            <span className="eyebrow">与智能体团队一起构建</span>
            <h1>你想创建什么？</h1>
            <p>描述你想要的网页应用。Orbit 会规划需求、生成 React 代码、检查项目，并保存每个成功版本。</p>
            <div className="example-list">
              {examples.map((example) => (
                <button key={example} onClick={() => setPrompt(example)}><Sparkles size={14} />{example}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => {
          const run = message.runId ? runs.find((item) => item.id === message.runId) : undefined;
          const runEvents = message.role === "assistant" || !message.runId ? [] : events.filter((event) => event.runId === message.runId);
          const version = message.runId ? latestVersionForRun(message.runId) : undefined;
          return (
            <div key={message.id} className={"message-block " + message.role}>
              {message.role === "user" ? (
                <div className="user-message">
                  <span>{message.content}</span>
                  {message.target && <div className="target-reference">{message.target.kind === "code" ? "代码引用：" : "修改元素："}{message.target.selector}<details><summary>查看引用内容</summary><pre>{message.target.code || message.target.text}</pre></details></div>}
                  {Boolean(message.images?.length) && (
                    <div className="message-images">
                      {message.images?.map((image) => (
                        <img key={image.id} src={image.dataUrl} alt={image.name} title={image.name} />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="agent-message">
                  <div className="agent-avatar"><Bot size={17} /></div>
                  <div>
                    <div className="agent-name">Orbit 团队 <span>· 工程师</span></div>
                    <p>{localizeLegacyText(message.content)}</p>
                    {version && (
                      <div className="version-result">
                        <div><GitBranch size={16} /><strong>版本 {version.sequence}</strong></div>
                        <small className="version-parent">{version.parentVersionId ? "基于版本 " + (versions.find((item) => item.id === version.parentVersionId)?.sequence ?? "—") : "初始版本"}</small>
                        <p>{localizeLegacyText(version.changeSummary)}</p>
                        <span>{version.testReport.cases ? version.testReport.cases.filter((test) => test.kind !== "business" && test.status === "passed").length + " 项运行保障检查通过 · 业务测试见检查面板" : version.testReport.checks.filter((check) => check.passed).length + " 项静态检查通过"}</span>
                        <div className="version-actions">
                          <button onClick={() => setPreviewVersion(version.id)} disabled={previewVersionId === version.id}>{previewVersionId === version.id ? "正在预览" : "预览此版本"}</button>
                          <button disabled={Boolean(activeRunId) || project?.editingVersionId === version.id} onClick={() => { clearTarget(); void setEditingVersion(version.id); }}>{project?.editingVersionId === version.id ? "当前编辑版本" : "从此版本继续编辑"}</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {runEvents.length > 0 && (
                <RunCard
                  run={run}
                  events={runEvents}
                  retry={retry}
                  retryDisabled={Boolean(activeRunId)}
                />
              )}
              {message.role === "assistant" && run?.reviewDecision && <ReviewPanel run={run} />}
            </div>
          );
        })}

        {queue.some((item) => item.status === "queued") && (
          <div className="queue-card">
            <Clock3 size={15} />
            <div><strong>排队中的需求</strong>{queue.filter((item) => item.status === "queued").map((item) => <span key={item.id}>{item.instruction}{item.images?.length ? " · " + item.images.length + " 张图片" : ""}</span>)}</div>
          </div>
        )}
      </div>

      <div className="composer-wrap">
        {target && (
          <div className="element-target">
            <MousePointer2 size={16} />
            <div><strong>{target.kind === "code" ? "已引用代码" : "已选中 " + target.tag}</strong><span>{target.kind === "code" ? target.selector : target.text || target.selector}</span>{target.code && <details><summary>查看代码</summary><pre>{target.code}</pre></details>}<small>将基于该引用所属版本修改</small></div>
            <button aria-label="取消元素选择" onClick={clearTarget}><X size={15} /></button>
          </div>
        )}
        {project?.editingVersionId && project.editingVersionId !== project.latestVersionId && (
          <div className="old-version-banner"><GitBranch size={14} /> 正在编辑历史版本，下次构建会创建新分支。</div>
        )}
        <div className="composer">
          <input
            ref={imageInputRef}
            className="image-file-input"
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            multiple
            aria-label="选择参考图片"
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              void addImages(files);
            }}
          />
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder={target ? target.kind === "code" ? "描述如何修改选中的代码…" : "描述如何修改选中元素，例如：按钮改为紫色…" : activeRunId ? "追加需求，当前任务完成后执行…" : "描述应用或提出修改需求…"}
            rows={3}
          />
          {images.length > 0 && (
            <div className="attached-images">
              {images.map((image) => (
                <div className="attached-image" key={image.id}>
                  <img src={image.dataUrl} alt={image.name} />
                  <span title={image.name}>{image.name}</span>
                  <button aria-label={"移除图片 " + image.name} onClick={() => setImages((current) => current.filter((item) => item.id !== image.id))}><X size={13} /></button>
                </div>
              ))}
            </div>
          )}
          {images.length > 0 && <div className="image-disclosure">图片会随需求发送至 DeepSeek · 最多 3 张，合计 2 MB</div>}
          {imageError && <p className="image-error" role="alert">{imageError}</p>}
          <div className="composer-footer">
            <button
              className="add-context"
              disabled={readingImages}
              title="上传 PNG、JPEG、GIF 或 WebP 图片"
              onClick={() => imageInputRef.current?.click()}
            ><ImagePlus size={16} /> {readingImages ? "读取图片中…" : "上传图片"}</button>
            <div className="composer-actions">
              {activeRunId && <button className="stop-button" onClick={stop}><CircleStop size={15} /> 停止</button>}
              <span>{activeRunId ? "当前完成后执行" : "按 Enter 发送"}</span>
              <button className="send-button" aria-label="发送需求" onClick={submit} disabled={readingImages || (!prompt.trim() && !images.length)}><ArrowUp size={17} /></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function EmptyPreview() {
  return (
    <div className="empty-preview">
      <div className="preview-illustration"><Rocket size={28} /><span /><span /></div>
      <h3>应用预览将在这里显示</h3>
      <p>输入需求开始构建。每次成功构建都会保存为可交互、可导出的版本。</p>
    </div>
  );
}

function ArtifactViewer({ version, onSelect }: { version?: ArtifactVersion; onSelect: (target: ElementTarget) => void }) {
  const [tab, setTab] = useState<"preview" | "code" | "tests">("preview");
  const [selecting, setSelecting] = useState(false);
  useEffect(() => { setSelecting(false); }, [version?.id, tab]);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const project = useStudioStore((state) => state.project);
  const runs = useStudioStore((state) => state.runs);
  const setPreviewVersion = useStudioStore((state) => state.setPreviewVersion);
  const latestRun = runs.filter((run) => run.projectId === project?.id).at(-1);

  const files = useMemo(
    () => Object.fromEntries((version?.snapshot.files ?? []).map((file) => [file.path, { code: file.code }])),
    [version],
  );

  return (
    <section className="artifact-viewer">
      <header className="viewer-header">
        <div className="view-tabs">
          <button className={tab === "preview" ? "active" : ""} onClick={() => setTab("preview")}><Play size={14} /> 预览</button>
          <button className={tab === "code" ? "active" : ""} onClick={() => setTab("code")}><Code2 size={14} /> 代码</button>
          <button className={tab === "tests" ? "active" : ""} onClick={() => setTab("tests")}><FlaskConical size={14} /> 检查</button>
        </div>
        <div className="viewer-actions">
          {tab === "preview" && <>
          <button
            className={selecting ? "select-element active" : "select-element"}
            disabled={!version || tab !== "preview"}
            aria-pressed={selecting}
            onClick={() => setSelecting((value) => !value)}
          ><MousePointer2 size={14} /> {selecting ? "取消选择" : "选择元素"}</button>
          <div className="device-toggle">
            <button aria-label="桌面预览" className={device === "desktop" ? "active" : ""} onClick={() => setDevice("desktop")}><Monitor size={14} /></button>
            <button aria-label="手机预览" className={device === "mobile" ? "active" : ""} onClick={() => setDevice("mobile")}><Smartphone size={14} /></button>
          </div>
          <button className="icon-button" onClick={() => setPreviewVersion(project?.currentVersionId)} aria-label="加载当前版本"><RefreshCw size={15} /></button>
          </>}
          {tab !== "tests" && <button className="export-button" disabled={!version} onClick={() => version && void exportVersion(version)}><Download size={14} /> 导出</button>}
        </div>
      </header>
      {selecting && <div className="preview-banner">点击预览中的元素，然后在左侧描述修改需求。按 Esc 可取消。</div>}

      {version && version.id !== project?.currentVersionId && (
        <div className="preview-banner">
          正在预览历史版本 {version.sequence}。
          <button onClick={() => setPreviewVersion(project?.currentVersionId)}>返回当前版本</button>
        </div>
      )}

      {version && version.id === project?.currentVersionId && latestRun?.status === "failed" && (
        <div className="preview-failure-banner" role="status">
          最近一次生成失败，当前显示的是上一个成功版本（版本 {version.sequence}）。请查看对话中的错误并重试。
        </div>
      )}

      <div className={"viewer-content " + (tab === "preview" ? device : "desktop") + (tab === "tests" ? " tests-content" : "")}>
        {tab === "tests" ? <TestsPanel selectedId={version?.id} /> : !version ? (
          <EmptyPreview />
        ) : (
          <div className="sandpack-frame">
            <Suspense fallback={<div className="sandbox-loading"><span className="spinner" /> 正在加载隔离预览…</div>}>
              <GeneratedSandbox versionId={version.id} files={files} mode={tab === "code" ? "code" : "preview"}
                selecting={selecting}
                onSelect={(target) => { setSelecting(false); onSelect(target); }}
                onCancel={() => setSelecting(false)}
                onCodeSelect={onSelect}
              />
            </Suspense>
          </div>
        )}
      </div>
    </section>
  );
}

export function App() {
  const [target, setTarget] = useState<ElementTarget>();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const hydrate = useStudioStore((state) => state.hydrate);
  const hydrated = useStudioStore((state) => state.hydrated);
  const project = useStudioStore((state) => state.project);
  const versions = useStudioStore((state) => state.versions);
  const previewVersionId = useStudioStore((state) => state.previewVersionId);

  useEffect(() => { void hydrate(); }, [hydrate]);

  const selectedVersion = versions.find((version) => version.id === previewVersionId);
  useEffect(() => { setTarget(undefined); }, [project?.id, selectedVersion?.id]);

  if (!hydrated) {
    return <div className="boot-screen"><div className="logo-mark large"><span /><span /><span /></div><p>正在打开工作区…</p></div>;
  }

  return (
    <main className={sidebarCollapsed ? "studio-shell studio-sidebar-collapsed" : "studio-shell"}>
      <Suspense fallback={null}><RuntimeTestHost /></Suspense>
      <Sidebar versions={versions} selectedVersion={selectedVersion} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((value) => !value)} />
      <ConversationPanel key={`conversation-${project?.id}`} target={target} clearTarget={() => setTarget(undefined)} />
      <ArtifactViewer key={`viewer-${project?.id}`} version={selectedVersion} onSelect={setTarget} />
    </main>
  );
}
