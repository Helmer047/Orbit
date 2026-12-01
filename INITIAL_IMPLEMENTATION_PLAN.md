# Atoms Demo 初步实现计划

## 1. 文档目的

本文档依据 [DEMO_REQUIREMENTS.md](./DEMO_REQUIREMENTS.md) 以及前期产品讨论，整理 Atoms Demo 的初步产品范围、系统设计、Agent 编排、上下文管理、版本机制、实现顺序与验收标准。

本文档是开发阶段的执行基线，不代表所有设想都必须在首版完成。开发过程中应优先保证核心流程完整、稳定、可在线体验，再实现 Slides 等延展能力。

---

## 2. 产品目标

构建一个无需注册即可使用的 Agent 应用生成平台。用户可以通过自然语言创建和持续修改 React Web App，并能够观察 Agent 的执行过程、测试生成结果、恢复上下文、回溯版本及导出可独立运行的项目。

在 Web App 核心流程稳定后，优先增加 Slides 生成能力，验证同一平台针对不同生成物加载不同 Agent、Skill、Renderer、Validator 和 Exporter 的扩展架构。

核心价值不是“一次生成一个页面”，而是：

> Agent 能够陪用户持续开发生成物，并在需求、代码、构建、测试、版本、上下文和导出之间维持可靠的一致性。

---

## 3. 与 Demo 要求的对应关系

| Demo 要求 | 实现方式 | 优先级 | 验收方式 |
| --- | --- | --- | --- |
| 可运行网页应用 | React + TypeScript Studio，部署至公开地址 | P0 | 无痕窗口可打开 |
| 智能体驱动生成 | Orchestrator 调用 Product、Engineer、QA 等 Agent Profile | P0 | 自然语言生成一个 React 应用 |
| 可视化展示生成应用 | 在隔离预览区编译并运行生成的 React 文件 | P0 | Preview 中完成真实操作 |
| 真实交互 | 生成应用包含表单、增删改、筛选或状态变化 | P0 | 按验收清单操作 |
| 数据持久化 | Studio 项目与版本使用 IndexedDB；生成应用使用统一 Storage Adapter | P0 | 刷新后数据仍存在 |
| 实际可用而非静态 PoC | 支持生成、修改、构建、测试、版本和导出闭环 | P0 | 主流程端到端通过 |
| 无需注册 | 使用匿名本地项目，不引入账号系统 | P0 | 新访客直接进入体验 |
| 基本使用流程 | 初始化、需求确认、生成、预览、修改、测试、保存 | P0 | 完整演示一次 |
| 至少一个延展能力 | 首选 Slides 生成与 PDF/PPTX 导出 | P1 | 生成并导出一套短 Slides |
| 在线访问链接 | GitHub + Vercel 自动部署 | P0 | Public URL 可访问 |
| Public GitHub 源码 | 提交完整源代码及 README | P0 | 仓库 Public 且可本地运行 |
| 简要说明文档 | README 记录取舍、完成度和后续规划 | P0 | 提交前人工核对 |

---

## 4. 实现范围与优先级

### 4.1 P0：必须交付的 Web App 闭环

- 创建和恢复项目。
- 使用自然语言描述应用。
- Agent 整理需求，并在必要时提出少量澄清问题。
- 生成受控技术栈下的 React 应用。
- 可视化展示 Agent 执行时间线。
- 展示 Tool Call、文件变化、构建和测试结果。
- 编译并交互式预览生成应用。
- 在运行过程中停止任务或追加后续任务。
- 通过对话增量修改已有应用。
- 构建失败时保留最后成功版本。
- 每次成功构建自动创建不可变版本。
- 预览、恢复及从任意历史版本继续编辑。
- 刷新页面后恢复项目、消息、版本和上下文。
- 导出可独立运行的 React/Vite 项目 ZIP。
- 部署至公开在线地址。

### 4.2 P1：基础稳定后优先实现 Slides

