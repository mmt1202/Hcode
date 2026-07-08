# OpenHarmony 官方文档接入建议

## 结论

不要把完整 OpenHarmony 文档仓库直接提交到 HCode 主仓库。

建议把 `https://gitee.com/openharmony/docs` 作为外部文档源，由 HCode 提供同步和索引脚本:

- `external/openharmony-docs`: 独立 clone 或 git submodule，不进入主仓库提交体积。
- `knowledge/hcode/openharmony-index`: 只提交轻量文本索引、路径、标题、关键词和更新时间。
- HCode agent 使用时先查轻量索引，再按需读取外部 docs 仓库中的 markdown 原文。

## 原因

- 完整 docs 体积约 1GB，图片多，直接提交会明显拖慢 clone、diff、索引和 CI。
- 手动删除图片再复制进项目，会让文档版本更新依赖人工搬运，后续容易过期。
- 直接连接 Gitee 仓库可以保留上游历史和增量更新能力，也方便记录当前索引对应的 commit。

## 后续实现边界

后续可以增加 HCode docs 命令:

- `hcode docs sync-openharmony`: 首次 clone 或增量更新 `external/openharmony-docs`。
- `hcode docs index-openharmony`: 扫描 markdown，过滤图片链接和大文件，生成轻量索引。
- `hcode docs search-openharmony`: 基于轻量索引搜索，再返回原文路径。

这些命令不应把完整 OpenHarmony docs 内容复制到主仓库。索引应记录来源 URL、commit、文件路径和摘要，便于更新和审计。

## 当前落地状态

已新增 `codex-rs/hcode-docs` 和 `hcode docs` CLI:

- `sync-openharmony` 默认目标是 `external/openharmony-docs`，支持 `--dry-run` 先查看 git clone/pull 命令。
- `index-openharmony` 默认读取 `external/openharmony-docs`，输出到 `knowledge/hcode/openharmony-index`。
- `search-openharmony` 默认查询 `knowledge/hcode/openharmony-index`。
- 索引文件为 `openharmony-docs-index.json`，只保存路径、标题、标题层级、关键词、摘要、来源仓库和 commit URL，不复制图片和完整文档正文。
