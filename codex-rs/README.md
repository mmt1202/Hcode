# HCode Rust Runtime

该目录是 HCode 的 Rust workspace。日常开发只使用以下 HCode 命令：

```powershell
# 开发构建：生成完整 Runtime
cargo hcode-build

# Release 构建：生成完整 Runtime
cargo hcode-release

# 运行 HCode
cargo hcode

# 检查与测试
cargo hcode-check
cargo hcode-test
```

不要使用内部 Cargo 包名运行或打包 HCode，也不要在本地长期设置 `RUSTFLAGS=-C target-feature=+crt-static`。

从仓库根目录工作时，使用更完整的统一入口：

```powershell
pnpm hcode:build
pnpm hcode:run
pnpm hcode:desktop
pnpm hcode:package
```

第一次从 Rust 1.95 切换到本项目工具链后，需要清理一次旧增量缓存：

```powershell
cd D:\Hcode
pnpm hcode:clean
pnpm hcode:build
```

完整说明见 [`../docs/hcode-build.md`](../docs/hcode-build.md)。
