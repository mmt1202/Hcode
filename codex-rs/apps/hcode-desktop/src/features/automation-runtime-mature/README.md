# Automation Runtime Mature

挂载时传入现有 app-server 的 `request(method, params)` 函数：

```tsx
<AutomationRuntimePanel request={(method, params) => methods.client.request(method, params)} />
```

模块读取 `hcodeAutomation/state/read`、`hcodeAutomation/event/export` 和 `hcodeBot/status/read`，并在首次加载时报告客户端已连接以触发 Runtime 的恢复决策。

如需显示和处理真实审批，把已有 server-request handler 所维护的队列适配成 `ApprovalQueueBridge` 注入。此模块不读取、显示或保存 token、secret_ref 或任何明文密钥。计划创建、立即运行、重试和取消在 app-server 尚无对应 API 时只返回明确的 unavailable 状态。