- Slides 类型选择和场景化澄清问题。
- 结构化 `DeckSpec`、`SlideSpec` 和稳定元素 ID。
- 1280 × 720、16:9 React Slides Renderer。
- 大纲确认和分批页面生成。
- 缩略图、上一页/下一页和全屏播放。
- 选择元素、单页或整套 Deck 进行定向修改。
- 页面溢出、字体、资源和文字密度检查。
- PDF 导出。
- 图片化 PPTX 导出，并明确标识 PowerPoint 内不可编辑。
- React Slides 源码 ZIP 导出。

### 4.3 P2：后续扩展，不进入首版承诺

- Mini Game、Document、Blog 等更多 Artifact Type。
- 通用 MCP Server 连接能力。
- 原生可编辑 PPTX 导出。
- GitHub 一键同步。
- 多人协作与云端账号。
- 自动化浏览器端到端生成物测试。
- 多模型 Race Mode。

### 4.4 范围停止线

只有当以下 P0 条件全部满足后，才进入 Slides 开发：

- Web App 可以稳定生成和预览。
- 至少可以完成一轮增量修改。
- 刷新后能够恢复项目。
- 历史版本可以预览和恢复。
- ZIP 可以解压并独立运行。
- 线上环境可以完成核心流程。

如果 P0 未稳定，Slides 只保留架构接口和后续说明，不实现静态占位入口。

---

## 5. 核心用户流程

### 5.1 首次生成

```text
选择生成类型
    ↓
输入自然语言需求
    ↓
Agent 整理范围或提出关键问题
    ↓
用户确认构建方案
    ↓
生成 Working Draft
    ↓
编译、运行和验证
    ↓
切换到新 Preview
    ↓
保存 Version 1
```

### 5.2 持续修改

```text
用户提出变更
    ↓
识别内容、视觉、功能、数据或 Bug 类型
    ↓
展示影响范围
    ↓
增量修改相关文件或 Artifact
    ↓
重新构建和验证
    ↓
成功后保存新版本
```

### 5.3 版本回溯

```text
选择历史版本
    ↓
仅预览 / 恢复 / 从该版本编辑
    ↓
加载对应 Artifact 与 Context Snapshot
    ↓
继续修改
    ↓
创建新的分支版本，不覆盖历史
```

### 5.4 导出

```text
选择最后成功版本或历史成功版本
    ↓
检查文件、依赖、资源和敏感信息
    ↓
生成 README 与配置文件
    ↓
导出 ZIP / PDF / PPTX
```

---

## 6. Studio 信息架构

桌面端采用三栏工作区：

```text
┌─────────────┬──────────────────────┬─────────────────────────┐
│ Projects    │ Agent Workspace      │ Artifact Viewer         │
│             │                      │                         │
│ Current     │ Conversation         │ Preview / Code / Tests  │
│ Versions    │ Run Timeline         │                         │
│ History     │ Questions / Queue    │ Desktop / Mobile        │
└─────────────┴──────────────────────┴─────────────────────────┘
```

主要界面：

1. **Home / New Project**：选择 Artifact Type、输入需求、选择示例。
2. **Agent Workspace**：显示对话、执行过程、问题卡片和排队任务。
3. **Artifact Viewer**：显示运行预览、代码、测试和导出操作。
4. **Version History**：显示版本树、修改摘要和恢复操作。
5. **Resume Summary**：重新打开项目时说明当前版本、已完成内容与待处理事项。

---

## 7. Artifact Type 架构

不同生成物通过 Registry 注册专属能力：

```ts
interface ArtifactTypeDefinition {
  type: "web-app" | "slides" | "game" | "document" | "blog"
  agents: AgentProfile[]
  skills: SkillDefinition[]
  clarificationQuestions: QuestionTemplate[]
  renderer: RendererDefinition
  validators: ValidatorDefinition[]
  exporters: ExporterDefinition[]
  selectionMode?: SelectionModeDefinition
}
```

首版实际注册：

| Artifact | Agent / Skill | Renderer | Validator | Exporter |
| --- | --- | --- | --- | --- |
| Web App | Product、React Engineer、Web QA | React Sandbox | Build、Runtime、Storage | React/Vite ZIP |
| Slides | Storyline、Slide Designer、Presentation QA | 16:9 Slide Renderer | Overflow、Typography、Assets | PDF、Image PPTX、ZIP |

