use std::path::Path;
use std::path::PathBuf;

use crate::error_code::internal_error;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeBotConfigReadParams;
use codex_app_server_protocol::HcodeBotConfigReadResponse;
use codex_app_server_protocol::HcodeBotConfigWriteParams;
use codex_app_server_protocol::HcodeBotConfigWriteResponse;
use codex_app_server_protocol::HcodeBotValidationIssue as ApiBotValidationIssue;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_bot::BotPlatform;
use codex_hcode_bot::BotValidationIssue;
use codex_hcode_bot::parse_bot_config_toml;
use codex_hcode_bot::platform_label;
use codex_hcode_bot::validate_bot_config;

const HCODE_BOT_CONFIG_RELATIVE_PATH: &[&str] = &["hcode", "bots.toml"];

#[derive(Clone)]
pub(crate) struct HcodeBotRequestProcessor {
    config_path: PathBuf,
}

impl HcodeBotRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        let mut config_path = codex_home;
        for segment in HCODE_BOT_CONFIG_RELATIVE_PATH {
            config_path.push(segment);
        }
        Self { config_path }
    }

    pub(crate) async fn config_read(
        &self,
        _params: HcodeBotConfigReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = bot_config_read(&self.config_path).await?;
        Ok(Some(response.into()))
    }

    pub(crate) async fn config_write(
        &self,
        params: HcodeBotConfigWriteParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = bot_config_write(&self.config_path, params).await?;
        Ok(Some(response.into()))
    }
}

struct BotConfigValidation {
    connection_count: usize,
    valid: bool,
    issues: Vec<ApiBotValidationIssue>,
}

fn validate_bot_config_toml(config_toml: &str) -> BotConfigValidation {
    match parse_bot_config_toml(config_toml) {
        Ok(config) => {
            let report = validate_bot_config(&config);
            BotConfigValidation {
                connection_count: report.connection_count,
                valid: report.is_valid(),
                issues: report
                    .issues
                    .into_iter()
                    .map(api_issue_from_bot)
                    .collect(),
            }
        }
        Err(err) => BotConfigValidation {
            connection_count: 0,
            valid: false,
            issues: vec![ApiBotValidationIssue {
                platform: None,
                field: "configToml".to_owned(),
                message: format!("解析 bots.toml 失败: {err}"),
            }],
        },
    }
}

async fn bot_config_read(
    config_path: &Path,
) -> Result<HcodeBotConfigReadResponse, JSONRPCErrorError> {
    let config_toml = match tokio::fs::read_to_string(config_path).await {
        Ok(config_toml) => config_toml,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            return Ok(HcodeBotConfigReadResponse {
                exists: false,
                config_toml: String::new(),
                connection_count: 0,
                valid: true,
                issues: Vec::new(),
            });
        }
        Err(err) => {
            return Err(internal_error(format!("读取 bots.toml 失败: {err}")));
        }
    };

    let validation = validate_bot_config_toml(&config_toml);
    let valid = validation.valid;
    Ok(HcodeBotConfigReadResponse {
        exists: true,
        config_toml: if valid { config_toml } else { String::new() },
        connection_count: validation.connection_count,
        valid,
        issues: validation.issues,
    })
}

async fn bot_config_write(
    config_path: &Path,
    params: HcodeBotConfigWriteParams,
) -> Result<HcodeBotConfigWriteResponse, JSONRPCErrorError> {
    let validation = validate_bot_config_toml(&params.config_toml);
    if !validation.valid {
        return Ok(HcodeBotConfigWriteResponse {
            connection_count: validation.connection_count,
            valid: false,
            issues: validation.issues,
        });
    }

    let parent = config_path
        .parent()
        .ok_or_else(|| internal_error("bots.toml 路径没有父目录"))?;
    tokio::fs::create_dir_all(parent)
        .await
        .map_err(|err| internal_error(format!("创建 hcode 目录失败: {err}")))?;
    tokio::fs::write(config_path, &params.config_toml)
        .await
        .map_err(|err| internal_error(format!("写入 bots.toml 失败: {err}")))?;

    Ok(HcodeBotConfigWriteResponse {
        connection_count: validation.connection_count,
        valid: true,
        issues: validation.issues,
    })
}

fn api_issue_from_bot(issue: BotValidationIssue) -> ApiBotValidationIssue {
    ApiBotValidationIssue {
        platform: issue.platform.map(api_platform_label),
        field: issue.field.to_owned(),
        message: issue.message,
    }
}

fn api_platform_label(platform: BotPlatform) -> String {
    platform_label(platform).to_owned()
}
