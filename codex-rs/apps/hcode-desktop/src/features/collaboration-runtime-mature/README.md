# Collaboration Runtime Mature

TEAM-013 至 TEAM-022 的独立桌面协作模块。挂载方从 `index.ts` 导入 `CollaborationRuntimeMature` 与 `CollaborationRuntimeRpcController`，并注入现有 app-server request transport：

```ts
const controller = new CollaborationRuntimeRpcController(
  (method, params) => runtime.request(method, params),
  { teamId: 'team-id', actorId: 'actor-id' },
  (threadId) => existingCodexRuntime.openThread(threadId),
);
```

模块实际调用六个 v2 方法：

- `hcodeCollaboration/read`
- `hcodeCollaboration/team/create`
- `hcodeCollaboration/member/add`
- `hcodeCollaboration/remoteTask/create`
- `hcodeCollaboration/approval/create`
- `hcodeCollaboration/approval/resolve`

`enterpriseRuntimeDisabled` 会作为明确的阻断状态展示，但服务端返回的安全团队快照仍保持可读。远程任务始终显示为 `runtimeRequired`，只能交由注入的现有 Codex Runtime 打开；本模块不创建 Agent、exec、执行器或连接。

协议响应通过字段白名单映射到 UI 类型。未知字段不会进入响应式快照，因此 Secrets、令牌、凭据或连接材料不会被展示或保留。所有表单使用原生 label、button、input、select 和 textarea，可通过键盘操作。