未实现的类型不在首页展示可点击入口。

---

## 8. Agent 编排

### 8.1 设计原则

- 一个 Orchestrator 管理多个专业 Agent Profile。
- Agent 不自由互聊，由 Orchestrator 按状态机调用。
- Agent 通过结构化 Artifact 交接，不依赖自然语言转述。
- Agent 只返回建议、Patch 或报告，不能直接修改 Canonical Context。
- Agent 报告“完成”后，必须经过确定性工具验证。
- 按任务复杂度选择最少的 Agent，避免形式化多 Agent。

### 8.2 Web App Agent

| Agent | 职责 | 主要输出 |
| --- | --- | --- |
| Product Agent | 整理目标用户、核心流程、约束 | `ProductSpec` |
| React Engineer | 创建或修改 React 文件 | `FilePatch[]` |
| QA Agent | 根据错误和测试报告提出修复 | `QAReport` / `FilePatch[]` |

Designer 能力首版合并到 React Engineer，减少模型调用与上下文交接。

### 8.3 Slides Agent

| Agent | 职责 | 主要输出 |
| --- | --- | --- |
| Storyline Agent | 明确受众、目标、章节和每页观点 | `DeckOutline` |
| Slide Designer | 选择布局并创建页面内容 | `SlideSpec[]` |
| Content Editor | 处理元素、页面或 Deck 局部修改 | `ArtifactPatch` |
| Presentation QA | 检查叙事、密度与视觉问题 | `PresentationQAReport` |

### 8.4 复杂度路由

- **局部修改**：一个专业 Agent + Validator。
- **单模块修改**：规划 Agent → 实现 Agent → Validator。
- **完整生成**：需求 Agent → 用户确认 → 分批生成 → 验证。
- **跨类型任务**：后续版本再实现。

### 8.5 调用限制

```ts
const limits = {
  maxModelCallsPerInitialBuild: 3,
  maxModelCallsPerEdit: 2,
  maxRepairAttempts: 1,
  maxToolCallsPerRun: 8,
  requestTimeoutMs: 60_000,
}
```

---

## 9. 执行可视化与任务控制

### 9.1 Run 状态机

```text
QUEUED → PLANNING → EXECUTING → BUILDING → VALIDATING
                                                │
                     COMPLETED ← COMMITTING ←───┘
                                                │
                     FAILED ← REPAIRING ←───────┘
```

其他状态：

- `WAITING_FOR_USER`
- `INTERRUPTING`
- `INTERRUPTED`
- `CANCELLED`

### 9.2 时间线事件

界面显示真实事件，而不是虚假思维过程或随机进度：

- 任务计划摘要。
- Agent 开始与完成。
- Tool Call。
- 文件或 Artifact 变化。
- 构建结果。
- 测试结果。
- Checkpoint。
- 警告与错误。
- 版本提交。

### 9.3 用户控制

1. **停止当前任务**：取消后续步骤，保留最后成功版本。
2. **立即调整**：中止当前调用，在安全 Checkpoint 上加入新约束并重启 Run。
3. **追加任务**：默认加入队列，在当前 Run 成功后基于最新成功版本执行。
4. **回答问题**：Run 进入 `WAITING_FOR_USER`，收到回答后继续。

首版优先保证“停止”和“追加任务”；“立即调整”作为 P1 能力。

---

## 10. 上下文管理

采用“四层上下文 + 三条纪律”。

### 10.1 四层上下文

#### Layer 1：Runtime Context

- 当前 Run 与状态。
- 正在编辑、预览的版本。
- 当前选中 Artifact 或元素。
- 可用 Tools 与 MCP 状态。
- 最新构建与测试结果。

#### Layer 2：Artifact Context

- Web App：ProductSpec、文件、依赖、Storage Schema、Build/Test Report。
- Slides：Brief、Source Material、Outline、Theme、Slides、Assets、QA Report。

Artifact Context 是生成物的唯一事实来源。

#### Layer 3：Project Memory

- 用户明确约束。
- 已确认决策。
- 长期偏好。
- 未解决问题。
- 已失效或被替代的结论。

