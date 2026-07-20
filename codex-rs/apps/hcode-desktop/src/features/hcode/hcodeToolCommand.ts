import type { CommandExecParams } from '@generated/app-server/v2/CommandExecParams';
import type { HcodeToolsBuildCommandResponse } from '@generated/app-server/v2/HcodeToolsBuildCommandResponse';

export function toCommandExecParams(
  command: HcodeToolsBuildCommandResponse,
): CommandExecParams {
  return {
    command: [command.program, ...command.args],
    cwd: command.workingDir,
    timeoutMs: 120_000,
    outputBytesCap: 2_000_000,
  };
}
