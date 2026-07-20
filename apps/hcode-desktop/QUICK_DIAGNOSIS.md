## 🎯 对话消失问题 - 快速诊断

你说得对，这很可能是**前后端连接问题**！

### 立即检查

在 DevTools Console 中执行：

```javascript
// 1. 检查连接状态
console.log('Connection:', window.hcode?.runtime?.connection)

// 2. 检查 API 端点
console.log('API URL:', window.hcode?.runtime?.connection?.url)

// 3. 检查认证状态
console.log('Auth:', window.hcode?.runtime?.authStatus)

// 4. 检查当前线程
console.log('Thread:', window.hcode?.runtime?.selectedThread)
```

### 可能的原因

1. **app-server 未启动或崩溃**
2. **连接端口错误**
3. **认证失败**
4. **CORS 或代理问题**

### 快速修复尝试

```bash
# 查看 app-server 进程
tasklist | findstr "app-server\|hcode-runtime"

# 重启应用（完全清理）
taskkill /F /IM HCode.exe
pnpm run desktop:start
```

---

**请告诉我：**
1. DevTools Console 中上述命令的输出
2. Network 标签中有没有红色的失败请求
3. app-server 是否在运行？