#### Layer 4：Conversation Context

- 当前请求。
- 最近 4–6 条相关消息。
- 历史对话摘要。
- 与当前任务相关的旧消息。

### 10.2 三条纪律

1. **单一写入入口**：只有 Orchestrator 可以提交 Canonical Context。
2. **完成必须有证据**：Agent 报告必须由 Build、Runtime 或 Validator 验证。
3. **失效必须显式标记**：生成物修改后，相关测试和导出缓存立即失效。

### 10.3 Active Context 组装

每次 Agent 调用只加载：

```text
System Prompt
当前任务
当前 Artifact 与版本
必要的 Spec / Theme
相关文件或页面
最近相关消息
历史决策摘要
当前错误或测试结果
相关 MCP Resource
输出 Schema
```

不把完整聊天、全部历史版本和全部外部资料直接发送给模型。

### 10.4 Context Patch

Agent 通过结构化 Patch 更新上下文；未列出的字段保持不变。修改导致的测试与导出结果通过 `invalidate` 显式失效。

---

## 11. 版本系统

### 11.1 基本规则

- 只有成功构建或成功生成的 Artifact 才创建版本。
- 版本不可变。
- 历史恢复不删除后续版本。
- 从历史版本编辑会创建新的分支版本。
- 每个版本保存 Artifact、Context 和 Test Report Snapshot。
- 代码版本与生成应用的业务数据分离。

### 11.2 版本树

```text
V1 → V2 → V3
 │
 └──────→ V4（Based on V1）
```

### 11.3 用户操作

- Preview Version。
- Edit from Version。
- Restore as Current。
- Compare with Current（P1）。
- Export Version。

### 11.4 状态标识

- `Current`
- `Latest`
- `Previewing`
- `Last Successful`
- `Exported`

当用户编辑旧版本时，输入框上方持续提示“正在编辑旧版本”，并提供返回最新版本的入口。

### 11.5 存储策略

首版在 IndexedDB 中保存完整 Snapshot，不实现增量 Delta。Diff 仅用于展示，不作为恢复依据。

---

## 12. 构建、预览与测试

### 12.1 Working Draft

```text
Last Successful Version
          │
          └─ Working Draft
                 ├─ Agent 修改
                 ├─ Build
                 ├─ Runtime Check
                 └─ 成功后原子提交
```

构建过程中继续展示上一成功版本。新版本失败时不得覆盖可用 Preview。

### 12.2 Web App 检查

- React 编译成功。
- 应用成功挂载。
- 无未捕获运行异常。
- 无关键 Console Error。
- 核心交互可执行。
- Storage Adapter 可用。
- 刷新后数据仍存在。

### 12.3 Slides 检查

- 页面比例和数量正确。
- 元素未超出安全区域。
- 图片与字体资源可加载。
- 字号不低于最低规范。
- 页面文字密度不过高。
- 页面 ID 和元素 ID 唯一。
- 大纲与页面顺序一致。

### 12.4 用户验收清单

Agent 根据当前生成物生成简短的可操作测试步骤。用户可以标记通过或直接报告问题，系统自动附加当前版本、页面和错误上下文。

---

## 13. 导出设计

### 13.1 Web App ZIP

导出内容：

```text
generated-app/
├─ src/
├─ public/
├─ index.html
├─ package.json
├─ vite.config.ts
├─ README.md
├─ .gitignore
└─ project.json
```

要求：

- `npm install && npm run dev` 可以启动。
- `npm run build` 可以通过。
- 依赖版本由平台模板维护，不允许模型任意安装依赖。
- 不导出 API Key、Token、Agent Prompt、聊天记录或未授权业务数据。

### 13.2 Slides

- Web Slides：平台内可编辑。
- PDF：逐页稳定导出。
- PPTX：每页以高分辨率图片写入 16:9 PPTX。
- React ZIP：包含 Deck Schema、Renderer 和播放框架。

PPTX 导出界面必须说明：视觉一致，但 PowerPoint 中的页内文字和图形不可单独编辑。

---

## 14. 数据持久化

首版使用 IndexedDB 保存：

