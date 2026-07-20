use std::path::Path;
use std::path::PathBuf;

use crate::error_code::internal_error;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeAutomationBackgroundPolicy;
use codex_app_server_protocol::HcodeAutomationEventExportParams;
use codex_app_server_protocol::HcodeAutomationEventExportResponse;
use codex_app_server_protocol::HcodeAutomationLogEvent;
use codex_app_server_protocol::HcodeAutomationRecoveryAction as ApiAutomationRecoveryAction;
use codex_app_server_protocol::HcodeAutomationStateReadParams;
use codex_app_server_protocol::HcodeAutomationStateReadResponse;
use codex_app_server_protocol::HcodeBotConfigReadParams;
use codex_app_server_protocol::HcodeBotConfigReadResponse;
use codex_app_server_protocol::HcodeBotConfigWriteParams;
use codex_app_server_protocol::HcodeBotConfigWriteResponse;
use codex_app_server_protocol::HcodeBotConnectionStatus;
use codex_app_server_protocol::HcodeBotControlAction;
use codex_app_server_protocol::HcodeBotControlParams;
use codex_app_server_protocol::HcodeBotControlResponse;
use codex_app_server_protocol::HcodeBotReadiness;
use codex_app_server_protocol::HcodeBotStatusReadParams;
use codex_app_server_protocol::HcodeBotStatusReadResponse;
use codex_app_server_protocol::HcodeBotValidationIssue as ApiBotValidationIssue;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_bot::AutomationBackgroundPolicy;
use codex_hcode_bot::AutomationRecoveryAction;
use codex_hcode_bot::AutomationRunState;
use codex_hcode_bot::AutomationStateStore;
use codex_hcode_bot::BotConfig;
use codex_hcode_bot::BotConnection;
use codex_hcode_bot::BotPlatform;
use codex_hcode_bot::BotValidationIssue;
use codex_hcode_bot::parse_bot_config_toml;
use codex_hcode_bot::platform_label;
use codex_hcode_bot::validate_bot_config;

const HCODE_BOT_CONFIG_RELATIVE_PATH: &[&str] = &["hcode", "bots.toml"];
const HCODE_AUTOMATION_STATE_RELATIVE_PATH: &[&str] = &["hcode", "automation-state.json"];

#[derive(Clone)]
pub(crate) struct HcodeBotRequestProcessor {
    codex_home: PathBuf,
    config_path: PathBuf,
    automation_state_store: AutomationStateStore,
}

