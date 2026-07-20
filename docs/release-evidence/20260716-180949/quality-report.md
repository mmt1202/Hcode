# HCode 质量执行记录

- 生成时间（UTC）：2026-07-16T10:09:49.9922399Z
- 模式：$Mode
- Git HEAD：$(System.Collections.Specialized.OrderedDictionary.git.head)
- 声明：仅 passed / ailed 表示本次实际执行；
ot-run 不代表通过。

| 需求 | 检查 | 状态 | 命令 |
|---|---|---|---|
| REL-017 | rel-017-typecheck | not-run | $(System.Collections.Specialized.OrderedDictionary.command) |
| REL-018,NFR-005 | rel-018-desktop-tests | not-run | $(System.Collections.Specialized.OrderedDictionary.command) |
| REL-019 | rel-019-production-build | not-run | $(System.Collections.Specialized.OrderedDictionary.command) |
| REL-020,NFR-003 | rel-020-targeted-rust | not-run | $(System.Collections.Specialized.OrderedDictionary.command) |

## 构建体积

状态：$(System.Collections.Specialized.OrderedDictionary.status)。Bundle budget is evaluated only after an explicit production build.

## 安全静态审计

发现数：0。eview 项必须由发布负责人确认上下文；high 项阻止发布。

## 性能

状态：$(System.Collections.Specialized.OrderedDictionary.status)。Interactive startup, memory, timeline, search, diff, and index measurements require a clean target-host run. Record them with the performance checklist; this script never fabricates timings.