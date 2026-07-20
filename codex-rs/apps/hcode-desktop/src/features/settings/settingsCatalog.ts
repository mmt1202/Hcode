export interface SettingsCatalogItem {
  id: string;
  label: string;
  section: '个人' | '集成' | '编码' | 'HCode' | '归档' | '关于';
}

export const settingsCatalog: SettingsCatalogItem[] = [
  // 个人
  { id: 'general', label: '通用', section: '个人' },
  { id: 'appearance', label: '外观', section: '个人' },
  { id: 'profile', label: '个人资料', section: '个人' },
  { id: 'personalization', label: '个性化', section: '个人' },
  { id: 'pet', label: '宠物', section: '个人' },
  { id: 'keyboard', label: '键盘快捷键', section: '个人' },

  // 集成
  { id: 'mcp', label: 'MCP 服务器', section: '集成' },
  { id: 'browser', label: '浏览器', section: '集成' },
  { id: 'computer', label: '计算机控制', section: '集成' },
  { id: 'plugins', label: '插件', section: '集成' },
  { id: 'bots', label: 'Bots', section: '集成' },

  // 编码
  { id: 'models', label: '模型', section: '编码' },
  { id: 'secrets', label: '密钥', section: '编码' },
  { id: 'permissions', label: '权限', section: '编码' },
  { id: 'git', label: 'Git', section: '编码' },
  { id: 'environment', label: '环境变量', section: '编码' },
  { id: 'worktrees', label: 'Worktrees', section: '编码' },
  { id: 'hooks', label: 'Hooks', section: '编码' },

  // HCode
  { id: 'harmony', label: 'HarmonyOS', section: 'HCode' },
  { id: 'providers', label: 'Provider', section: 'HCode' },
  { id: 'openharmonyDocs', label: 'OpenHarmony 文档', section: 'HCode' },
  { id: 'skills', label: '技能', section: 'HCode' },
  { id: 'memory', label: '记忆', section: 'HCode' },
  { id: 'migration', label: '迁移工具', section: 'HCode' },
  { id: 'appgallery', label: 'AppGallery', section: 'HCode' },

  // 归档
  { id: 'archived', label: '已归档', section: '归档' },
  { id: 'data', label: '数据管理', section: '归档' },
  { id: 'diagnostics', label: '诊断日志', section: '归档' },

  // 关于
  { id: 'updates', label: '更新', section: '关于' },
  { id: 'licenses', label: '许可证', section: '关于' },
  { id: 'version', label: '版本信息', section: '关于' },
  { id: 'telemetry', label: '遥测', section: '关于' },
];
