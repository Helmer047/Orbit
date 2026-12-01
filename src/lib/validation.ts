import type { ProjectFile, TestReport } from "../types/studio";

export function validateGeneratedFiles(files: ProjectFile[]): TestReport {
  const paths = new Set(files.map((file) => file.path));
  const required = ["/App.js", "/index.js", "/styles.css", "/package.json"];
  const requiredFilesPresent = required.every((path) => paths.has(path));
  const source = files.map((file) => file.code).join("\n");
  const storageDetected = /localStorage|indexedDB/.test(source);
  const unsafePattern = /\beval\s*\(|new\s+Function\s*\(|document\.cookie|window\.parent|XMLHttpRequest|\bfetch\s*\(|\bsk-[a-z0-9_-]{12,}|DEEPSEEK_API_KEY/i;
  const safeRuntime = !unsafePattern.test(source);
  const packageFile = files.find((file) => file.path === "/package.json");
  let dependenciesAllowed = false;
  try {
    const parsed = JSON.parse(packageFile?.code ?? "{}") as { dependencies?: Record<string, string> };
    const allowed = new Set(["react", "react-dom", "lucide-react"]);
    dependenciesAllowed = Object.keys(parsed.dependencies ?? {}).every((dependency) => allowed.has(dependency));
  } catch {
    dependenciesAllowed = false;
  }

  return {
    compileReady: requiredFilesPresent && storageDetected && dependenciesAllowed && safeRuntime,
    requiredFilesPresent,
    storageDetected,
    checks: [
      {
        label: "必要的项目文件",
        passed: requiredFilesPresent,
        detail: requiredFilesPresent ? "React 入口文件齐全" : "缺少一个或多个必要文件",
      },
      {
        label: "数据持久化",
        passed: storageDetected,
        detail: storageDetected ? "已检测到浏览器存储逻辑" : "未检测到持久化实现",
      },
      {
        label: "导出依赖检查",
        passed: dependenciesAllowed,
        detail: dependenciesAllowed ? "仅使用平台允许的依赖" : "检测到不支持的依赖",
      },
      {
        label: "沙箱安全检查",
        passed: safeRuntime,
        detail: safeRuntime ? "未检测到受限的运行时接口" : "检测到可能不安全的浏览器接口",
      },
    ],
  };
}
