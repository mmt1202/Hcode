# HCode 构建与运行指南

本文档定义 HCode 仓库唯一推荐的开发、运行和打包命令。用户不需要记忆内部 Cargo 包名。

## 环境要求

- Node.js 22 或更高版本
- pnpm 10.33.0
- rustup
- Rust 1.97.1（仓库会通过 `codex-rs/rust-toolchain.toml` 自动选择）
- Windows：Visual Studio Build Tools，包含 Desktop development with C++ 与 Windows SDK

## 第一次准备

```powershell
cd D:\Hcode
corepack enable
pnpm install
rustup toolchain install 1.97.1-x86_64-pc-windows-msvc --component clippy --component rustfmt --component rust-src
pnpm hcode:doctor
```

## 日常命令

| 目标 | 命令 |
| --- | --- |
| 构建完整开发 Runtime | `pnpm hcode:build` |
| 构建完整 Release Runtime | `pnpm hcode:build:release` |
| 运行 HCode CLI | `pnpm hcode:run` |
| Rust 检查 | `pnpm hcode:check` |
| Rust 测试 | `pnpm hcode:test` |
| 清理 Rust 产物 | `pnpm hcode:clean` |
| 检查工具链 | `pnpm hcode:doctor` |
| 构建并启动桌面客户端 | `pnpm hcode:desktop` |
| 打包当前平台 | `pnpm hcode:package` |
| 打包 Windows | `pnpm hcode:package:win` |

`pnpm hcode:build` 和 `pnpm hcode:build:release` 会生成 HCode 公开入口及其运行所需的内部引擎。内部二进制名称不属于用户命令。

传递 HCode 参数：

```powershell
pnpm hcode:run -- --help
pnpm hcode:run -- app-server --listen ws://127.0.0.1:4222
```

## 在 Rust workspace 内工作

```powershell
cd D:\Hcode\codex-rs
cargo hcode-build
cargo hcode-release
cargo hcode
cargo hcode-check
cargo hcode-test
```

Cargo 别名定义在 `codex-rs/.cargo/config.toml`。公开命令围绕 HCode，不需要使用内部包名。

## Windows rustc ICE

曾出现的错误：

```text
rustc_metadata/src/rmeta/encoder.rs
no entry found for key
error: the compiler unexpectedly panicked
```

该错误发生在 Rust 1.95 的开发增量编译元数据编码阶段。仓库采取以下措施：

1. 工具链锁定到 Rust 1.97.1；
2. Cargo workspace 关闭增量编译；
3. 本地开发不再全局启用 `+crt-static`；
4. 静态 CRT 仅由正式桌面 Runtime 构建脚本启用；
5. 所有根目录 Rust 命令都会在正确的 Rust workspace 目录运行。

拉取本修复后必须清理一次旧的 1.95 增量缓存：

```powershell
cd D:\Hcode
pnpm hcode:clean
pnpm hcode:build
```

仍出现 compiler panic 时执行：

```powershell
rustup update 1.97.1-x86_64-pc-windows-msvc
Remove-Item -Recurse -Force .\codex-rs\target\debug\incremental -ErrorAction SilentlyContinue
pnpm hcode:doctor
pnpm hcode:build
```

不要长期设置全局 `RUSTFLAGS=-C target-feature=+crt-static` 或 `CARGO_INCREMENTAL=1`，它们会覆盖仓库的稳定配置。

## 桌面启动流程

`pnpm hcode:desktop` 会依次执行：

1. 构建完整 Debug Runtime；
2. 暂存 Runtime 到桌面资源目录；
3. 构建 Electron Renderer/Main；
4. 启动 HCode 桌面客户端。

因此不需要先手工执行其他构建或暂存命令。

## 桌面打包流程

`pnpm hcode:package` 会依次执行：

1. 构建完整 HCode Release Runtime；
2. 验证 Runtime 二进制和 manifest；
3. 构建 Electron Renderer/Main；
4. 使用 electron-builder 生成安装包。

Windows 正式 Runtime 在这一流程中自动使用静态 CRT。本地 `pnpm hcode:run` 和 `cargo hcode` 不使用静态 CRT。

## 输出位置

- Rust 开发公开入口：`codex-rs/target/debug/hcode.exe`
- Rust Release 公开入口：`codex-rs/target/release/hcode.exe`
- 桌面 Runtime：`apps/hcode-desktop/resources/bin/<platform>-<arch>/`
- 桌面安装包：`apps/hcode-desktop/release/`