- Projects。
- Messages。
- Runs 与 Run Events。
- Queued Instructions。
- Artifact Snapshots。
- Versions。
- Context Memory。
- Test Reports。
- Export Metadata。

生成 Web App 的业务数据通过统一 Storage Adapter 保存，并与 Studio 版本数据分离。

需要支持：

- 自动保存。
- 刷新恢复。
- 最近项目恢复摘要。
- 清空当前项目数据。
- 恢复代码时选择保留或重置业务数据。

---

## 15. MCP 策略

MCP 不作为 P0 依赖。P0 的 Agent Tools 使用内部受控工具接口。

如果 P0 与 Slides 均稳定，可增加一个只读 Reference MCP：

- `fetch_page`
- `extract_content`
- `extract_design_tokens`

外部 MCP 内容必须标记为不可信参考资料，不能覆盖系统指令；MCP Tool 使用白名单和输入输出 Schema。

---

## 16. 初步技术方案

| 模块 | 方案 |
| --- | --- |
| Studio | React + TypeScript + Vite |
| UI | Tailwind CSS + 轻量无障碍组件 |
| 状态管理 | Zustand 或等价轻量方案 |
| 持久化 | IndexedDB + Dexie 或等价封装 |
| 生成应用预览 | 隔离 iframe 内的 React Sandbox |
| AI 调用 | Serverless API，模型 Provider 抽象 |
| 流式进度 | Streaming Response 或 SSE |
| Schema | TypeScript + 运行时 Schema 校验 |
| ZIP 导出 | 浏览器端 ZIP 生成 |
| Slides 截图 | DOM → 高分辨率图片 |
| PPTX 导出 | 图片写入 16:9 PPTX |
| 部署 | GitHub + Vercel |
| 测试 | 单元测试 + 核心流程冒烟测试 |

所有模型密钥只保存在 Serverless 环境变量中，不进入浏览器 Bundle 或 GitHub 仓库。

---

## 17. 数据模型概览

核心实体：

```text
Project
├─ Artifact
├─ Messages
├─ Runs
│  └─ RunEvents
├─ QueuedInstructions
├─ Versions
│  ├─ ArtifactSnapshot
│  ├─ ContextSnapshot
│  └─ TestReport
├─ ProjectMemory
└─ RuntimeData
```

初步接口：

```ts
interface Project {
  id: string
  name: string
  artifactType: ArtifactType
  currentVersionId?: string
  latestVersionId?: string
  createdAt: number
  updatedAt: number
}

interface AgentRun {
  id: string
  projectId: string
  request: string
  status: RunStatus
  baseVersionId?: string
  draftVersionId?: string
  resultVersionId?: string
  createdAt: number
}

interface ArtifactVersion {
  id: string
  sequence: number
  projectId: string
  parentVersionId?: string
  basedOnVersionId?: string
  createdByRunId: string
  changeSummary: string
  artifactSnapshot: ArtifactSnapshot
  contextSnapshot: ContextSnapshot
  testReport: TestReport
  createdAt: number
}
```

---

## 18. 两天实施计划

两天以“第一天完成核心、第二天扩展与交付”为原则。核心目标按约 6–8 小时聚焦开发估算，Slides 作为额外投入，不得影响 P0 交付。

### Day 1：Web App 核心闭环

#### 阶段 1：基础工程与数据模型

- 初始化 React、TypeScript、Vite。
- 建立 Studio 三栏布局。
- 建立 Project、Run、Event、Version 数据模型。
- 接入 IndexedDB。

#### 阶段 2：生成、构建与预览

- 实现模型 Provider 和结构化输出。
- 实现 Product → Engineer 基本流水线。
- 生成 React 文件并运行预览。
- 捕获编译、运行和 Console 错误。

#### 阶段 3：时间线与任务控制

- Run Event 时间线。
- Tool Call 和文件变化卡片。
- 停止任务。
- 追加任务队列。
- 保留上一成功 Preview。

#### 阶段 4：修改、版本和恢复

- 对话式增量修改。
- 成功版本自动保存。
- 历史预览与非破坏性恢复。
- 从旧版本继续编辑。
- 刷新后恢复 Context Snapshot。

