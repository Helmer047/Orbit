# Orbit — Agent App Studio

Orbit is an Atoms-inspired agent workspace for generating, previewing, iterating and exporting React web applications from natural-language requests.

## Current capabilities

- Natural-language React application generation through DeepSeek.
- Reference-image upload (PNG, JPEG, GIF or WebP; up to three images and 2 MB total). Images appear in the conversation, persist locally with the request, and are sent to DeepSeek when submitted.
- Clear configuration and API errors when DeepSeek is unavailable; generation never substitutes a fixed demo app.
- Explicit new-app requests start from a clean source tree; edit requests use the selected version as context.
- Observable Agent Run timeline with real project events.
- Stop an active run or queue a follow-up request.
- Interactive React preview in an isolated browser sandbox.
- Persistent projects, conversations, runs and versions through IndexedDB.
- Non-destructive history: preview an old version or continue editing from it.
- Project checks for required files, persistence and dependency policy.
- Export any successful version as an independently runnable React/Vite ZIP.

## Local development

### 预览元素定向修改

在预览工具栏点击「选择元素」，悬停时显示范围，点击后在对话输入框上方显示选中目标。填写修改要求并发送，将基于该预览版本创建新版本；目标信息随对话保存，排队和失败重试会继续使用原目标。可以取消选择或按 Esc 退出选择模式。

选择器、标签、文字和 HTML 片段用于辅助模型定位源码。预览检查脚本不会进入保存的源码或 ZIP 导出。此功能支持 DOM 元素；Canvas 游戏只能选中整个画布。修改由模型生成，可能影响共享样式，建议生成后检查预览并按需回溯版本。

Requirements:

- Node.js 20+
- pnpm

Install and run:

```bash
pnpm install
pnpm dev
```

The Vite development server serves the local agent API route. Generation requires `DEEPSEEK_API_KEY`; when it is missing or the API fails, the run shows an error and keeps the previous successful version.

## DeepSeek configuration

Copy `.env.example` to `.env.local` and fill in your server-side key:

```env
DEEPSEEK_API_KEY=your_key_here
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_BASE_URL=https://api.deepseek.com
```

Never prefix the key with `VITE_`; variables with that prefix are bundled into browser code.

## Verification

### 生成物的版本测试

- 每次生成或修改后先执行静态规则，再在独立的 Sandpack 测试预览中实际编译和运行，验证根节点挂载、启动阶段异常及浏览器存储读写。
- 挂载后观察 3 秒；测试预览最多等待 45 秒。网络或测试环境超时标记为阻塞，不计为通过，不触发盲目代码修复。
- 每条业务用例重新挂载应用，在应用读取数据前替换为独立的内存 localStorage/sessionStorage，初始为空，避免已有记录或前一条用例影响金额等断言。此隔离范围不包括 IndexedDB。
- 业务断言失败时先诊断并修复用例，平台只采纳返回的用例，不采纳该步骤返回的应用代码修改。编译或运行检查失败时才进入应用修复。自动修复最多两次，每次修复后重新执行测试。仍失败时保存待审查版本，在对话中展示失败案例，由用户决定保留或撤销到修改前的版本。
- 修复仍失败或测试环境阻塞时停止自动修改，保留待测草稿、每次报告和上一成功版本，不发布失败版本，支持从测试步骤重试。断言失败本身不能证明应用错误，未能定位的问题仍显示失败或未验证。
- “检查”按版本展示操作步骤、预期、实际结果和执行状态。未保存的失败草稿单独展示，自动修复前的报告也会保留。历史版本可以重新测试。
- Agent 根据需求生成自然语言业务用例及对应的 DOM 操作和断言。平台实际执行后记录通过、失败或未能验证；没有可执行步骤的用例明确标为未能验证。旧版本不伪造业务测试结果。
- 存储自动测试只证明浏览器存储读写可用；业务数据刷新恢复和 Canvas 游戏操作等没有可执行断言时不会标为通过。启动检查也不保证之后所有交互都不会报错。
- 测试探针只注入临时运行文件，不进入版本源码和导出 ZIP。业务测试操作独立内存存储，不读取或回写用户的 localStorage/sessionStorage。

```bash
pnpm test
pnpm build
```

## Deployment

在线体验：[Orbit Demo](https://orbit-one-green-83.vercel.app/) · [GitHub 源码](https://github.com/Helmer047/Orbit)

项目已在 Vercel 以 Vite 应用部署，`api/agent/run.ts` 作为服务端接口运行。Vercel 的 Production 和 Preview 环境需要配置 `DEEPSEEK_API_KEY`、`DEEPSEEK_MODEL` 和 `DEEPSEEK_BASE_URL`；真实密钥只应写入服务端环境变量，不应提交到仓库。推送 `main` 后 Vercel 会自动重新部署。

线上验收：2026-12-01，使用自然语言生成了可交互计数器，成功保存版本；平台显示 8/8 项运行保障检查及 3/3 项业务用例通过。第一次模型返回不完整 JSON，使用“从失败步骤重试”后构建成功。模型输出偶发不稳定时可以重试，原有版本会保留。

## Scope decisions

- The Web App generation loop is the delivery baseline.
- Generated projects use a controlled dependency set for predictable previews and exports.
- Versions use complete immutable snapshots for reliable recovery.
- IndexedDB avoids account and backend complexity in this demo.
- Slides generation is the first planned artifact extension after the Web App loop is stable.

交付摘要见 [SUBMISSION_NOTES.md](./SUBMISSION_NOTES.md)；完整要求与计划见 [DEMO_REQUIREMENTS.md](./DEMO_REQUIREMENTS.md) 和 [INITIAL_IMPLEMENTATION_PLAN.md](./INITIAL_IMPLEMENTATION_PLAN.md)。
