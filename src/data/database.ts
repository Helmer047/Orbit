import Dexie, { type EntityTable } from "dexie";
import type {
  AgentRun,
  ArtifactVersion,
  Message,
  Project,
  QueuedInstruction,
  RunEvent,
} from "../types/studio";

class OrbitDatabase extends Dexie {
  projects!: EntityTable<Project, "id">;
  messages!: EntityTable<Message, "id">;
  runs!: EntityTable<AgentRun, "id">;
  runEvents!: EntityTable<RunEvent, "id">;
  versions!: EntityTable<ArtifactVersion, "id">;
  queuedInstructions!: EntityTable<QueuedInstruction, "id">;

  constructor() {
    super("orbit-agent-studio");
    this.version(1).stores({
      projects: "id, updatedAt, artifactType",
      messages: "id, projectId, runId, createdAt",
      runs: "id, projectId, status, createdAt",
      runEvents: "id, runId, projectId, createdAt",
      versions: "id, projectId, sequence, parentVersionId, createdAt",
      queuedInstructions: "id, projectId, status, createdAt",
    });
  }
}

export const db = new OrbitDatabase();
