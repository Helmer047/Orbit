import appFile from "../templates/task-app/App.jsx?raw";
import indexFile from "../templates/task-app/index.js?raw";
import styleFile from "../templates/task-app/styles.css?raw";
import type { AgentResult, ProjectFile, ProductSpec } from "../types/studio";

const packageFile = JSON.stringify(
  {
    name: "generated-orbit-app",
    version: "1.0.0",
    private: true,
    dependencies: {
      react: "^18.2.0",
      "react-dom": "^18.2.0",
      "lucide-react": "^0.468.0",
    },
    scripts: { dev: "vite", build: "vite build" },
  },
  null,
  2,
);

export function createDemoResult(request: string, currentFiles?: ProjectFile[]): AgentResult {
  const isEdit = Boolean(currentFiles?.length);
  const spec: ProductSpec = {
    name: "轻舟任务",
    summary: "一个支持本地保存和进度追踪的轻量任务工作区。",
    audience: "希望高效安排每日工作的个人与小团队。",
    features: [
      "添加和删除任务",
      "切换完成状态",
      "搜索任务",
      "本地持久化任务数据",
      "查看完成进度",
    ],
  };

  return {
    summary: isEdit
      ? "已更新应用并保留现有数据结构。"
      : "已创建支持数据持久化的任务工作区。",
    assistantMessage: isEdit
      ? "已根据“" + request + "”生成新的可预览版本。"
      : "已创建任务工作区，支持添加、搜索、完成任务和浏览器本地保存。",
    productSpec: spec,
    files: [
      { path: "/App.js", code: appFile },
      { path: "/index.js", code: indexFile },
      { path: "/styles.css", code: styleFile },
      { path: "/package.json", code: packageFile },
    ],
  };
}
