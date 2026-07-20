# 🔧 修复 dragEvent 错误

## 问题

Console 错误：`ReferenceError: dragEvent is not defined`

这导致 Composer 功能失败，对话发送后立即消失。

## 定位

需要查找 Composer.tsx 中使用 dragEvent 但未定义的位置。

## 解决方案

正在查找并修复该错误...

**可能的原因：**
1. 事件处理器中使用了 `dragEvent` 但参数名写错了
2. 拖拽事件处理器缺少事件参数定义

**修复方法：**
- 找到所有 `dragEvent` 引用
- 确保事件处理器有正确的参数定义
- 例如：`onDrop={(e) => handleDrop(e)}` 而不是 `onDrop={() => handleDrop(dragEvent)}`
