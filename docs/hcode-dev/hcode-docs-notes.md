# HCode Docs Notes

## 当前定位

`codex-rs/hcode-docs` 是 HCode 对 OpenHarmony 官方文档的轻量接入层。

它不把 `https://gitee.com/openharmony/docs` 的完整仓库复制进 HCode 主仓库，而是提供三件事:

- 同步计划: 生成或执行外部 docs checkout 的 git clone/pull。
- 轻量索引: 扫描 markdown，提取路径、标题、标题层级、关键词、摘要和来源 URL。
- 本地搜索: 先查轻量索引，再让 agent 按需读取外部 docs 原文。

## 当前命令

### `hcode docs sync-openharmony`

默认目标目录是 `external/openharmony-docs`。

- 目标目录没有 `.git` 时使用 `git clone --depth 1 --branch <branch> <repo> <target>`。
- 目标目录已有 `.git` 时使用 `git -C <target> pull --ff-only origin <branch>`。
- 支持 `--dry-run` 输出计划，便于在真实联网同步前确认路径和仓库。

### `hcode docs index-openharmony`

默认读取 `external/openharmony-docs`，默认输出 `knowledge/hcode/openharmony-index/openharmony-docs-index.json`。

索引内容包括:

- `relativePath`
- `title`
- `headings`
- `keywords`
- `snippet`
- `sourceRepository`
- `sourceCommit`
- `sourceUrl`

图片节点会被过滤，不写入图片链接、图片 alt 文本或图片文件内容。

### `hcode docs search-openharmony`

读取 `openharmony-docs-index.json`，按查询词在 title/headings/keywords/snippet/path 中匹配并排序。

当前搜索是轻量本地匹配，不依赖向量库或外部服务。后续如果接桌面端或 app-server，可以把它作为第一阶段召回，再做更精细的上下文裁剪。

## app-server v2 API

新增只读 API:

- `hcodeDocs/index/summary`: 接收 `indexJson`，返回来源仓库、commit 和文档数量。
- `hcodeDocs/search`: 接收 `indexJson`、`query`、可选 `limit`，返回路径、标题、headings、snippet、来源 URL、分数和命中词。

app-server API 不接收 index 路径，不执行 `git clone` / `git pull`，不触发 docs 同步。Desktop 后续可以通过已有 fs API 或本地文件读取能力拿到 `openharmony-docs-index.json` 文本，再调用 `hcodeDocs/*` API。

## 当前边界

- 不提交完整 OpenHarmony docs 仓库。
- 不提交图片资源。
- 不需要用户手动复制删图后的文档。
- 不接入 Codex/OpenAI 登录。
- 不读取或写入模型 key。
