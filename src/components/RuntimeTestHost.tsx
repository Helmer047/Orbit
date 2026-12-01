import { SandpackProvider, SandpackPreview, useSandpack } from "@codesandbox/sandpack-react";
import { useEffect, useMemo, useRef } from "react";
import { runtimeProbe } from "../lib/runtime-probe";
import { useRuntimeTests } from "../services/runtime-tests";

function CompileErrors() {
  const { sandpack } = useSandpack();
  const job = useRuntimeTests((state) => state.job);
  useEffect(() => {
    if (!sandpack.error || !job) return;
    job.finish(Object.fromEntries(["compile", "mount", "errors", "storage"].map((id) => [id, {
      status: id === "compile" ? "failed" : "blocked", actual: sandpack.error?.message ?? "编译失败",
    }])));
  }, [sandpack.error, job]);
  return null;
}

export default function RuntimeTestHost() {
  const job = useRuntimeTests((state) => state.job);
  const container = useRef<HTMLDivElement>(null);
  const files = useMemo(() => job ? {
    ...Object.fromEntries(job.files.map((file) => [file.path, { code: file.code }])),
    "/index.js": { code: 'import "./__orbit_test.js";\n' + (job.files.find((file) => file.path === "/index.js")?.code ?? "") },
    "/__orbit_test.js": { code: runtimeProbe(job.id, window.location.origin, job.cases) },
  } : {}, [job]);
  useEffect(() => {
    if (!job) return;
    const receive = (event: MessageEvent) => {
      const frame = container.current?.querySelector("iframe");
      if (!frame?.src || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin || event.data?.orbitTest !== job.id) return;
      const data = event.data;
      if (typeof data.mounted !== "boolean" || !Array.isArray(data.errors) || typeof data.storage !== "boolean") return;
      job.finish({
        compile: { status: "passed", actual: "测试入口已由编译器加载并执行" },
        mount: { status: data.mounted ? "passed" : "failed", actual: data.mounted ? "已检测到根节点渲染内容" : "8 秒内根节点没有渲染内容" },
        errors: { status: data.errors.length ? "failed" : "passed", actual: data.errors.length ? data.errors.join("\n").slice(0, 2000) : "启动观察窗口内无错误；不代表所有交互路径无错误" },
        storage: { status: data.storage ? "passed" : "failed", actual: data.storage ? "临时测试键读写与清理成功" : String(data.storageError).slice(0, 500) },
        ...Object.fromEntries(job.cases.filter((test) => test.kind === "business").map((test) => [test.id, data.business?.[test.id] ?? { status: "blocked", actual: "测试脚本未返回该用例结果" }])),
      });
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [job]);
  if (!job) return null;
  return <div className="runtime-test-host" ref={container} aria-hidden="true">
    <SandpackProvider key={job.id} template="react" files={files} options={{ initMode: "immediate" }} customSetup={{ dependencies: { "lucide-react": "latest" } }}>
      <CompileErrors /><SandpackPreview showOpenInCodeSandbox={false} showRefreshButton={false} />
    </SandpackProvider>
  </div>;
}
