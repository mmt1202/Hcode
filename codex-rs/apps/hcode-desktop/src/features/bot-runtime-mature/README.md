# Bot Runtime Mature

AUTO-023 至 AUTO-034 的可挂载桌面管理中心。通过 `createBotRuntimeController(request)` 注入现有 app-server transport，真实调用：

- `hcodeBot/config/read`、`hcodeBot/config/write`
- `hcodeBot/status/read`
- `hcodeAutomation/state/read`、`hcodeAutomation/event/export`

配置编辑仅接受大写环境变量名或 `secret::namespace::key` 引用，明文凭据会在请求发出前被拒绝。状态严格采用服务端 readiness；`providerUnavailable`、`missingCredential`、`missingEndpoint` 与 `notConfigured` 均明确展示。即使引用和 endpoint 存在，模块也不会自行宣称已连接或已发送。

配对开关和用户、群组、审批人、管理员白名单通过 Bot TOML 保存。当前 v2 API 没有配对执行或会话映射 CRUD，因此界面明确标记会话映射由 Gateway Runtime 持有，不虚构管理结果。事件中的 `threadId` 仅作为只读观测信息。
