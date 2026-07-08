import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsFieldGroup } from "./SettingsFieldGroup";

export function MemoryKnowledgeSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const docsSummary = runtime.docsSummary;
  const skillCount = runtime.skills?.data.reduce(
    (total, entry) => total + entry.skills.length,
    0,
  ) ?? 0;

  return (
    <div className="settings-form-surface">
      <SettingsFieldGroup
        title="记忆与知识"
        fields={[
          "用户记忆",
          "项目记忆",
          "本地工作区记忆",
          "归档记忆",
          "记忆建议",
          "Skill 建议",
          "消息中的记忆引用可见性",
          "Memory compiler",
          "清理记忆",
          "导入/导出记忆",
          "HCode knowledge 根目录",
          "OpenHarmony docs index 状态",
          "Docs 源仓库",
          "Docs source commit",
          "搜索 OpenHarmony docs",
        ]}
        values={{
          "Docs source commit": docsSummary?.sourceCommit ?? runtime.errors["hcodeDocs/index/summary"] ?? "未从 app-server 返回",
          "Docs 源仓库": docsSummary?.sourceRepository ?? "未从 app-server 返回",
          "HCode knowledge 根目录": "knowledge/openharmony-docs-index.json",
          "OpenHarmony docs index 状态": docsSummary ? `${docsSummary.documentCount} documents` : "未索引",
          "Skill 建议": `${skillCount} skills available`,
          "搜索 OpenHarmony docs": docsSummary ? "available" : "unavailable",
        }}
      />
    </div>
  );
}
