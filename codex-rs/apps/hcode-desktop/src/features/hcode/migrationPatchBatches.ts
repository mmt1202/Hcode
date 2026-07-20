import type { HcodeMigrationGenerateResponse } from '@generated/app-server/v2/HcodeMigrationGenerateResponse';
import type { HcodeMigrationSkeletonFile } from '@generated/app-server/v2/HcodeMigrationSkeletonFile';

export interface MigrationPatchBatch {
  paths: string[];
  prompt: string;
}

const DEFAULT_MAX_CHARS = 24_000;

function renderPrompt(files: HcodeMigrationSkeletonFile[], targetProject: string): string {
  const fileBlocks = files.map((file) => [
    `<migration-file path="${file.targetPath}">`,
    file.content,
    '</migration-file>',
  ].join('\n')).join('\n\n');

  return [
    '请把下面这批 HCode 迁移候选文件应用到 HarmonyOS 目标工程。',
    `目标工程根目录：${targetProject}`,
    '要求：先读取目标位置的现有文件并确认路径安全；只允许在目标工程内操作；使用现有 Patch/文件审批链路创建或修改文件，不得调用绕过审批的直接写入接口；保留候选中的 TODO；如果目标已有实现，进行语义合并而不是覆盖；完成后报告实际修改、冲突和仍需人工迁移的内容。不要声称构建成功，除非随后真实运行 Hvigor 并得到成功退出码。',
    '本批候选如下：',
    fileBlocks,
  ].join('\n\n');
}

export function createMigrationPatchBatches(
  generated: HcodeMigrationGenerateResponse,
  targetProject: string,
  maxChars = DEFAULT_MAX_CHARS,
): MigrationPatchBatch[] {
  const batches: MigrationPatchBatch[] = [];
  let current: HcodeMigrationSkeletonFile[] = [];

  for (const file of generated.files) {
    const singlePrompt = renderPrompt([file], targetProject);
    if (singlePrompt.length > maxChars) {
      throw new Error(`迁移候选文件 ${file.targetPath} 过大，无法安全放入单次 Agent 任务`);
    }

    const candidate = [...current, file];
    if (current.length > 0 && renderPrompt(candidate, targetProject).length > maxChars) {
      batches.push({ paths: current.map((entry) => entry.targetPath), prompt: renderPrompt(current, targetProject) });
      current = [file];
    } else {
      current = candidate;
    }
  }

  if (current.length > 0) {
    batches.push({ paths: current.map((entry) => entry.targetPath), prompt: renderPrompt(current, targetProject) });
  }

  return batches;
}
