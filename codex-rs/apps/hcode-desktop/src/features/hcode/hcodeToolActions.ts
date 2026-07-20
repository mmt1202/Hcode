import type { HcodeToolAction } from '@generated/app-server/v2/HcodeToolAction';

export type HcodeToolActionKind =
  | 'build'
  | 'dependencies'
  | 'devices'
  | 'install'
  | 'launch'
  | 'logs';

export interface HcodeToolActionValues {
  buildTask?: string;
  packagePath?: string;
  bundleName?: string;
  abilityName?: string;
  logLines?: string;
}

export function createHcodeToolAction(
  kind: HcodeToolActionKind,
  values: HcodeToolActionValues,
): HcodeToolAction {
  switch (kind) {
    case 'build': {
      const task = values.buildTask?.trim();
      if (!task) throw new Error('请输入 Hvigor 构建任务');
      return { hvigorBuild: { task } };
    }
    case 'dependencies':
      return 'ohpmInstall';
    case 'devices':
      return 'hdcListTargets';
    case 'install': {
      const packagePath = values.packagePath?.trim();
      if (!packagePath) throw new Error('请输入项目内 HAP/HSP 相对路径');
      return { hdcInstall: { package_path: packagePath } };
    }
    case 'launch': {
      const bundleName = values.bundleName?.trim();
      const abilityName = values.abilityName?.trim();
      if (!bundleName || !abilityName) throw new Error('请输入 Bundle 和 Ability 名称');
      return { hdcLaunch: { bundle_name: bundleName, ability_name: abilityName } };
    }
    case 'logs': {
      const parsed = Number.parseInt(values.logLines ?? '200', 10);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 10_000) {
        throw new Error('日志行数必须在 1 到 10000 之间');
      }
      return { hilogRead: { lines: parsed } };
    }
  }
}
