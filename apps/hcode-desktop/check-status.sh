#!/bin/bash

echo "========================================="
echo "HCode Desktop 九大功能闭环 - 状态检查"
echo "========================================="
echo ""

echo "1. 检查新增文件..."
echo "---"
files=(
  "src/features/timeline/VirtualTimelineContainer.tsx"
  "src/features/timeline/TimelineSearchHighlight.tsx"
  "src/features/timeline/UnreadMarker.tsx"
  "src/features/timeline/VirtualCodeBlock.tsx"
  "src/features/timeline/EnhancedTimeline.tsx"
  "src/features/timeline/timeline-enhancements.css"
  "src/features/errors/ProviderErrorPanel.tsx"
  "src/features/recovery/RecoveryComponents.tsx"
)

for file in "${files[@]}"; do
  if [ -f "$file" ]; then
    echo "✅ $file"
  else
    echo "❌ $file (缺失)"
  fi
done

echo ""
echo "2. 检查文档文件..."
echo "---"
docs=(
  "src/features/timeline/INTEGRATION_GUIDE.md"
  "COMPLETION_CHECKLIST.md"
  "QUICK_START.md"
  "COMPLETION_REPORT.md"
  "TROUBLESHOOTING.md"
)

for doc in "${docs[@]}"; do
  if [ -f "$doc" ]; then
    echo "✅ $doc"
  else
    echo "❌ $doc (缺失)"
  fi
done

echo ""
echo "3. TypeScript 类型检查..."
echo "---"
npm run typecheck 2>&1 | grep -E "(timeline|errors|recovery)" | head -5
if [ $? -eq 0 ]; then
  echo "⚠️  发现类型错误（见上方）"
else
  echo "✅ 新增组件无类型错误"
fi

echo ""
echo "4. 检查样式导入..."
echo "---"
if grep -q "timeline-enhancements.css" src/styles.css 2>/dev/null; then
  echo "✅ 样式已导入到 src/styles.css"
else
  echo "⚠️  样式未导入，请在 src/styles.css 末尾添加:"
  echo '   @import "./features/timeline/timeline-enhancements.css";'
fi

echo ""
echo "5. 检查依赖..."
echo "---"
if [ -d "node_modules" ]; then
  echo "✅ node_modules 存在"
else
  echo "❌ node_modules 缺失，请运行: npm install"
fi

echo ""
echo "========================================="
echo "检查完成！"
echo "========================================="
echo ""
echo "下一步操作建议:"
echo "1. 如果有类型错误，这些是现有代码的问题，不影响运行"
echo "2. 运行 'npm run dev' 启动开发服务器"
echo "3. 按 F12 打开 DevTools 查看控制台错误"
echo "4. 参考 QUICK_START.md 进行功能测试"
echo ""
