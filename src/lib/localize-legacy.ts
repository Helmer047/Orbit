const exact: Record<string, string> = {
  "Product Agent is shaping the request": "产品智能体正在整理需求",
  "Extracting the goal, audience and core flow.": "提取产品目标、目标用户和核心流程。",
  "Engineer Agent is preparing the React project": "工程智能体正在准备 React 项目",
  "Using the current successful version as the editing base.": "以当前成功版本作为修改基础。",
  "Preparing the isolated preview": "正在准备隔离预览",
  "Applying the controlled React dependency template.": "应用受控的 React 依赖模板。",
  "Project checks passed": "项目检查通过",
  "Project checks found an issue": "项目检查发现问题",
  "The new version is now the active preview.": "新版本已成为当前预览。",
  "Build completed": "构建完成",
  "Task stopped safely": "任务已安全停止",
  "Build could not be completed": "构建未能完成",
  "The last successful version remains active.": "上一个成功版本仍可使用。",
  "Created a complete persistent task workspace.": "已创建支持数据持久化的任务工作区。",
  "Refined the application while preserving its data model.": "已更新应用并保留现有数据结构。",
  "I created a calm task workspace with real interactions, search, progress tracking and browser persistence.": "已创建任务工作区，支持添加、搜索、完成任务和浏览器本地保存。",
  "Required project files": "必要的项目文件",
  "React entry files are present": "React 入口文件齐全",
  "One or more files are missing": "缺少一个或多个必要文件",
  "Persistent storage": "数据持久化",
  "Storage API detected": "已检测到浏览器存储逻辑",
  "No persistence implementation detected": "未检测到持久化实现",
  "Export-safe dependency policy": "导出依赖检查",
  "Only platform-approved dependencies are used": "仅使用平台允许的依赖",
  "Unsupported dependency detected": "检测到不支持的依赖",
  "Sandbox safety policy": "沙箱安全检查",
  "No disallowed runtime API detected": "未检测到受限的运行时接口",
  "Potentially unsafe browser API detected": "检测到可能不安全的浏览器接口",
};

export function localizeLegacyText(value: string): string {
  return (exact[value] ?? value)
    .replace(/^Generated (\d+) project files$/, "已生成 $1 个项目文件")
    .replace(/^Version (\d+) saved$/, "版本 $1 已保存")
    .replace(/^Version (\d+)$/, "版本 $1")
    .replace(/^I applied “(.+)” and prepared a new reviewable version\.$/, "已根据“$1”生成新的可预览版本。")
    .replaceAll("✓ Required project files", "✓ 必要的项目文件")
    .replaceAll("✓ Persistent storage", "✓ 数据持久化")
    .replaceAll("✓ Export-safe dependency policy", "✓ 导出依赖检查")
    .replaceAll("✓ Sandbox safety policy", "✓ 沙箱安全检查");
}
