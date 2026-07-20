import type { MessageCatalog, MatureLocale } from "./types";

const ZH_CN: MessageCatalog = {
  "help.documentation": "文档",
  "help.diagnostics": "导出诊断",
  "help.logs": "打开日志",
  "help.feedback": "提交反馈",
  "help.documentation.description": "查看功能说明、快捷键和故障排查。",
  "help.diagnostics.description": "导出已脱敏的诊断包，用于问题定位。",
  "help.logs.description": "打开本地日志目录，不上传任何内容。",
  "help.feedback.description": "向产品团队提交问题或改进建议。",
  "accessibility.skipToContent": "跳到主要内容",
  "accessibility.openInspector": "打开检查器",
  "accessibility.closeInspector": "关闭检查器",
};

const EN: MessageCatalog = {
  "help.documentation": "Documentation",
  "help.diagnostics": "Export diagnostics",
  "help.logs": "Open logs",
  "help.feedback": "Send feedback",
  "help.documentation.description": "Open product guidance, shortcuts, and troubleshooting.",
  "help.diagnostics.description": "Export a redacted diagnostic bundle for investigation.",
  "help.logs.description": "Open the local log folder without uploading its contents.",
  "help.feedback.description": "Send a problem report or product suggestion.",
  "accessibility.skipToContent": "Skip to main content",
  "accessibility.openInspector": "Open inspector",
  "accessibility.closeInspector": "Close inspector",
};

export const MESSAGE_CATALOGS: Readonly<Record<MatureLocale, MessageCatalog>> = {
  "zh-CN": ZH_CN,
  en: EN,
};
