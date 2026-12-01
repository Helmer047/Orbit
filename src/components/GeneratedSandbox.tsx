import {
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  useSandpackNavigation,
} from "@codesandbox/sandpack-react";
import { RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { inspectorSource } from "../lib/element-inspector";
import type { ElementTarget } from "../types/studio";
import { CodeWorkspace } from "./CodeWorkspace";

interface GeneratedSandboxProps {
  versionId: string;
  files: Record<string, { code: string }>;
  mode: "preview" | "code";
  selecting: boolean;
  onSelect: (target: ElementTarget) => void;
  onCancel: () => void;
  onCodeSelect: (target: ElementTarget) => void;
}

function RefreshPreviewButton() {
  const { refresh } = useSandpackNavigation();
  return <button className="sandbox-refresh" type="button" title="刷新预览" aria-label="刷新预览" onClick={refresh}><RefreshCw size={14} /></button>;
}

export default function GeneratedSandbox({ versionId, files, mode, selecting, onSelect, onCancel, onCodeSelect }: GeneratedSandboxProps) {
  const container = useRef<HTMLDivElement>(null);
  const token = useMemo(() => crypto.randomUUID(), [versionId]);
  const previewFiles = useMemo(() => ({
    ...files,
    "/index.js": { code: 'import "./__orbit_inspector.js";\n' + (files["/index.js"]?.code ?? "") },
    "/__orbit_inspector.js": { code: inspectorSource(token, window.location.origin), hidden: true },
  }), [files, token]);
  useEffect(() => {
    const sendMode = () => {
      const frame = container.current?.querySelector("iframe");
      if (!frame?.src) return;
      frame.contentWindow?.postMessage({ orbitInspector: token, type: "mode", enabled: selecting }, new URL(frame.src).origin);
    };
    const receive = (event: MessageEvent) => {
      const frame = container.current?.querySelector("iframe");
      if (!frame?.src || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin || event.data?.orbitInspector !== token) return;
      if (event.data.type === "ready") sendMode();
      if (event.data.type === "cancel") onCancel();
      const target = event.data.target;
      if (selecting && event.data.type === "selected" && target
        && ["selector", "tag", "text", "html"].every((key) => typeof target[key] === "string")) {
        onSelect({ versionId, selector: target.selector.slice(0, 1000), tag: target.tag.slice(0, 30), text: target.text.slice(0, 300), html: target.html.slice(0, 1800) });
      }
    };
    window.addEventListener("message", receive);
    sendMode();
    return () => window.removeEventListener("message", receive);
  }, [token, versionId, selecting, onSelect, onCancel, mode]);
  return (
    <div ref={container} style={{ height: "100%" }}>
    <SandpackProvider
      key={versionId}
      template="react"
      files={mode === "preview" ? previewFiles : files}
      customSetup={{ dependencies: { "lucide-react": "latest" } }}
      theme="dark"
      options={{ activeFile: "/App.js" }}
    >
      <SandpackLayout>
        {mode === "preview" ? (
          <SandpackPreview showOpenInCodeSandbox={false} showRefreshButton={false} actionsChildren={<RefreshPreviewButton />} />
        ) : (
          <CodeWorkspace versionId={versionId} onSelect={onCodeSelect} />
        )}
      </SandpackLayout>
    </SandpackProvider>
    </div>
  );
}
