# HCode Desktop 常见问题排查指南

## 问题：发送消息时报错

### 可能的原因和解决方案

#### 1. 新增组件导入错误

**症状**：页面显示白屏或控制台报错

**解决方案**：
```bash
# 检查 TypeScript 编译错误
npm run typecheck

# 如果有我们新增组件的错误，运行：
rm src/features/timeline/INTEGRATION_GUIDE.tsx  # 已删除
```

#### 2. 样式文件未导入

**症状**：组件显示但样式错乱

**解决方案**：
在 `src/styles.css` 末尾添加：
```css
@import "./features/timeline/timeline-enhancements.css";
```

#### 3. Runtime 连接问题

**症状**：发送消息没有响应或显示连接错误

**解决方案**：
```bash
# 重启 HCode Desktop
# 或检查 app-server 是否正常运行
```

#### 4. Provider 配置问题

**症状**：发送消息提示 API Key 错误或认证失败

**解决方案**：
1. 检查设置中的 API Key 配置
2. 确认 Provider 选择正确（deepseek-v4-flash）
3. 查看底部状态栏的连接状态

#### 5. 浏览器控制台错误

**打开 DevTools 查看错误**：
1. 按 F12 或右键 → 检查
2. 切换到 Console 标签
3. 查看红色错误信息
4. 截图发送给开发者

### 快速修复步骤

#### 步骤 1: 完全重启
```bash
# 1. 关闭 HCode Desktop
# 2. 杀掉所有相关进程
taskkill /F /IM HCode.exe /T  # Windows
# 或
pkill -9 HCode  # macOS/Linux

# 3. 清理缓存
rm -rf node_modules/.vite
rm -rf dist dist-electron

# 4. 重新启动
npm run dev
```

#### 步骤 2: 检查新增组件是否导致问题

如果怀疑是新增组件导致的问题，可以临时禁用它们：

```bash
# 重命名新增文件（临时禁用）
mv src/features/timeline/VirtualTimelineContainer.tsx src/features/timeline/VirtualTimelineContainer.tsx.bak
mv src/features/timeline/EnhancedTimeline.tsx src/features/timeline/EnhancedTimeline.tsx.bak
mv src/features/errors/ProviderErrorPanel.tsx src/features/errors/ProviderErrorPanel.tsx.bak
mv src/features/recovery/RecoveryComponents.tsx src/features/recovery/RecoveryComponents.tsx.bak

# 重启应用
npm run dev

# 如果问题解决，说明是新增组件的问题
# 如果问题依旧，说明是其他原因
```

#### 步骤 3: 查看详细错误

打开浏览器 DevTools Console，发送消息，查看错误堆栈：

```javascript
// 在 Console 中运行，捕获详细错误
window.addEventListener('error', (e) => {
  console.error('Global error:', e.error);
});

window.addEventListener('unhandledrejection', (e) => {
  console.error('Unhandled promise rejection:', e.reason);
});
```

### 已知问题和解决方案

#### 问题 1: TypeScript 编译错误
**错误信息**：`INTEGRATION_GUIDE.tsx` 语法错误

**解决方案**：✅ 已修复
```bash
# 文件已删除并重建为 .md 格式
```

#### 问题 2: EnhancedTimeline 导入错误
**错误信息**：`Module has no exported member 'groupTimelineItems'`

**解决方案**：✅ 已修复
```bash
# 已更正为 groupTranscriptItems
```

#### 问题 3: VirtualCodeBlock 冲突
**错误信息**：`Import declaration conflicts with local declaration`

**解决方案**：✅ 已修复
```bash
# 已移除重复导入
```

### 如果问题仍然存在

请提供以下信息：

1. **完整的错误截图**（包括 DevTools Console）
2. **操作步骤**：
   - 具体发送了什么消息
   - 何时出现错误
   - 是否所有消息都报错还是特定消息

3. **环境信息**：
   ```bash
   node --version
   npm --version
   # 或
   pnpm --version
   ```

4. **控制台错误日志**：
   ```bash
   # 复制 DevTools Console 中的完整错误堆栈
   ```

### 临时回退方案

如果新增功能导致问题，可以临时回退到集成前的状态：

```bash
# 1. 删除所有新增文件
rm -rf src/features/timeline/Virtual*.tsx
rm -rf src/features/timeline/Enhanced*.tsx
rm -rf src/features/timeline/TimelineSearch*.tsx
rm -rf src/features/timeline/UnreadMarker.tsx
rm -rf src/features/errors/
rm -rf src/features/recovery/
rm src/features/timeline/timeline-enhancements.css

# 2. 从 git 恢复原始文件（如果有修改）
git checkout src/features/timeline/RichMessageDocument.tsx

# 3. 重启应用
npm run dev
```

### 联系支持

如果以上方案都无法解决，请：
1. 提供完整的错误日志
2. 说明具体的复现步骤
3. 提供环境信息

我会立即协助排查和修复！
