# HCode ohpm / hdc / hilog Knowledge

## ohpm

- Dependency resolution failures usually point to `oh-package.json5` or registry/network configuration.
- Do not edit package versions blindly; inspect project constraints first.

## hdc

- No target/device errors are environment issues, not source patch issues.
- Install failures may be package identity, signature, existing bundle, or device state.

## hilog

- Error-level runtime logs should be converted into structured diagnostics.
- Preserve tag and message when summarizing.
- Separate app errors from platform noise where possible.
