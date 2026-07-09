//! HCode provider add flow for `/model add`.

use super::*;
use crate::app_command::AppCommand;
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderModelProfile;
use codex_hcode_provider::HcodeProviderProfile;
use codex_hcode_provider::built_in_provider_templates;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_provider::provider_kind_label;
use codex_keyring_store::DefaultKeyringStore;
use codex_keyring_store::KeyringStore;
use serde::Deserialize;
use serde::Serialize;
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;
use std::path::PathBuf;

const HCODE_PROVIDER_PREFIX: &str = "hcode:";
const HCODE_PROVIDER_CONFIG_DIR: &str = "hcode";
const HCODE_PROVIDER_CONFIG_FILE: &str = "providers.toml";
const HCODE_RUNTIME_CONFIG_FILE: &str = "config.toml";
const HCODE_KEYRING_SERVICE: &str = "hcode-provider-api-key";
const HCODE_MODEL_DISCOVERY_TIMEOUT_SECS: u64 = 10;
const HCODE_RUNTIME_WIRE_API: &str = "chat_completions";

#[derive(Debug, Clone)]
struct HcodeProviderAddRequest {
    provider_id: String,
    provider_name: Option<String>,
    base_url: Option<String>,
    user_agent: Option<String>,
    api_key: Option<String>,
}

#[derive(Debug)]
struct HcodeProviderAddResult {
    provider_id: String,
    provider_name: String,
    model_count: usize,
    discovery_source: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct RuntimeSelection {
    provider_id: String,
    model: String,
}

#[derive(Debug, Deserialize)]
struct ModelListResponse {
    data: Vec<ModelListItem>,
}

#[derive(Debug, Deserialize)]
struct ModelListItem {
    id: String,
}

#[derive(Debug, Serialize)]
struct HcodeRuntimeConfigToml {
    model_provider: String,
    model: String,
    model_providers: BTreeMap<String, HcodeRuntimeProviderToml>,
}

#[derive(Debug, Serialize)]
struct HcodeRuntimeProviderToml {
    name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    base_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    env_key: Option<String>,
    wire_api: String,
    requires_openai_auth: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    http_headers: Option<BTreeMap<String, String>>,
}

impl ChatWidget {
    pub(crate) fn dispatch_model_slash_args(&mut self, args: &str) {
        let mut parts = args.split_whitespace();
        match (parts.next(), parts.next(), parts.next()) {
            (Some("add"), None, None) => self.open_hcode_model_provider_add_picker(),
            (Some("add"), Some(provider_id), None) => {
                self.open_hcode_model_provider_add_prompt(provider_id.to_string());
            }
            _ => self.add_error_message("Usage: /model add [provider]".to_string()),
        }
    }

    pub(crate) fn open_hcode_model_provider_add_picker(&mut self) {
        let items = built_in_provider_templates()
            .into_iter()
            .map(|provider| {
                let provider_id = provider.id.clone();
                SelectionItem {
                    name: provider.name.clone(),
                    description: Some(format!(
                        "{} · {}",
                        provider.id,
                        provider_kind_label(provider.kind)
                    )),
                    actions: vec![Box::new(move |tx| {
                        tx.send(AppEvent::OpenHcodeModelProviderAddPrompt {
                            provider_id: provider_id.clone(),
                        });
                    })],
                    dismiss_on_select: true,
                    search_value: Some(format!("{} {}", provider.id, provider.name)),
                    ..Default::default()
                }
            })
            .collect::<Vec<_>>();

        self.bottom_pane.show_selection_view(SelectionViewParams {
            title: Some("Add HCode model provider".to_string()),
            subtitle: Some("Choose a provider, then enter its API key.".to_string()),
            footer_hint: Some(standard_popup_hint_line()),
            items,
            is_searchable: true,
            search_placeholder: Some("Search providers".to_string()),
            ..Default::default()
        });
    }

    pub(crate) fn open_hcode_model_provider_add_prompt(&mut self, provider_id: String) {
        let Some(provider) = built_in_provider_templates()
            .into_iter()
            .find(|provider| provider.id == provider_id)
        else {
            self.add_error_message(format!("Unknown HCode provider `{provider_id}`."));
            return;
        };

        if provider.id == "custom-relay" {
            self.open_hcode_custom_relay_settings_prompt(provider);
            return;
        }

        if provider.env_key.is_none() {
            self.spawn_hcode_provider_add(HcodeProviderAddRequest {
                provider_id: provider.id,
                provider_name: None,
                base_url: None,
                user_agent: None,
                api_key: None,
            });
            return;
        }

        self.open_hcode_model_provider_api_key_prompt(
            provider.id,
            /*provider_name*/ None,
            /*base_url*/ None,
            /*user_agent*/ None,
        );
    }