impl HcodeBotRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        let mut config_path = codex_home.clone();
        for segment in HCODE_BOT_CONFIG_RELATIVE_PATH {
            config_path.push(segment);
        }
        let mut automation_state_path = codex_home.clone();
        for segment in HCODE_AUTOMATION_STATE_RELATIVE_PATH {
            automation_state_path.push(segment);
        }
        Self {
            codex_home,
            config_path,
            automation_state_store: AutomationStateStore::new(automation_state_path),
        }
    }

    pub(crate) async fn automation_state_read(
        &self,
        params: HcodeAutomationStateReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let store = self.automation_state_store.clone();
        let response = tokio::task::spawn_blocking(move || {
            let mut state = store.load()?;
            if let Some(client_connected) = params.client_connected {
                state.set_client_connected(client_connected, params.now);
            }
            let recovered = state.recover_overdue(params.now);
            store.save(&state)?;
            Ok::<_, std::io::Error>(HcodeAutomationStateReadResponse {
                background_policy: api_background_policy(state.background_policy),
                client_connected: state.client_connected,
                job_count: state.jobs.len(),
                pending_recovery_count: state
                    .jobs
                    .values()
                    .filter(|job| job.state == AutomationRunState::PendingRecovery)
                    .count(),
                notification_pending_count: state
                    .notifications
                    .values()
                    .filter(|notification| {
                        notification.delivered_at.is_none() && notification.failed_at.is_none()
                    })
                    .count(),
                recovered: recovered.into_iter().map(api_recovery_action).collect(),
            })
        })
        .await
        .map_err(|err| internal_error(format!("读取自动化状态任务失败: {err}")))?
        .map_err(|err| internal_error(format!("读取自动化状态失败: {err}")))?;
        Ok(Some(response.into()))
    }

    pub(crate) async fn automation_event_export(
        &self,
        params: HcodeAutomationEventExportParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let store = self.automation_state_store.clone();
        let response = tokio::task::spawn_blocking(move || {
            let state = store.load()?;
            Ok::<_, std::io::Error>(HcodeAutomationEventExportResponse {
                events: state
                    .export_events(params.from_at, params.to_at)
                    .into_iter()
                    .map(|event| HcodeAutomationLogEvent {
                        event_id: event.event_id,
                        job_id: event.job_id,
                        kind: format!("{:?}", event.kind),
                        occurred_at: event.occurred_at,
                        thread_id: event.thread_id,
                        detail: event.detail,
                    })
                    .collect(),
            })
        })
        .await
        .map_err(|err| internal_error(format!("导出自动化日志任务失败: {err}")))?
        .map_err(|err| internal_error(format!("导出自动化日志失败: {err}")))?;
        Ok(Some(response.into()))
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

    pub(crate) async fn status_read(
        &self,
        _params: HcodeBotStatusReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = bot_status_read(&self.config_path, &self.codex_home).await?;
        Ok(Some(response.into()))
    }

    pub(crate) async fn control(
        &self,
        params: HcodeBotControlParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let status = bot_status_read(&self.config_path, &self.codex_home).await?;
        let platform_exists = params.platform.as_ref().is_none_or(|platform| {
            status
                .connections
                .iter()
                .any(|connection| connection.platform.eq_ignore_ascii_case(platform))
        });
        let accepted = status.valid && platform_exists;
        let message = match params.action {
            HcodeBotControlAction::Validate => {
                if accepted {
                    "Bot 配置校验已完成".to_owned()
                } else if !platform_exists {
                    "指定平台未出现在 bots.toml 中".to_owned()
                } else {
                    "Bot 配置校验未通过".to_owned()
                }
            }
            HcodeBotControlAction::Refresh => {
                if accepted {
                    "Bot 状态已从真实配置刷新".to_owned()
                } else if !platform_exists {
                    "指定平台未出现在 bots.toml 中".to_owned()
                } else {
                    "Bot 状态刷新完成，但配置存在问题".to_owned()
                }
            }
        };

        Ok(Some(
            HcodeBotControlResponse {
                accepted,
                message,
                status,
            }
            .into(),
        ))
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
                issues: report.issues.into_iter().map(api_issue_from_bot).collect(),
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

async fn bot_status_read(
    config_path: &Path,
    codex_home: &Path,
) -> Result<HcodeBotStatusReadResponse, JSONRPCErrorError> {
    let config_toml = match tokio::fs::read_to_string(config_path).await {
        Ok(config_toml) => config_toml,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            return Ok(HcodeBotStatusReadResponse {
                exists: false,
                enabled: false,
                valid: true,
                control_service_url: None,
                default_workspace: None,
                connection_count: 0,
                ready_count: 0,
                connections: Vec::new(),
                issues: Vec::new(),
            });
        }
        Err(err) => {
            return Err(internal_error(format!("读取 bots.toml 失败: {err}")));
        }
    };

    let config = match parse_bot_config_toml(&config_toml) {
        Ok(config) => config,
        Err(err) => {
            return Ok(HcodeBotStatusReadResponse {
                exists: true,
                enabled: false,
                valid: false,
                control_service_url: None,
                default_workspace: None,
                connection_count: 0,
                ready_count: 0,
                connections: Vec::new(),
                issues: vec![ApiBotValidationIssue {
                    platform: None,
                    field: "configToml".to_owned(),
                    message: format!("解析 bots.toml 失败: {err}"),
                }],
            });
        }
    };
    let validation = validate_bot_config(&config);
    let connection_count = validation.connection_count;
    let issues = validation
        .issues
        .into_iter()
        .map(api_issue_from_bot)
        .collect::<Vec<_>>();
    let valid = issues.is_empty();
    let connections = config
        .connections
        .iter()
        .map(|connection| bot_connection_status(&config, connection, codex_home, valid))
        .collect::<Vec<_>>();
    let ready_count = connections
        .iter()
        .filter(|connection| connection.readiness == HcodeBotReadiness::Ready)
        .count();

    Ok(HcodeBotStatusReadResponse {
        exists: true,
        enabled: config.enabled,
        valid,
        control_service_url: config.control_service_url,
        default_workspace: config.default_workspace,
        connection_count,
        ready_count,
        connections,
        issues,
    })
}

fn bot_connection_status(
    config: &BotConfig,
    connection: &BotConnection,
    codex_home: &Path,
    config_valid: bool,
) -> HcodeBotConnectionStatus {
    let endpoint = connection
        .endpoint
        .clone()
        .or_else(|| config.control_service_url.clone());
    let credential_configured = bot_credential_configured(connection, codex_home);
    let readiness = if !config_valid {
        HcodeBotReadiness::InvalidConfig
    } else if !config.enabled || !connection.enabled {
        HcodeBotReadiness::Disabled
    } else if !credential_configured {
        HcodeBotReadiness::MissingCredential
    } else if endpoint
        .as_ref()
        .is_none_or(|endpoint| endpoint.trim().is_empty())
    {
        HcodeBotReadiness::MissingEndpoint
    } else {
        // Configuration alone cannot establish a QQ, WeChat, or Feishu session.
        // The separate gateway runtime owns provider SDK/webhook connectivity; never
        // claim a connection merely because a credential reference resolves.
        HcodeBotReadiness::ProviderUnavailable
    };

    HcodeBotConnectionStatus {
        platform: bot_platform_id(connection.platform).to_owned(),
        label: platform_label(connection.platform).to_owned(),
        enabled: connection.enabled,
        configured: config_valid,
        credential_configured,
        endpoint,
        account_id: connection.account_id.clone(),
        readiness,
    }
}

fn bot_credential_configured(connection: &BotConnection, codex_home: &Path) -> bool {
    connection
        .env_key
        .as_ref()
        .is_some_and(|env_key| std::env::var(env_key).is_ok())
        || connection.secret_ref.as_ref().is_some_and(|secret_ref| {
            super::hcode_secrets_processor::resolve_hcode_secret_ref(codex_home, secret_ref).is_ok()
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

fn bot_platform_id(platform: BotPlatform) -> &'static str {
    match platform {
        BotPlatform::Qq => "qq",
        BotPlatform::WeChat => "weChat",
        BotPlatform::Feishu => "feishu",
    }
}

fn api_background_policy(policy: AutomationBackgroundPolicy) -> HcodeAutomationBackgroundPolicy {
    match policy {
        AutomationBackgroundPolicy::StopWhenClientDisconnects => {
            HcodeAutomationBackgroundPolicy::StopWhenClientDisconnects
        }
        AutomationBackgroundPolicy::ContinueWhileAppServerRuns => {
            HcodeAutomationBackgroundPolicy::ContinueWhileAppServerRuns
        }
    }
}

fn api_recovery_action(action: AutomationRecoveryAction) -> ApiAutomationRecoveryAction {
    match action {
        AutomationRecoveryAction::RunCatchUp { job_id } => ApiAutomationRecoveryAction {
            job_id,
            action: "runCatchUp".to_owned(),
        },
        AutomationRecoveryAction::SkipMissed { job_id } => ApiAutomationRecoveryAction {
            job_id,
            action: "skipMissed".to_owned(),
        },
    }
}
