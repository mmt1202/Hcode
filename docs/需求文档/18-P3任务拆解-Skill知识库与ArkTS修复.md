# P3 任务拆解：Skill、Knowledge 与 ArkTS 修复


> 版本：HCode v9 规划版  
> 路线：基于 openai/codex 全量源码二次开发  
> 原则：全量保留、最小侵入、主链路优先、渐进增强  
> 当前阶段：P0 原始 Codex 基线已跑通，进入源码二开与 HarmonyOS 垂直增强规划落地


## P3 目标

建立 HCode 的 HarmonyOS 知识库和专项 Skill，让 Codex 在修复 ArkTS / ArkUI / WebView / Video 问题时有稳定规则，而不是靠通用前端经验。

## P3 任务清单

| ID | 任务 | 描述 | 依赖 | 验收 |
|---|---|---|---|---|
| HCODE-P3-001 | 创建 knowledge/hcode/harmony | 知识库目录 | P1 | 目录存在 |
| HCODE-P3-002 | 编写 ArkTS 对象字面量知识 | no-untyped-obj-literals | P3-001 | 知识文档通过评审 |
| HCODE-P3-003 | 编写 ArkTS 状态装饰器知识 | @State/@Prop/@Link 等 | P3-001 | 文档通过 |
| HCODE-P3-004 | 编写 ArkUI 页面结构规范 | Page/View/ViewModel/Model | P3-001 | 文档通过 |
| HCODE-P3-005 | 编写 WebView Debug 知识 | runJavaScript/注入/高度 | P3-001 | 文档通过 |
| HCODE-P3-006 | 编写 Video Performance 知识 | Swiper/Video/预热/播放池 | P3-001 | 文档通过 |
| HCODE-P3-007 | 编写 hvigor 错误知识 | 构建错误分类 | P3-001 | 文档通过 |
| HCODE-P3-008 | 创建 ArkTS Fix Skill | SKILL.md + examples | P3-002 | 样例任务有效 |
| HCODE-P3-009 | 创建 ArkUI Page Skill | 页面生成规范 | P3-004 | 样例任务有效 |
| HCODE-P3-010 | 创建 WebView Debug Skill | 双端调试 | P3-005 | 样例任务有效 |
| HCODE-P3-011 | 创建 Video Performance Skill | 短视频性能 | P3-006 | 样例任务有效 |
| HCODE-P3-012 | 创建 Launch Skill | 上架检查 | P3-001 | 清单有效 |
| HCODE-P3-013 | Skill 加载接入 spike | 让 Codex 能发现 HCode Skill | P3-008~012 | skills/list 可见 |
| HCODE-P3-014 | 任务模式映射 | bugfix/build/webview/video/migration | P3-013 | 自动推荐 Skill |
| HCODE-P3-015 | 错误到知识映射 | diagnostic→knowledge refs | P3-002~007 | 报告引用知识 |
| HCODE-P3-016 | ArkTS 修复样例集 | 至少 10 个错误样例 | P3-008 | 修复成功率记录 |
| HCODE-P3-017 | WebView 样例集 | 至少 3 个双端问题 | P3-010 | 输出修复报告 |
| HCODE-P3-018 | Video 样例集 | 至少 3 个播放问题 | P3-011 | 输出优化报告 |
| HCODE-P3-019 | P3 回归测试 | 原能力不破坏 | P3-001~018 | 回归通过 |
| HCODE-P3-020 | P3 验收报告 | 记录 Skill 效果和不足 | P3-019 | 报告完成 |

## P3 退出标准

- 第一批知识库完成；
- 第一批 HCode Skill 完成；
- Codex 能加载 HCode Skill；
- 能根据错误类型推荐 Skill / Knowledge；
- 样例修复通过。