    fn open_hcode_custom_relay_settings_prompt(&mut self, provider: HcodeProviderProfile) {
        let tx = self.app_event_tx.clone();
        let provider_id = provider.id.clone();
        let initial_text = format!(
            "Name: {}\nBase URL: {}\nUser-Agent: HCode/1.0",
            provider.name,
            provider
                .base_url
                .as_deref()
                .unwrap_or("https://relay.example.com/v1")
        );
        let view = CustomPromptView::new(
            "Custom relay settings".to_string(),
            "Name: Team Relay\nBase URL: https://relay.example.com/v1\nUser-Agent: HCode/1.0"
                .to_string(),
            initial_text,
            Some("Edit values, then press Enter".to_string()),
            Box::new(
                move |settings: String| match parse_custom_relay_settings(&settings) {
                    Ok(parsed) => {
                        tx.send(AppEvent::OpenHcodeModelProviderApiKeyPrompt {
                            provider_id: provider_id.clone(),
                            provider_name: parsed.provider_name,
                            base_url: Some(parsed.base_url),
                            user_agent: parsed.user_agent,
                        });
                    }
                    Err(message) => {
                        tx.send(AppEvent::InsertHistoryCell(Box::new(
                            history_cell::new_error_event(message),
                        )));
                    }
                },
            ),
        );
        self.bottom_pane.show_view(Box::new(view));
    }

    pub(crate) fn open_hcode_model_provider_api_key_prompt(
        &mut self,
        provider_id: String,
        provider_name: Option<String>,
        base_url: Option<String>,
        user_agent: Option<String>,
    ) {
        let Some(provider) = built_in_provider_templates()
            .into_iter()
            .find(|provider| provider.id == provider_id)
        else {
            self.add_error_message(format!("Unknown HCode provider `{provider_id}`."));
            return;
        };

        let tx = self.app_event_tx.clone();
        let codex_home = self.config.codex_home.to_path_buf();
        let title = format!("{} API Key", provider.name);
        let provider_id = provider.id.clone();
        let view = CustomPromptView::new(
            title,
            "Paste API key and press Enter".to_string(),
            String::new(),
            Some("The key is stored in the local HCode keyring.".to_string()),
            Box::new(move |api_key: String| {
                spawn_hcode_provider_add_task(
                    tx.clone(),
                    codex_home.clone(),
                    HcodeProviderAddRequest {
                        provider_id: provider_id.clone(),
                        provider_name: provider_name.clone(),
                        base_url: base_url.clone(),
                        user_agent: user_agent.clone(),
                        api_key: Some(api_key),
                    },
                );
            }),
        );
        self.bottom_pane.show_view(Box::new(view));
    }

