export type HcodeAction =
  | { type: "analyzeProject"; workspaceRoot: string }
  | { type: "build"; workspaceRoot: string; product?: string }
  | { type: "test"; workspaceRoot: string; product?: string }
  | { type: "diagnose"; workspaceRoot: string; rawOutput?: string }
  | { type: "searchDocs"; query: string }
  | { type: "planMigration"; sourceRoot: string; targetProject: string };

export function promptForHcodeAction(action: HcodeAction) {
  switch (action.type) {
    case "analyzeProject":
      return `分析当前 HarmonyOS/OpenHarmony 工程 ${action.workspaceRoot}，识别模块、页面、组件、依赖、构建配置和风险，并把结构化结果关联到当前任务。`;
    case "build":
      return `使用 HCode 工具链构建 ${action.workspaceRoot}${action.product ? ` 的 ${action.product} product` : ""}。先检测工具并展示将执行的 hvigor 命令，遵循现有审批和 sandbox。`;
    case "test":
      return `为 ${action.workspaceRoot} 运行适用的 HarmonyOS 测试。先识别工程测试任务，展示命令并通过现有审批执行。`;
    case "diagnose":
      return `诊断 ${action.workspaceRoot} 的 HarmonyOS/ArkTS 构建问题${action.rawOutput ? `：\n${action.rawOutput}` : "，必要时先执行构建获取真实输出"}，给出可应用的修复。`;
    case "searchDocs":
      return `搜索 HCode OpenHarmony 文档索引并回答：${action.query}`;
    case "planMigration":
      return `分析 ${action.sourceRoot} 并制定迁移到 HarmonyOS 工程 ${action.targetProject} 的页面、组件、API、状态和资源迁移计划。`;
  }
}

export const hcodeNewTaskSuggestions = [
  { id: "understand", label: "探索并理解代码", prompt: "阅读当前项目，解释架构、关键入口、数据流和最值得先处理的风险。" },
  { id: "build", label: "构建 HarmonyOS 工程", prompt: "检测当前 HarmonyOS/OpenHarmony 工程和 HCode 工具链，展示构建命令并通过现有审批执行构建。" },
  { id: "review", label: "审查代码并提出修改", prompt: "审查当前工作区尚未提交的变更，按严重程度指出问题并给出可应用修改。" },
  { id: "diagnose", label: "诊断 ArkTS/ArkUI 问题", prompt: "诊断当前 HarmonyOS 工程的 ArkTS、ArkUI、hvigor 或依赖问题，基于真实工程状态提出修复。" },
] as const;
