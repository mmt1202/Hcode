# Terminal Runtime Mature

挂载：`<TerminalRuntimePanel request={request} bridge={terminalBridge} />`。`bridge` 由集成人员用现有 `command/exec`、`command/exec/terminate`、`command/exec/outputDelta` 与 approval handler 适配；该模块自己不会执行 shell。输入桥接必须提供来自 Runtime 的命令计划、sandbox/approval 状态、历史及输出订阅。快捷键：`R` 刷新、`End` 跟随、`Ctrl/Cmd+C` 复制脱敏输出。
