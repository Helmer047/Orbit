import type { ArtifactVersion, Message } from "../types/studio";

/** Rebuild context from the selected branch, never from the latest project's branch. */
export function buildAgentContext(projectId: string, baseId: string | undefined, versions: ArtifactVersion[], messages: Message[]) {
  const branch: ArtifactVersion[] = [];
  const seen = new Set<string>();
  let id = baseId;
  while (id && !seen.has(id)) {
    seen.add(id);
    const version = versions.find(v => v.id === id && v.projectId === projectId);
    if (!version) break;
    branch.push(version);
    id = version.parentVersionId;
  }
  const base = branch[0];
  if (!base) return undefined;
  const recent = branch.slice(0, 3).reverse();
  const runIds = new Set(recent.map(v => v.createdByRunId));
  return {
    baseVersionId: base.id,
    productSpec: base.snapshot.productSpec,
    // These are historical requests, not inferred permanent constraints.
    history: branch.slice(3, 15).reverse().map(v => ({ request: v.userRequest.slice(0, 600), outcome: v.changeSummary.slice(0, 400) })),
    recentMessages: messages.filter(m => m.projectId === projectId && m.runId && runIds.has(m.runId))
      .sort((a, b) => a.createdAt - b.createdAt).slice(-6).map(m => ({ role: m.role, content: m.content.slice(0, 1000) })),
    recentChanges: recent.map(v => ({ request: v.userRequest.slice(0, 600), outcome: v.changeSummary.slice(0, 400) })),
    omittedVersions: Math.max(0, branch.length - 15),
    previousTestFailures: base.testReport.cases?.filter(t => t.status === "failed" || t.status === "blocked").slice(0, 4).map(t => ({ name: t.name, actual: t.actual?.slice(0, 300) })),
    testEvidenceScope: "Previous version only; changed code must be tested again.",
  };
}