    fn spawn_hcode_provider_add(&mut self, request: HcodeProviderAddRequest) {
        spawn_hcode_provider_add_task(
            self.app_event_tx.clone(),
            self.config.codex_home.to_path_buf(),
            request,
        );
    }
}

fn spawn_hcode_provider_add_task(
    tx: AppEventSender,
    codex_home: PathBuf,
    request: HcodeProviderAddRequest,
) {
    tx.send(AppEvent::InsertHistoryCell(Box::new(
        history_cell::new_info_event(
            format!("Adding HCode provider hcode:{}...", request.provider_id),
            /*hint*/ None,
        ),
    )));

    tokio::task::spawn_blocking(move || add_hcode_provider(codex_home, request))
        .then_send_result(tx);
}

trait HcodeProviderAddJoinHandleExt {
    fn then_send_result(self, tx: AppEventSender);
}

impl HcodeProviderAddJoinHandleExt
    for tokio::task::JoinHandle<anyhow::Result<HcodeProviderAddResult>>
{
    fn then_send_result(self, tx: AppEventSender) {
        tokio::spawn(async move {
            let result = match self.await {
                Ok(result) => result,
                Err(err) => Err(anyhow::anyhow!(
                    "failed to join HCode provider add task: {err}"
                )),
            };
            match result {
                Ok(result) => {
                    tx.send(AppEvent::InsertHistoryCell(Box::new(
                        history_cell::new_info_event(
                            format!(
                                "Added HCode provider hcode:{} ({}) with {} models from {}.",
                                result.provider_id,
                                result.provider_name,
                                result.model_count,
                                result.discovery_source
                            ),
                            Some("Run /model to switch to the new model.".to_string()),
                        ),
                    )));
                    tx.send(AppEvent::CodexOp(AppCommand::reload_user_config()));
                }
                Err(err) => {
                    tx.send(AppEvent::InsertHistoryCell(Box::new(
                        history_cell::new_error_event(format!(
                            "Failed to add HCode provider: {err:#}"
                        )),
                    )));
                }
            }
        });
    }
}

fn add_hcode_provider(
    codex_home: PathBuf,
    request: HcodeProviderAddRequest,
) -> anyhow::Result<HcodeProviderAddResult> {
    let template = built_in_provider_templates()
        .into_iter()
        .find(|provider| provider.id == request.provider_id)
        .ok_or_else(|| anyhow::anyhow!("unknown HCode provider `{}`", request.provider_id))?;
    let provider_name = request
        .provider_name
        .clone()
        .unwrap_or_else(|| template.name.clone());
    let base_url = request
        .base_url
        .clone()
        .or_else(|| template.base_url.clone());
    let fallback_model = template
        .default_model
        .as_deref()
        .or_else(|| template.models.first().map(|model| model.id.as_str()))
        .unwrap_or("hcode-coder-1m");
    let template_models = template_model_ids(&template, fallback_model);

    if let Some(api_key) = request.api_key.as_deref()
        && template.env_key.is_some()
    {
        DefaultKeyringStore
            .save(
                HCODE_KEYRING_SERVICE,
                &hcode_provider_account(&template.id),
                api_key,
            )
            .map_err(|err| anyhow::anyhow!("failed to save HCode provider API key: {err}"))?;
    }

    let (model_ids, discovery_source) = match (base_url.as_deref(), request.api_key.as_deref()) {
        (Some(base_url), Some(api_key)) => match discover_openai_compatible_models(
            base_url,
            api_key,
            request.user_agent.as_deref(),
        ) {
            Ok(result) => (
                merge_model_ids(
                    template_models,
                    result
                        .models
                        .into_iter()
                        .map(|model| normalize_discovered_model_id(&template.id, &model)),
                ),
                result.endpoint,
            ),
            Err(err) => (
                template_models,
                format!("built-in fallback; /models failed: {err}"),
            ),
        },
        _ => (template_models, "built-in defaults".to_string()),
    };

    let provider_profile = HcodeProviderProfile {
        id: template.id.clone(),
        name: provider_name.clone(),
        kind: template.kind,
        category: template.category,
        access_method: template.access_method,
        base_url,
        env_key: template.env_key.clone(),
        secret_ref: None,
        default_model: model_ids
            .first()
            .cloned()
            .or_else(|| template.default_model.clone()),
        default_context_window: template.default_context_window,
        context_quota: template.context_quota,
        user_agent: request.user_agent.clone(),
        priority: template.priority,
        models: provider_models_from_ids(&template, &model_ids),
        capabilities: template.capabilities.clone(),
        usage_notes: template.usage_notes.clone(),
        api_key: None,
        bearer_token: None,
        experimental_bearer_token: None,
    };

    let hcode_dir = codex_home.join(HCODE_PROVIDER_CONFIG_DIR);
    fs::create_dir_all(&hcode_dir)
        .map_err(|err| anyhow::anyhow!("failed to create {}: {err}", hcode_dir.display()))?;
    let provider_path = hcode_dir.join(HCODE_PROVIDER_CONFIG_FILE);
    let mut provider_config = read_or_default_provider_config(&provider_path)?;
    upsert_provider_profile(&mut provider_config.providers, provider_profile);
    fs::write(
        &provider_path,
        toml::to_string(&provider_config)
            .map_err(|err| anyhow::anyhow!("failed to serialize HCode provider config: {err}"))?,
    )
    .map_err(|err| anyhow::anyhow!("failed to write {}: {err}", provider_path.display()))?;

    let runtime_path = codex_home.join(HCODE_RUNTIME_CONFIG_FILE);
    let active = existing_runtime_selection(&runtime_path).unwrap_or_else(|| RuntimeSelection {
        provider_id: template.id.clone(),
        model: model_ids
            .first()
            .cloned()
            .unwrap_or_else(|| fallback_model.to_string()),
    });
    fs::write(
        &runtime_path,
        render_hcode_runtime_config(&provider_config, &active)?,
    )
    .map_err(|err| anyhow::anyhow!("failed to write {}: {err}", runtime_path.display()))?;

    Ok(HcodeProviderAddResult {
        provider_id: template.id,
        provider_name,
        model_count: model_ids.len(),
        discovery_source,
    })
}

fn read_or_default_provider_config(path: &Path) -> anyhow::Result<HcodeProviderConfig> {
    if !path.is_file() {
        return Ok(HcodeProviderConfig::default());
    }
    let raw = fs::read_to_string(path)
        .map_err(|err| anyhow::anyhow!("failed to read {}: {err}", path.display()))?;
    parse_provider_config_toml(&raw)
        .map_err(|err| anyhow::anyhow!("failed to parse {}: {err}", path.display()))
}

fn upsert_provider_profile(
    providers: &mut Vec<HcodeProviderProfile>,
    provider_profile: HcodeProviderProfile,
) {
    if let Some(existing) = providers
        .iter_mut()
        .find(|profile| profile.id == provider_profile.id)
    {
        *existing = provider_profile;
    } else {
        providers.push(provider_profile);
    }
}

fn render_hcode_runtime_config(
    provider_config: &HcodeProviderConfig,
    active: &RuntimeSelection,
) -> anyhow::Result<String> {
    let mut model_providers = BTreeMap::new();
    for provider in &provider_config.providers {
        let http_headers = provider.user_agent.as_ref().and_then(|user_agent| {
            let user_agent = user_agent.trim();
            (!user_agent.is_empty())
                .then(|| BTreeMap::from([("User-Agent".to_string(), user_agent.to_string())]))
        });
        model_providers.insert(
            hcode_provider_runtime_id(&provider.id),
            HcodeRuntimeProviderToml {
                name: provider.name.clone(),
                base_url: provider.base_url.clone(),
                env_key: provider.env_key.clone(),
                wire_api: HCODE_RUNTIME_WIRE_API.to_string(),
                requires_openai_auth: false,
                http_headers,
            },
        );
    }
    toml::to_string(&HcodeRuntimeConfigToml {
        model_provider: hcode_provider_runtime_id(&active.provider_id),
        model: active.model.clone(),
        model_providers,
    })
    .map_err(|err| anyhow::anyhow!("failed to serialize HCode runtime config: {err}"))
}

fn existing_runtime_selection(path: &Path) -> Option<RuntimeSelection> {
    let raw = fs::read_to_string(path).ok()?;
    Some(RuntimeSelection {
        provider_id: parse_runtime_model_provider(&raw)?,
        model: parse_runtime_model(&raw)?,
    })
}

fn parse_runtime_model_provider(raw: &str) -> Option<String> {
    raw.lines().find_map(|line| {
        let line = line.trim();
        if !line.starts_with("model_provider") {
            return None;
        }
        let (_, value) = line.split_once('=')?;
        value
            .trim()
            .trim_matches('"')
            .strip_prefix(HCODE_PROVIDER_PREFIX)
            .map(ToOwned::to_owned)
    })
}

fn parse_runtime_model(raw: &str) -> Option<String> {
    raw.lines().find_map(|line| {
        let line = line.trim();
        if !line.starts_with("model") || line.starts_with("model_provider") {
            return None;
        }
        let (_, value) = line.split_once('=')?;
        Some(value.trim().trim_matches('"').to_string())
    })
}

fn provider_models_from_ids(
    template: &HcodeProviderProfile,
    model_ids: &[String],
) -> Vec<HcodeProviderModelProfile> {
    model_ids
        .iter()
        .map(|model_id| {
            let template_model = template.models.iter().find(|model| model.id == *model_id);
            HcodeProviderModelProfile {
                id: model_id.clone(),
                name: template_model
                    .and_then(|model| model.name.clone())
                    .or_else(|| Some(model_id.clone())),
                context_window: template_model
                    .and_then(|model| model.context_window)
                    .or(template.default_context_window),
                context_quota: template_model
                    .and_then(|model| model.context_quota)
                    .or(template.context_quota),
                capabilities: template_model
                    .map(|model| model.capabilities.clone())
                    .unwrap_or_default(),
            }
        })
        .collect()
}

fn template_model_ids(template: &HcodeProviderProfile, fallback_model: &str) -> Vec<String> {
    let models = unique_models(template.models.iter().map(|model| model.id.clone()));
    if models.is_empty() {
        vec![fallback_model.to_string()]
    } else {
        models
    }
}

#[derive(Debug)]
struct ModelDiscoveryResult {
    models: Vec<String>,
    endpoint: String,
}

fn discover_openai_compatible_models(
    base_url: &str,
    api_key: &str,
    user_agent: Option<&str>,
) -> anyhow::Result<ModelDiscoveryResult> {
    let endpoint = models_endpoint(base_url);
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(
            HCODE_MODEL_DISCOVERY_TIMEOUT_SECS,
        ))
        .build()
        .map_err(|err| anyhow::anyhow!("failed to build model discovery HTTP client: {err}"))?;
    let mut request = client.get(&endpoint).bearer_auth(api_key);
    if let Some(user_agent) = user_agent
        && !user_agent.trim().is_empty()
    {
        request = request.header(reqwest::header::USER_AGENT, user_agent);
    }
    let response = request
        .send()
        .map_err(|err| anyhow::anyhow!("failed to request {endpoint}: {err}"))?
        .error_for_status()
        .map_err(|err| {
            anyhow::anyhow!("model discovery request to {endpoint} returned an error: {err}")
        })?;
    let payload = response.json::<ModelListResponse>().map_err(|err| {
        anyhow::anyhow!("failed to parse model discovery response from {endpoint}: {err}")
    })?;
    let models = unique_models(payload.data.into_iter().map(|item| item.id));
    if models.is_empty() {
        anyhow::bail!("{endpoint} returned no model ids");
    }
    Ok(ModelDiscoveryResult { models, endpoint })
}