#### 阶段 5：Web App 导出

- 生成完整 React/Vite ZIP。
- 自动生成 README。
- 敏感信息和依赖检查。

### Day 2：Slides、质量和部署

#### 阶段 6：Slides 最小闭环

- Deck/Slide Schema。
- 16:9 Renderer。
- 6–10 个可靠布局。
- 大纲生成。
- 生成 4–6 页短 Deck。
- 缩略图与播放控制。

#### 阶段 7：Slides 编辑、测试与导出

- 当前页或元素定向修改。
- 页面溢出与资源检查。
- PDF 导出。
- 时间允许时实现图片化 PPTX。

#### 阶段 8：部署与交付

- 完成核心单元测试和冒烟测试。
- 部署 Vercel Production。
- 配置环境变量和调用限制。
- 使用无痕窗口验证线上流程。
- 完善 README、完成度与后续计划。
- 检查 GitHub Public 和敏感信息。

---

## 19. 风险与取舍

| 风险 | 影响 | 控制措施 |
| --- | --- | --- |
| AI 输出不符合 Schema | 无法构建 | Schema 校验、一次修复、示例降级 |
| 动态 React 编译不稳定 | Preview 失败 | 固定依赖与项目模板 |
| Agent 调用耗时过长 | 体验差 | 分阶段请求、超时、可停止、状态可视化 |
| 上下文持续膨胀 | 成本和准确率下降 | 结构化状态、相关文件选择、摘要压缩 |
| 修改破坏已有版本 | 数据丢失 | Working Draft、不可变 Snapshot、原子提交 |
| 公开接口产生费用 | 额度耗尽 | Prompt/Token 限制、频率限制、超时和每日上限 |
| Slides 导出丢失资源 | PDF/PPTX 不完整 | 资源预加载、CORS 检查、导出前阻断 |
| 范围过大 | 完成度下降 | P0 停止线，Slides 不影响核心交付 |
| Vercel 在部分网络下不稳定 | 评审无法访问 | 提交前使用不同网络和无痕环境检查 |

关键取舍：

- 首版只完整支持 Web App，不伪装支持未完成类型。
- 使用一个 Orchestrator + Agent Profile，不实现自由多 Agent 对话。
- 使用完整版本 Snapshot，不实现复杂 Delta 存储。
- 使用固定依赖，不允许生成应用任意安装 npm 包。
- Slides 首版使用图片化 PPTX，保证视觉一致，暂不承诺 PowerPoint 内元素可编辑。
- IndexedDB 满足无需登录的持久化需求，暂不实现跨设备云同步。

---

## 20. 验收标准

### 20.1 P0 功能验收

- [ ] 无需登录即可创建项目。
- [ ] 输入自然语言后可以生成 React Web App。
- [ ] Agent 执行过程以真实时间线展示。
- [ ] 生成应用可以完成至少一种真实交互。
- [ ] 可以继续对话修改应用。
- [ ] 修改过程中保留上一成功版本。
- [ ] 可以停止当前任务。
- [ ] 可以追加下一项任务。
- [ ] 成功修改后自动创建新版本。
- [ ] 可以预览和恢复历史版本。
- [ ] 可以从历史版本继续编辑并创建分支版本。
- [ ] 刷新后项目、消息和版本仍然存在。
- [ ] 生成应用的业务数据可以持久化。
- [ ] 可以导出可独立运行的 React/Vite ZIP。
- [ ] 模型、构建或运行失败时有明确提示和恢复入口。

### 20.2 Slides 验收

- [ ] 可以创建 Slides 项目。
- [ ] 可以生成大纲和至少 4 页幻灯片。
- [ ] 可以浏览缩略图并播放。
- [ ] 可以定向修改某一页或元素。
- [ ] 可以检测至少页面溢出和资源缺失。
- [ ] 可以导出 PDF。
- [ ] 时间允许时可以导出图片化 PPTX。

### 20.3 工程质量验收

- [ ] 类型检查和生产构建通过。
- [ ] 核心数据与版本逻辑有单元测试。
- [ ] 主流程有自动或人工冒烟记录。
- [ ] API Key 未出现在客户端 Bundle 或 GitHub。
- [ ] 错误边界不会导致整个 Studio 白屏。
- [ ] README 包含本地启动、部署和使用说明。

