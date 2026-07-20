# HCode Collaboration

持久化团队工作区、成员角色、远程任务描述、共享审批与审计。它不启动 Agent、exec、远端连接或凭据解析；远程任务固定为 `runtimeRequired`，必须由已有 Codex Runtime 接管。

所有变更均需显式 actor。创建团队时可以将企业运行时保持关闭，以便安全读取团队快照；在此之后，成员、远程任务和共享审批写入都会返回 `EnterpriseRuntimeRequired`，app-server 会将其映射为稳定的 `enterpriseRuntimeDisabled` 结构化拒绝，且不会修改持久化状态。