fn models_endpoint(base_url: &str) -> String {
    let trimmed = base_url.trim_end_matches('/');
    if trimmed.ends_with("/models") {
        trimmed.to_string()
    } else {
        format!("{trimmed}/models")
    }
}

fn unique_models<I>(models: I) -> Vec<String>
where
    I: IntoIterator<Item = String>,
{
    let mut unique = Vec::new();
    for model in models {
        let trimmed = model.trim();
        if trimmed.is_empty() || unique.iter().any(|existing| existing == trimmed) {
            continue;
        }
        unique.push(trimmed.to_string());
    }
    unique
}

fn merge_model_ids<I>(mut models: Vec<String>, extra_models: I) -> Vec<String>
where
    I: IntoIterator<Item = String>,
{
    for model in extra_models {
        let trimmed = model.trim();
        if trimmed.is_empty() || models.iter().any(|existing| existing == trimmed) {
            continue;
        }
        models.push(trimmed.to_string());
    }
    models
}

fn normalize_discovered_model_id(provider_id: &str, model: &str) -> String {
    if provider_id == "deepseek" {
        match model.trim() {
            "deepseek-chat" => return "deepseek-v4-pro".to_string(),
            "deepseek-reasoner" => return "deepseek-v4-flash".to_string(),
            _ => {}
        }
    }
    model.to_string()
}

