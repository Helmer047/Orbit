export type ArtifactType = "web-app" | "slides";

export type RunStatus =
  | "queued"
  | "planning"
  | "executing"
  | "building"
  | "validating"
  | "committing"
  | "waiting_for_user"
  | "interrupted"
  | "cancelled"
  | "failed"
  | "completed";

export type RunEventType =
  | "phase_started"
  | "status"
  | "tool_call"
  | "file_change"
  | "build_result"
  | "validation_result"
  | "checkpoint"
  | "warning"
  | "error"
  | "completed";

export interface ProjectFile {
  path: string;
  code: string;
}

export interface ProductSpec {
  name: string;
  summary: string;
  audience: string;
  features: string[];
}

export interface Project {
  id: string;
  name: string;
  artifactType: ArtifactType;
  currentVersionId?: string;
  latestVersionId?: string;
  editingVersionId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AttachedImage {
  id: string;
  name: string;
  mimeType: "image/png" | "image/jpeg" | "image/gif" | "image/webp";
  size: number;
  dataUrl: string;
}

export interface Message {
  id: string;
  projectId: string;
  runId?: string;
  role: "user" | "assistant";
  content: string;
  images?: AttachedImage[];
  target?: ElementTarget;
  createdAt: number;
}

export interface AgentRun {
  id: string;
  projectId: string;
  request: string;
  images?: AttachedImage[];
  target?: ElementTarget;
  status: RunStatus;
  baseVersionId?: string;
  resultVersionId?: string;
  provider: "deepseek" | "demo";
  failedStep?: "planning" | "executing" | "building" | "validating" | "committing";
  retryCount?: number;
  draftResult?: AgentResult;
  testReport?: TestReport;
  testHistory?: TestReport[];
  reviewDecision?: "pending" | "kept" | "reverted";
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface RunEvent {
  id: string;
  runId: string;
  projectId: string;
  type: RunEventType;
  title: string;
  summary?: string;
  details?: Record<string, unknown>;
  status: "active" | "success" | "warning" | "error";
  createdAt: number;
}

export interface ArtifactSnapshot {
  files: ProjectFile[];
  productSpec: ProductSpec;
}

export interface TestReport {
  compileReady: boolean;
  requiredFilesPresent: boolean;
  storageDetected: boolean;
  checks: Array<{ label: string; passed: boolean; detail?: string }>;
  cases?: TestCase[];
  testedAt?: number;
}

export interface TestCase {
  id: string;
  name: string;
  kind: "static" | "runtime" | "business" | "manual";
  status: "pending" | "running" | "passed" | "failed" | "blocked";
  steps: string[];
  expected: string;
  actual?: string;
  actions?: Array<{ action: "click" | "fill"; selector: string; value?: string }>;
  assertion?: { selector: string; containsText: string };
}

export interface ArtifactVersion {
  reviewStatus?: "pending" | "kept" | "reverted";
  id: string;
  sequence: number;
  projectId: string;
  parentVersionId?: string;
  basedOnVersionId?: string;
  createdByRunId: string;
  title: string;
  changeSummary: string;
  userRequest: string;
  snapshot: ArtifactSnapshot;
  contextSummary: string;
  testReport: TestReport;
  createdAt: number;
}

export interface QueuedInstruction {
  id: string;
  projectId: string;
  instruction: string;
  images?: AttachedImage[];
  target?: ElementTarget;
  baseVersionId?: string;
  status: "queued" | "executing" | "completed" | "cancelled";
  createdAt: number;
}

export interface AgentResult {
  summary: string;
  assistantMessage: string;
  productSpec: ProductSpec;
  files: ProjectFile[];
  acceptanceTests?: Array<{ name: string; steps: string[]; expected: string; actions?: Array<{ action: "click" | "fill"; selector: string; value?: string }>; assertion?: { selector: string; containsText: string } }>;
}

export interface ElementTarget {
  kind?: "element" | "code";
  filePath?: string;
  startLine?: number;
  endLine?: number;
  code?: string;
  versionId: string;
  selector: string;
  tag: string;
  text: string;
  html: string;
}
