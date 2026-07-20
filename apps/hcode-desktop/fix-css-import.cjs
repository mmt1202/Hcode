const fs = require('fs');
const path = require('path');

// 读取 CSS 文件
const cssPath = path.join(__dirname, 'src/styles.css');
const css = fs.readFileSync(cssPath, 'utf8');

// 检查是否已经修复
if (css.startsWith('/* HCode Desktop')) {
  console.log('✅ CSS import 已在文件开头，无需修复');
  process.exit(0);
}

// 移除末尾的 import
const withoutImport = css.replace(/\n*\/\* HCode Desktop.*?\*\/\s*@import.*?timeline-enhancements\.css.*?;?\s*$/s, '').trim();

// 在开头添加 import
const fixed = `/* HCode Desktop 九大功能闭环 - 新增样式 */
@import "./features/timeline/timeline-enhancements.css";

${withoutImport}`;

// 写回文件
fs.writeFileSync(cssPath, fixed, 'utf8');
console.log('✅ CSS import 已移到文件开头');
console.log('📝 请重新运行: pnpm run desktop:build');
