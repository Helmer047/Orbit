import { create } from "zustand";
import { db } from "../data/database";
import { createId } from "../lib/id";
import { createDemoResult } from "../lib/demo-template";
import type {
  AgentRun,
  ArtifactVersion,
  Message,
  Project,
  QueuedInstruction,
  RunEvent,
  TestReport,
} from "../types/studio";

interface StudioState {
  hydrated: boolean;
  projects: Project[];
  project?: Project;
  messages: Message[];
  runs: AgentRun[];
  events: RunEvent[];
  versions: ArtifactVersion[];
  queue: QueuedInstruction[];
  previewVersionId?: string;
  activeRunId?: string;

  hydrate: () => Promise<void>;
  createProject: () => Promise<void>;
  selectProject: (projectId: string) => Promise<void>;
  addMessage: (message: Message) => Promise<void>;
  addRun: (run: AgentRun) => Promise<void>;
  updateRun: (runId: string, patch: Partial<AgentRun>) => Promise<void>;
  addEvent: (event: RunEvent) => Promise<void>;
  completeActiveEvents: (runId: string) => Promise<void>;
  failActiveEvents: (runId: string, status: "error" | "warning") => Promise<void>;
  addVersion: (version: ArtifactVersion) => Promise<void>;
  updateTestReport: (versionId: string, report: TestReport) => Promise<void>;
  resolveReview: (runId: string, decision: "kept" | "reverted") => Promise<void>;
  setPreviewVersion: (versionId?: string) => void;
  setEditingVersion: (versionId: string) => Promise<void>;
  addQueuedInstruction: (item: QueuedInstruction) => Promise<void>;
  updateQueuedInstruction: (id: string, patch: Partial<QueuedInstruction>) => Promise<void>;
  setActiveRun: (runId?: string) => void;
}

async function createInitialProject(): Promise<Project> {
  const now = Date.now();
  const project: Project = {
    id: createId("project"),
    name: "未命名网页应用",
    artifactType: "web-app",
    createdAt: now,
    updatedAt: now,
  };
  await db.projects.add(project);
  return project;
}

const selectedProjectKey = "orbit:selected-project-id";
let projectSelectionGeneration = 0;

function rememberProject(projectId: string): void {
  try { window.localStorage.setItem(selectedProjectKey, projectId); } catch { /* IndexedDB remains the source of truth. */ }
}

function lastSelectedProjectId(): string | null {
  try { return window.localStorage.getItem(selectedProjectKey); } catch { return null; }
}

function orderProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
}

async function loadProjectWorkspace(selectedProject: Project) {
    let project = selectedProject;
    const [messages, runs, events, savedVersions, queue] = await Promise.all([
      db.messages.where("projectId").equals(project.id).sortBy("createdAt"),
      db.runs.where("projectId").equals(project.id).sortBy("createdAt"),
      db.runEvents.where("projectId").equals(project.id).sortBy("createdAt"),
      db.versions.where("projectId").equals(project.id).sortBy("sequence"),
      db.queuedInstructions.where("projectId").equals(project.id).sortBy("createdAt"),
    ]);

    // Refresh only snapshots produced by the original built-in demo template.
    // This keeps existing local projects and user-generated versions intact.
    const demoRunIds = new Set(runs.filter((run) => run.provider === "demo").map((run) => run.id));
    const versions = savedVersions.map((version) => {
      const legacyTemplate = version.snapshot.files.some(
        (file) => file.path === "/App.js" && file.code.includes("Move work forward."),
      );
      if (!demoRunIds.has(version.createdByRunId) || !legacyTemplate) return version;

      const localized = createDemoResult(version.userRequest);
      return {
        ...version,
        title: `版本 ${version.sequence}`,
        changeSummary: localized.summary,
        contextSummary: localized.productSpec.summary,
        snapshot: { files: localized.files, productSpec: localized.productSpec },
      };
    });
    const migrated = versions.filter((version, index) => version !== savedVersions[index]);
    if (migrated.length) {
      const localizedProject = project.name === "Momentum" ? { ...project, name: "轻舟任务" } : project;
      await db.transaction("rw", db.versions, db.projects, async () => {
        await db.versions.bulkPut(migrated);
        if (localizedProject !== project) await db.projects.put(localizedProject);
      });
      project = localizedProject;
    }

    return { project, messages, runs, events, versions, queue };
}

