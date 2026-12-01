import { describe, expect, it } from "vitest";
import { buildAgentContext } from "./agent-context";
import type { ArtifactVersion } from "../types/studio";
const version = (id: string, parentVersionId?: string): ArtifactVersion => ({ id, parentVersionId, projectId: "p", createdByRunId: id, userRequest: id, changeSummary: id, snapshot: { files: [], productSpec: { name: id, summary: "", audience: "", features: [] } }, testReport: { cases: [], checks: [], compileReady: true, requiredFilesPresent: true, storageDetected: true }, sequence: 1, title: id, contextSummary: "", createdAt: 1 });
describe("branch context", () => {
  it("excludes sibling branches and other projects", () => {
    const result = buildAgentContext("p", "b", [version("a"), version("b", "a"), version("c", "a")], [{ id: "m", projectId: "p", runId: "c", role: "user", content: "other branch", createdAt: 1 }]);
    expect(result?.recentChanges.map(v => v.request)).toEqual(["a", "b"]);
    expect(result?.recentMessages).toEqual([]);
    expect(buildAgentContext("other", "b", [version("b")], [])).toBeUndefined();
  });
  it("bounds long history and terminates cycles", () => {
    const versions = Array.from({ length: 20 }, (_, i) => version(String(i), i ? String(i - 1) : undefined));
    const result = buildAgentContext("p", "19", versions, []);
    expect(result?.history).toHaveLength(12);
    expect(result?.omittedVersions).toBe(5);
    expect(buildAgentContext("p", "a", [version("a", "a")], [])?.recentChanges).toHaveLength(1);
  });
});
