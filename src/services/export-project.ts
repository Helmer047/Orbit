import JSZip from "jszip";
import type { ArtifactVersion } from "../types/studio";

const viteConfig = [
  'import { defineConfig } from "vite";',
  'import react from "@vitejs/plugin-react";',
  "",
  "export default defineConfig({ plugins: [react()] });",
].join("\n");

const html = [
  "<!doctype html>",
  '<html lang="en">',
  "  <head>",
  '    <meta charset="UTF-8" />',
  '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
  "    <title>由 Orbit 生成的应用</title>",
  "  </head>",
  "  <body>",
  '    <div id="root"></div>',
  '    <script type="module" src="/src/index.jsx"></script>',
  "  </body>",
  "</html>",
].join("\n");

function safeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "orbit-app";
}

function exportPackage(name: string): string {
  return JSON.stringify(
    {
      name: safeName(name),
      version: "1.0.0",
      private: true,
      type: "module",
      scripts: {
        dev: "vite",
        build: "vite build",
        preview: "vite preview",
      },
      dependencies: {
        react: "^18.3.1",
        "react-dom": "^18.3.1",
        "lucide-react": "^0.468.0",
      },
      devDependencies: {
        "@vitejs/plugin-react": "^4.3.4",
        vite: "^6.0.5",
      },
    },
    null,
    2,
  );
}

export async function exportVersion(version: ArtifactVersion): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder(safeName(version.snapshot.productSpec.name));
  if (!root) throw new Error("无法创建导出压缩包。");

  for (const file of version.snapshot.files) {
    const path = file.path.replace(/^\//, "");
    if (path === "App.js") root.file("src/App.jsx", file.code);
    else if (path === "index.js") root.file("src/index.jsx", file.code);
    else if (path === "styles.css") root.file("src/styles.css", file.code);
    else if (path !== "package.json") root.file(path, file.code);
  }

  root.file("package.json", exportPackage(version.snapshot.productSpec.name));
  root.file("index.html", html);
  root.file("vite.config.js", viteConfig);
  root.file(".gitignore", "node_modules\ndist\n.env\n.env.local\n");
  root.file(
    "README.md",
    [
      "# " + version.snapshot.productSpec.name,
      "",
      version.snapshot.productSpec.summary,
      "",
      "## 功能",
      "",
      ...version.snapshot.productSpec.features.map((feature) => "- " + feature),
      "",
      "## 本地运行",
      "",
      "```bash",
      "npm install",
      "npm run dev",
      "```",
      "",
      "由 Orbit 智能体应用工作区生成。",
    ].join("\n"),
  );

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeName(version.snapshot.productSpec.name) + "-v" + version.sequence + ".zip";
  anchor.click();
  URL.revokeObjectURL(url);
}