### 20.4 在线交付验收

- [ ] Production URL 在无痕窗口可以访问。
- [ ] Public GitHub 仓库可以克隆和运行。
- [ ] 在线环境完成一次生成、修改、恢复和导出。
- [ ] 使用至少两个不同网络检查在线链接。
- [ ] 提交文档包含 Demo 与 GitHub 链接。

---

## 21. 评估维度自检

### 完成度

- 以 Web App 完整闭环为第一目标。
- 使用 Last Successful Version 保证失败不破坏体验。
- 提供测试、错误、恢复和导出路径。

### 工程思维

- Artifact Type Registry 控制扩展边界。
- Orchestrator、结构化 Artifact 和单一写入入口减少状态冲突。
- 通过 P0/P1/P2 和停止线控制复杂度。
- 明确图片化 PPTX、IndexedDB 和固定依赖的取舍。

### 用户体验

- 生成过程可视化，不使用无反馈的长时间 Loading。
- 用户可以停止、追加、回答问题和回溯版本。
- 构建期间继续展示上一可用版本。
- 重新打开项目时提供恢复摘要。

### 创新性

- 不同生成类型加载不同 Agent、Skill、Renderer、Validator 和 Exporter。
- Agent 执行过程、版本树与 Context Snapshot 深度结合。
- Slides 支持局部选择、专项测试和多格式导出。

### 可交付性

- 提供在线 Demo、Public GitHub 和完整 README。
- 生成的 Web App 可导出并独立运行。
- 任意成功版本均可恢复和导出。
- 对已完成、未完成和后续扩展进行明确说明。

---

## 22. 提交前最终检查

正式提交前仍以 [DEMO_REQUIREMENTS.md](./DEMO_REQUIREMENTS.md) 的检查清单为准，并额外确认：

- [ ] 首页只展示真正可用的 Artifact Type。
- [ ] 不使用虚假 Agent 进度或虚假测试结果。
- [ ] 最后成功版本始终可恢复。
- [ ] 导出文件中没有平台密钥和内部上下文。
- [ ] 图片化 PPTX 的不可编辑限制已清晰告知用户。
- [ ] 未完成功能没有包装成已完成功能。


### 上下文管理首轮实现记录（2026-12-01）

- 请求组装已加入编辑版本的 ProductSpec、最近三个祖先版本的需求与变更、这些版本对应的最近六条消息。
- 更早历史最多保留十二个祖先版本的需求与结果摘录；超出数量显式记录。摘录不是语义摘要，也不保证保留全部长期约束。
- 仅沿当前编辑版本的父版本链读取，排除其他项目与兄弟分支；新建应用不继承旧项目上下文。生成与修复请求均接入。
- 旧版本失败或未执行的测试作为参考证据，明确不代表新代码已通过验证。
- 当前仍传完整四文件源码，尚未实现相关文件按需读取、结构化长期记忆、Context Patch 和语义摘要；这些需配合增量文件修改协议继续实现。
- 已覆盖分支隔离、跨项目隔离、历史数量限制和循环版本链的测试。


### 上下文超限兜底

服务端发送前统一预算：默认窗口预算 64000，可用 ORBIT_CONTEXT_WINDOW 配置。以 UTF-8 字节数作为保守文本 token 估计，预留 8000 输出、2000 安全余量，每张图片另预留 4096；这不是模型专用 tokenizer，图片成本也仅为估计。
按完整历史、清空早期历史与近期消息、仅保留版本与产品说明三个层级降载。当前需求、源码、选中引用不截断。最低层级仍超预算时返回 CONTEXT_TOO_LARGE，停止调用。上游返回明确的上下文超限时最多用最低层级重试一次，仍失败则明确提示。输出 finish_reason=length 时返回 OUTPUT_TRUNCATED，不接收不完整生成物。
历史裁减仅影响本次请求，不删除持久化记录；裁减后无法保证模型记得被省略的历史约束，后续仍需结构化长期记忆。
