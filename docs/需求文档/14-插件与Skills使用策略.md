# 插件与 Skills 使用策略

## 目的

HCode 开发过程可以利用 Codex 当前已安装的插件、Skills、MCP 和工具能力，但不能依赖不存在的能力。

Codex 执行任务时应先检查当前环境可用插件和 Skills，再按需使用。

## 从用户截图可见的能力类型

截图中可见的插件或 Skills 包括但不限于：

- 浏览器：控制内置浏览器。
- 电脑：控制 Windows 应用。
- Figma：设计到代码工作流。
- Netlify：部署项目和管理 release。
- Superpowers：planning、TDD、debugging、delivery workflow。
- GitHub：PR、Issue、CI、发布流程。
- Build iOS Apps。
- Build Web Apps。
- Build Web Data Visualization。
- Test Android Apps。
- Add Component。
- Add Feature。
- Add Service。
- Brainstorming。
- Context7 MCP。
- Find Docs。
- Firecrawl Agent / Build Interact / Build Onboarding。

## HCode 当前阶段推荐使用

### 强烈建议使用

#### Superpowers

用于：

- 建立计划。
- TDD。
- 调试。
- 阶段交付。
- 自动执行后总结。

但不要让 Superpowers 把执行变成“每一步都等用户批准”。HCode 的原则是高风险操作才停。

#### Find Docs / Context7 MCP

用于：

- 查找 Rust workspace 规范。
- 查找 Codex 本地文档。
- 查找 HarmonyOS / ArkTS / hvigor / hdc 相关文档。

若需要联网查官方文档，必须优先使用官方来源。

#### GitHub

用于：

- 后续查看 issue / PR / CI。
- 但当前本地开发第一轮不需要 push 或创建 PR。

### 按需使用

#### 浏览器

用于打开本地文档、官方文档、网页调试。

#### 电脑

用于必要时操作 Windows 本地工具，例如 DevEco、终端、浏览器。但不应替代代码级改造。

#### Figma

用于后续 HCode Desktop UI 设计稿转代码，不用于当前 P0/P1。

#### Test Android Apps

可作为后续 HarmonyOS / Android 迁移验证参考，但当前 P0/P1 不需要。

#### Build Web Apps

后续如果 HCode Desktop 使用 Web 技术栈，可参考，但当前不是主任务。

### 当前不建议使用

- Netlify：当前不部署。
- Build iOS Apps：当前不做 iOS。
- Build Web Data Visualization：当前不做数据可视化。
- Firecrawl Build Onboarding：当前不做外部网页抓取流程。

## 提示词中的使用方式

Codex 执行时应遵守：

1. 先检查可用插件和 Skills。
2. 对每个插件按任务必要性选择。
3. 不为了用插件而用插件。
4. 使用插件前确认不会 push、发布、上传、泄露密钥。
5. Superpowers 可用于任务规划和测试驱动，但不能阻断自动开发。
6. Context7 / Find Docs 可用于文档检索，优先官方文档。
7. Computer / Browser 只在需要真实 UI 操作时使用。