export const useStudioStore = create<StudioState>((set, get) => ({
  hydrated: false,
  projects: [],
  messages: [],
  runs: [],
  events: [],
  versions: [],
  queue: [],

  hydrate: async () => {
    const selectionGeneration = ++projectSelectionGeneration;
    const storedProjects = await db.projects.toArray();
    const projects = storedProjects.length ? storedProjects : [await createInitialProject()];
    const selectedId = lastSelectedProjectId();
    const selected = projects.find((item) => item.id === selectedId) ?? orderProjects(projects)[0];
    const workspace = await loadProjectWorkspace(selected);
    if (selectionGeneration !== projectSelectionGeneration) return;

    set({
      hydrated: true,
      projects: orderProjects(projects.map((item) => item.id === workspace.project.id ? workspace.project : item)),
      ...workspace,
      previewVersionId: workspace.project.currentVersionId,
      activeRunId: undefined,
    });
  },

  createProject: async () => {
    if (get().activeRunId) return;
    const selectionGeneration = ++projectSelectionGeneration;
    const project = await createInitialProject();
    if (selectionGeneration !== projectSelectionGeneration) {
      set({ projects: orderProjects([project, ...get().projects]) });
      return;
    }
    rememberProject(project.id);
    set({
      projects: orderProjects([project, ...get().projects]),
      project,
      messages: [],
      runs: [],
      events: [],
      versions: [],
      queue: [],
      previewVersionId: undefined,
      activeRunId: undefined,
    });
  },

  selectProject: async (projectId) => {
    if (get().activeRunId || get().project?.id === projectId) return;
    const selected = get().projects.find((item) => item.id === projectId);
    if (!selected) return;
    const selectionGeneration = ++projectSelectionGeneration;
    const workspace = await loadProjectWorkspace(selected);
    if (selectionGeneration !== projectSelectionGeneration) return;
    rememberProject(projectId);
    set({
      projects: orderProjects(get().projects.map((item) => item.id === projectId ? workspace.project : item)),
      ...workspace,
      previewVersionId: workspace.project.currentVersionId,
      activeRunId: undefined,
    });
  },

  addMessage: async (message) => {
    await db.messages.add(message);
    set({ messages: [...get().messages, message] });
  },

  addRun: async (run) => {
    await db.runs.add(run);
    set({ runs: [...get().runs, run] });
  },

  updateRun: async (runId, patch) => {
    await db.runs.update(runId, patch);
    set({
      runs: get().runs.map((run) => (run.id === runId ? { ...run, ...patch } : run)),
    });
  },

  addEvent: async (event) => {
    await db.runEvents.add(event);
    set({ events: [...get().events, event] });
  },

  completeActiveEvents: async (runId) => {
    const active = get().events.filter((event) => event.runId === runId && event.status === "active");
    await Promise.all(active.map((event) => db.runEvents.update(event.id, { status: "success" })));
    set({
      events: get().events.map((event) =>
        event.runId === runId && event.status === "active" ? { ...event, status: "success" } : event,
      ),
    });
  },

  failActiveEvents: async (runId, status) => {
    const active = get().events.filter((event) => event.runId === runId && event.status === "active");
    await Promise.all(active.map((event) => db.runEvents.update(event.id, { status })));
    set({
      events: get().events.map((event) =>
        event.runId === runId && event.status === "active" ? { ...event, status } : event,
      ),
    });
  },

  addVersion: async (version) => {
    const project = get().project;
    if (!project || project.id !== version.projectId) return;

    const nextProject: Project = {
      ...project,
      name: version.snapshot.productSpec.name,
      currentVersionId: version.id,
      latestVersionId: version.id,
      editingVersionId: version.id,
      updatedAt: Date.now(),
    };
    await db.transaction("rw", db.versions, db.projects, async () => {
      await db.versions.add(version);
      await db.projects.put(nextProject);
    });
    set({
      projects: orderProjects(get().projects.map((item) => item.id === nextProject.id ? nextProject : item)),
      project: nextProject,
      versions: [...get().versions, version],
      previewVersionId: version.id,
    });
  },

  setPreviewVersion: (versionId) => set({ previewVersionId: versionId }),

  resolveReview: async (runId, decision) => {
    const state = get();
    const run = state.runs.find((item) => item.id === runId);
    const project = state.project;
    if (state.activeRunId || !project || !run?.resultVersionId || run.reviewDecision !== "pending" || project.currentVersionId !== run.resultVersionId) return;
    const version = state.versions.find((item) => item.id === run.resultVersionId);
    if (!version) return;
    const targetId = decision === "reverted" ? run.baseVersionId : version.id;
    const updatedProject = { ...project, currentVersionId: targetId, editingVersionId: targetId, updatedAt: Date.now() };
    await db.transaction("rw", db.projects, db.versions, db.runs, async () => {
      await db.projects.put(updatedProject);
      await db.versions.update(version.id, { reviewStatus: decision });
      await db.runs.update(run.id, { reviewDecision: decision, status: decision === "reverted" ? "cancelled" : "completed" });
    });
    set({ project: updatedProject, projects: state.projects.map((item) => item.id === project.id ? updatedProject : item), previewVersionId: targetId,
      versions: state.versions.map((item) => item.id === version.id ? { ...item, reviewStatus: decision } : item),
      runs: state.runs.map((item) => item.id === run.id ? { ...item, reviewDecision: decision, status: decision === "reverted" ? "cancelled" : "completed" } : item) });
  },

  updateTestReport: async (versionId, testReport) => {
    await db.versions.update(versionId, { testReport });
    set({ versions: get().versions.map((version) => version.id === versionId ? { ...version, testReport } : version) });
  },

  setEditingVersion: async (versionId) => {
    const project = get().project;
    if (!project || get().activeRunId || !get().versions.some((version) => version.id === versionId && version.projectId === project.id)) return;
    const nextProject = { ...project, currentVersionId: versionId, editingVersionId: versionId, updatedAt: Date.now() };
    await db.projects.put(nextProject);
    set({
      projects: orderProjects(get().projects.map((item) => item.id === nextProject.id ? nextProject : item)),
      project: nextProject,
      previewVersionId: versionId,
    });
  },

  addQueuedInstruction: async (item) => {
    await db.queuedInstructions.add(item);
    set({ queue: [...get().queue, item] });
  },

  updateQueuedInstruction: async (id, patch) => {
    await db.queuedInstructions.update(id, patch);
    set({ queue: get().queue.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
  },

  setActiveRun: (runId) => set({ activeRunId: runId }),
}));
