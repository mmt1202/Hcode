# HCode

HCode 是面向本地项目、HarmonyOS/OpenHarmony 开发与迁移工作流的桌面 AI 编程工作台。

## 统一命令

在仓库根目录执行，日常开发只需要下面这组命令：

```powershell
# 检查 Rust、Cargo 与项目工具链
pnpm hcode:doctor

# 构建完整 HCode Rust Runtime（开发版本）
pnpm hcode:build

# 构建完整 HCode Rust Runtime（Release 版本）
pnpm hcode:build:release

# 运行 HCode 命令行入口
pnpm hcode:run

# 检查与测试 Rust Runtime
pnpm hcode:check
pnpm hcode:test

# 构建、暂存 Runtime 并启动 HCode 桌面客户端
pnpm hcode:desktop

# 打包当前平台桌面安装包
pnpm hcode:package

# Windows 安装包
pnpm hcode:package:win
```

需要向 HCode 命令行传递参数时：

```powershell
pnpm hcode:run -- app-server --listen ws://127.0.0.1:4222
```

## Rust 子项目命令

进入 Rust workspace 后，也只使用 HCode 别名：

```powershell
cd codex-rs
cargo hcode-build
cargo hcode-release
cargo hcode
cargo hcode-check
cargo hcode-test
```

不要再使用内部 Cargo 包名作为开发或打包命令。`hcode.exe` 是公开入口；完整 Runtime 所需的内部引擎会由 HCode 构建命令自动生成。

## Windows 编译器崩溃恢复

项目锁定 Rust `1.97.1`，并关闭开发增量编译，以规避 Windows 上 Rust 1.95 的增量元数据编码 ICE。第一次拉取修复后执行：

```powershell
rustup toolchain install 1.97.1-x86_64-pc-windows-msvc --component clippy --component rustfmt --component rust-src
pnpm hcode:clean
pnpm hcode:build
```

本地开发构建不再强制静态 CRT。正式桌面 Runtime 打包会由构建脚本自动启用静态 CRT，不需要手工设置 `RUSTFLAGS`。

## 目录

- `apps/hcode-desktop`：Electron/React 桌面客户端
- `codex-rs/hcode-cli`：HCode Rust 公开命令行入口
- `codex-rs/app-server`：桌面客户端使用的本地 Runtime 服务
- `codex-rs/hcode-*`：HCode Provider、Harmony、迁移、工具、密钥等能力
- `skills/hcode`：HCode 内置技能

更多说明见 [HCode 构建与运行指南](./docs/hcode-build.md)。

## License

Apache-2.0