fn hcode_provider_account(profile_id: &str) -> String {
    format!("provider:{profile_id}")
}

fn hcode_provider_runtime_id(provider_id: &str) -> String {
    format!("{HCODE_PROVIDER_PREFIX}{provider_id}")
}

#[derive(Debug, PartialEq, Eq)]
struct CustomRelaySettings {
    provider_name: Option<String>,
    base_url: String,
    user_agent: Option<String>,
}

fn parse_custom_relay_settings(raw: &str) -> Result<CustomRelaySettings, String> {
    let mut provider_name = None;
    let mut base_url = None;
    let mut user_agent = None;
    let mut unlabeled = Vec::new();

    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Some((key, value)) = trimmed.split_once(':') else {
            unlabeled.push(trimmed.to_string());
            continue;
        };
        let value = value.trim();
        match key.trim().to_ascii_lowercase().as_str() {
            "name" | "名称" => {
                provider_name = (!value.is_empty()).then(|| value.to_string());
            }
            "base url" | "baseurl" | "base_url" => {
                base_url = (!value.is_empty()).then(|| value.to_string());
            }
            "user-agent" | "user agent" | "user_agent" => {
                user_agent = (!value.is_empty()).then(|| value.to_string());
            }
            _ => {}
        }
    }

    if base_url.is_none()
        && let Some(value) = unlabeled.first()
    {
        base_url = Some(value.clone());
    }

    let base_url = base_url.ok_or_else(|| "Base URL is required for custom relay.".to_string())?;
    if !base_url.starts_with("http://") && !base_url.starts_with("https://") {
        return Err("Base URL must start with http:// or https://.".to_string());
    }

    Ok(CustomRelaySettings {
        provider_name,
        base_url,
        user_agent,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn custom_relay_settings_parse_labeled_lines() {
        assert_eq!(
            parse_custom_relay_settings(
                "Name: Team Relay\nBase URL: https://relay.example.test/v1\nUser-Agent: HCode/1.0"
            )
            .unwrap(),
            CustomRelaySettings {
                provider_name: Some("Team Relay".to_string()),
                base_url: "https://relay.example.test/v1".to_string(),
                user_agent: Some("HCode/1.0".to_string()),
            }
        );
    }

    #[test]
    fn custom_relay_settings_requires_url() {
        assert!(parse_custom_relay_settings("Name: Team Relay").is_err());
    }
}
