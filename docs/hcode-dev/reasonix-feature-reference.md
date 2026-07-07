# Reasonix 功能参考记录

## 源码位置

- 主源码目录: `D:\Hcode\DeepSeek-Reasonix-main-v2`
- 补充目录: `D:\Hcode\.reasonix`

## 已查看文件

- `README.md`
- `README.zh-CN.md`
- `LICENSE`
- `reasonix.example.toml`
- `REASONIX.md`
- `docs/SPEC.md`
- `docs/GUIDE.zh-CN.md`
- `desktop/README.md` 若存在则作为桌面体验参考。

## 许可证状态

`D:\Hcode\DeepSeek-Reasonix-main-v2\LICENSE` 为 MIT License。即便许可证允许，本项目当前仍按需求文档约束执行: 只参考产品和交互思路，不复制 Reasonix 源码，不迁移 Go Core，不引入第二套 Agent Core。

## 可参考功能

- 配置驱动的 provider/model/tool/plugin 体验。
- 多模型配置与 planner/executor 协作体验。
- MCP 兼容插件模型和外部工具组织方式。
- 桌面端任务组织、执行状态展示、插件管理体验。
- 远程任务、团队协作、Bot/IM 入口作为后续 P6 候选。

## 不迁移内容

- Go 语言 Agent Core。
- 自有 patch 系统或工具运行时。
- 与 Codex core、patch、exec、model-provider 冲突的底层架构。
- 任何 Reasonix 源码文件直接拷贝到 HCode 主链路。

## 对本轮实现的影响

本轮仅基于 HCode 需求实现独立 Rust `codex-hcode-harmony` crate。Reasonix 没有被复制、编译或接入。
