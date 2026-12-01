import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "./api/agent/run.ts";

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > 4_000_000) throw new Error("请求体超过 4 MB，请缩小图片后重试。");
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "DEEPSEEK_");
  Object.assign(process.env, env);

  return {
    plugins: [
      react(),
      {
        name: "local-agent-api",
        configureServer(server) {
          server.middlewares.use("/api/agent/run", async (request, response: ServerResponse) => {
            try {
              const body = await readBody(request);
              await handler(
                { method: request.method, body: body as { request?: string; currentFiles?: Array<{ path: string; code: string }> } },
                {
                  status(code: number) {
                    response.statusCode = code;
                    return this;
                  },
                  setHeader(name: string, value: string) {
                    response.setHeader(name, value);
                  },
                  json(payload: unknown) {
                    response.setHeader("Content-Type", "application/json");
                    response.end(JSON.stringify(payload));
                  },
                },
              );
            } catch (error) {
              response.statusCode = 400;
              response.setHeader("Content-Type", "application/json");
              response.end(JSON.stringify({ error: error instanceof Error ? error.message : "Invalid request." }));
            }
          });
        },
      },
    ],
    server: { port: 5173 },
  };
});
