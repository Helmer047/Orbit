import { useEffect, useRef, useState } from "react";
import { EditorState } from "@codemirror/state";
import { PanelLeftClose } from "lucide-react";
import { SandpackCodeEditor, SandpackFileExplorer, useSandpack, type CodeEditorRef } from "@codesandbox/sandpack-react";
import { codeSelectionTarget } from "../lib/code-selection";
import type { ElementTarget } from "../types/studio";

const readOnlyExtensions = [EditorState.readOnly.of(true)];

export function CodeWorkspace({ versionId, onSelect }: { versionId: string; onSelect: (target: ElementTarget) => void }) {
  const { sandpack } = useSandpack();
  const editor = useRef<CodeEditorRef>(null);
  const [selection, setSelection] = useState<ElementTarget>();
  const [error, setError] = useState("");
  const [showFiles, setShowFiles] = useState(true);
  useEffect(() => { setSelection(undefined); setError(""); }, [sandpack.activeFile, versionId]);
  const capture = () => {
    const view = editor.current?.getCodemirror();
    if (!view) return;
    const { from, to } = view.state.selection.main;
    try {
      setSelection(codeSelectionTarget(versionId, sandpack.activeFile, view.state.doc.toString(), from, to));
      setError("");
    } catch (error) {
      setSelection(undefined);
      setError(error instanceof Error ? error.message : "无法读取选区。");
    }
  };
  return (
    <div className="code-workspace">
      <div className="code-toolbar">
        <button className="icon-button code-tree-toggle" type="button" onClick={() => setShowFiles((value) => !value)} aria-label={showFiles ? "收起文件树" : "展开文件树"} title={showFiles ? "收起文件树" : "展开文件树"} aria-expanded={showFiles}><PanelLeftClose size={17} /></button>
        <span title={sandpack.activeFile}>{selection ? selection.selector : "选中代码可添加到对话"}</span>
        <button disabled={!selection} onMouseDown={(event) => event.preventDefault()} onClick={() => selection && onSelect(selection)}>添加到对话</button>
      </div>
      {error && <div className="code-selection-error" role="alert">{error}</div>}
      <div className="code-workspace-body">
        {showFiles && <aside className="code-file-tree" aria-label="项目文件"><SandpackFileExplorer autoHiddenFiles /></aside>}
        <div className="code-editor-pane" onPointerUp={capture} onKeyUp={capture}>
          <SandpackCodeEditor ref={editor} showTabs={false} showLineNumbers wrapContent={false} closableTabs={false} extensions={readOnlyExtensions} initMode="immediate" showRunButton={false} showReadOnly={false} />
        </div>
      </div>
    </div>
  );
}
