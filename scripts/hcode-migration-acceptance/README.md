# HCode 五类迁移真实验收编排（MIG-033~040）

这些脚本编排真实 app-server RPC、现有 Patch/approval bridge 和现有 approval/exec Runtime；它们不内置第二套 RPC 客户端、不直接应用 Patch，也不直接启动 `ohpm`/`hvigor`。默认不传 adapter 或不加 `-AllowBuildExecution` 时，manifest 会如实记录 `blocked`/`notExecuted`。

## Adapter 契约

所有 adapter 都是 PowerShell 可执行脚本，接收 `-InputPath` 与 `-OutputPath`。输入文件可能包含真实本地路径，仅用于本次调用并在返回后删除；持久化到 evidence 的副本会替换为 `<REPO_ROOT>`、`<SOURCE_ROOT>`、`<TARGET_PROJECT>`、`<EVIDENCE_ROOT>` 并过滤 token、secret、password、API key 和 Authorization。

- RPC adapter：读取 `{method, params}`，通过现有 app-server 连接调用 `hcodeMigration/plan`、`generate` 或 `buildFeedback`，将 JSON result 写到 `OutputPath`。
- Patch approval adapter：读取 `{targetProject, candidates, reason}`，把候选提交给现有 Patch/file-change approval 流。只有用户显式批准且应用完成后才能返回 `{ "status": "approved", "writesApplied": true, "approvalId": "..." }`。
- Execution adapter：读取 `{command, approvalRequired, targetProject}`，将命令提交给现有 approval/exec Runtime。工具缺失返回 `{ "toolStatus": "missing" }`；只有显式批准并实际执行后才能返回 `{ "toolStatus": "available", "approvalStatus": "approved", "executed": true, "exitCode": 0, "stdout": "...", "stderr": "...", "startedAt": "...", "finishedAt": "..." }`。

adapter 缺失、没有输出、拒绝审批或缺少上述证明字段时，后续阶段停止且状态为 `blocked`。退出码为零但找不到 HAP 时仍为 `blocked`，不会判定成功。

## 执行

单类：

```powershell
./Invoke-AndroidAcceptance.ps1 `
  -RpcAdapter D:/adapters/rpc.ps1 `
  -PatchApprovalAdapter D:/adapters/patch-approval.ps1 `
  -ExecutionAdapter D:/adapters/approved-exec.ps1 `
  -AllowBuildExecution
```

五类：

```powershell
./Invoke-AllAcceptance.ps1 `
  -RpcAdapter D:/adapters/rpc.ps1 `
  -PatchApprovalAdapter D:/adapters/patch-approval.ps1 `
  -ExecutionAdapter D:/adapters/approved-exec.ps1 `
  -EvidenceRoot D:/redacted-evidence `
  -AllowBuildExecution
```

若不提供 `-AllowBuildExecution`，脚本仍可完成分析、候选、审批应用与目标结构检查，但构建固定记录为 `notExecuted`。证据默认写入各样例的 `evidence/runs/<UTC run id>/manifest.json`。

## 状态语义

- `succeeded`：RPC、显式 Patch 审批、真实 approved execution 均有证据，最后退出码为零且找到 HAP 并记录哈希。
- `failed`：分析/候选/结构校验失败，或真实构建返回非零。
- `blocked`：Runtime、adapter、审批证明、响应文件或构建产物缺失。
- `notExecuted`：用户没有授权构建执行，或者阶段尚未提交。

脚本仓库中的静态源码不代表任何验收已运行。

## MIG 编排映射

- MIG-033~037：Android、React Native、Flutter、小程序、H5 五个独立入口。
- MIG-038：`Invoke-AllAcceptance.ps1` 顺序编排五类但不合并或掩盖单类状态。
- MIG-039：manifest、脱敏请求/响应、UTC 时间、命令摘要、文件大小与 SHA-256 证据。
- MIG-040：成功门禁；审批、真实执行、零退出码和 HAP 任一缺失都不能得到 `succeeded`。
