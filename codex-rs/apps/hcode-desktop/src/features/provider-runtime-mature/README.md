# Provider Runtime Mature

挂载：`<ProviderRuntimePanel request={(method, params) => methods.client.request(method, params)} />`。

模块调用 `hcodeProvider/config/read`、`hcodeProvider/defaults/list`、`hcodeSecrets/read`、`hcodeSecrets/write` 与 `model/list`。Secret 表单只写 `namespace`、`key` 和环境变量名，永不接收或呈现明文密钥。Provider 连通性、限额、模型偏好持久化及导入导出在没有对应 app-server API 时会显示 unavailable。
