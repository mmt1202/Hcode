use std::collections::HashMap;
use std::path::Path;

use codex_core::config::ConfigOverrides;
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderProfile;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_provider::validate_provider_config;
use codex_keyring_store::DefaultKeyringStore;
use codex_keyring_store::KeyringStore;
use serde_json::Value as JsonValue;
use serde_json::json;

use super::JSONRPCErrorError;
use super::hcode_secrets_processor::resolve_hcode_secret_ref;
use super::invalid_request;

const HCODE_PROVIDER_PREFIX: &str = "hcode:";
const HCODE_KEYRING_SERVICE: &str = "hcode-provider-api-key";

pub(crate) async fn apply_hcode_provider_overrides(
    codex_home: &Path,
    request_overrides: &mut Option<HashMap<String, serde_json::Value>>,
    typesafe_overrides: &mut ConfigOverrides,
) -> Result<(), JSONRPCErrorError> {
    let Some(provider_name) = requested_hcode_provider_name(typesafe_overrides) else {
        return Ok(());
    };
    let Some(profile_id) = provider_name.strip_prefix(HCODE_PROVIDER_PREFIX) else {
        return Ok(());
    };
    let profile = read_hcode_provider_profile(codex_home, profile_id).await?;
    let runtime_env_key = profile
        .env_key
        .clone()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| generated_provider_env_key(&profile.id));
    let has_injected_environment_credential = std::env::var_os(&runtime_env_key)
        .is_some_and(|value| !value.is_empty());
    let secret_value = match profile.secret_ref.as_deref() {
        _ if has_injected_environment_credential => None,
        Some(secret_ref) if !secret_ref.trim().is_empty() => match resolve_hcode_secret_ref(
            codex_home,
            secret_ref,
        ) {
            Ok(value) => Some(value),
            Err(managed_secret_error) => match load_legacy_provider_secret(&profile.id)? {
                Some(value) => Some(value),
                None => return Err(managed_secret_error),
            },
        },
        Some(_) | None => None,
    };
    let mut runtime_profile = profile.clone();
    if runtime_profile.env_key.is_none() {
        runtime_profile.env_key = Some(runtime_env_key);
    }
    if secret_value.is_some() && runtime_profile.env_key.is_none() {
        runtime_profile.env_key = Some("HCODE_RUNTIME_MANAGED_SECRET".to_owned());
    }
    let mut provider_info = runtime_profile
        .to_codex_model_provider_info()
        .map_err(|message| {
            invalid_request(format!("invalid HCode provider `{profile_id}`: {message}"))
        })?;
    if let Some(secret_value) = secret_value {
        provider_info.env_key = None;
        provider_info.experimental_bearer_token = Some(secret_value);
    }
    let model = runtime_profile.default_model;
    let mut provider_json = serde_json::to_value(provider_info).map_err(|err| {
        invalid_request(format!(
            "failed to serialize HCode provider `{provider_name}`: {err}"
        ))
    })?;
    remove_null_fields(&mut provider_json);
    append_hcode_provider_override(request_overrides, provider_name, provider_json)?;
    typesafe_overrides.model_provider = Some(provider_name.to_string());
    if typesafe_overrides.model.is_none() {
        typesafe_overrides.model = model;
    }
    Ok(())
}

fn load_legacy_provider_secret(
    provider_id: &str,
) -> Result<Option<String>, JSONRPCErrorError> {
    DefaultKeyringStore
        .load(
            HCODE_KEYRING_SERVICE,
            &format!("provider:{provider_id}"),
        )
        .map_err(|err| {
            invalid_request(format!(
                "failed to load secure credential for HCode provider `{provider_id}`: {err}"
            ))
        })
        .map(|value| {
            value.and_then(|value| {
                let value = value.trim();
                (!value.is_empty()).then(|| value.to_owned())
            })
        })
}

fn generated_provider_env_key(provider_id: &str) -> String {
    let id = provider_id
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() {
                ch.to_ascii_uppercase()
            } else {
                '_'
            }
        })
        .collect::<String>();
    format!("HCODE_{id}_API_KEY")
}

fn requested_hcode_provider_name(overrides: &ConfigOverrides) -> Option<&str> {
    overrides
        .model_provider
        .as_deref()
        .filter(|provider| provider.starts_with(HCODE_PROVIDER_PREFIX))
}

async fn read_hcode_provider_profile(
    codex_home: &Path,
    profile_id: &str,
) -> Result<HcodeProviderProfile, JSONRPCErrorError> {
    if profile_id.trim().is_empty() {
        return Err(invalid_request("HCode provider id must not be empty"));
    }
    let config_path = codex_home.join("hcode").join("providers.toml");
    let config_toml = tokio::fs::read_to_string(&config_path)
        .await
        .map_err(|err| {
            if err.kind() == std::io::ErrorKind::NotFound {
                invalid_request(format!(
                    "HCode provider `{profile_id}` not found because {} does not exist",
                    config_path.display()
                ))
            } else {
                invalid_request(format!(
                    "failed to read HCode provider config {}: {err}",
                    config_path.display()
                ))
            }
        })?;
    let config: HcodeProviderConfig = parse_provider_config_toml(&config_toml).map_err(|err| {
        invalid_request(format!(
            "invalid HCode provider config {}: {err}",
            config_path.display()
        ))
    })?;
    let validation = validate_provider_config(&config);
    if !validation.is_valid() {
        let issue = validation
            .issues
            .first()
            .map(|issue| {
                format!(
                    "{}: {}",
                    issue
                        .provider_id
                        .as_deref()
                        .unwrap_or("HCode provider config"),
                    issue.message
                )
            })
            .unwrap_or_else(|| "HCode provider config is invalid".to_string());
        return Err(invalid_request(issue));
    }
    config
        .providers
        .into_iter()
        .find(|provider| provider.id == profile_id)
        .ok_or_else(|| invalid_request(format!("HCode provider `{profile_id}` not found")))
}

fn append_hcode_provider_override(
    request_overrides: &mut Option<HashMap<String, serde_json::Value>>,
    provider_name: &str,
    provider_json: JsonValue,
) -> Result<(), JSONRPCErrorError> {
    let overrides = request_overrides.get_or_insert_with(HashMap::new);
    let model_providers = overrides
        .entry("model_providers".to_string())
        .or_insert_with(|| json!({}));
    let Some(model_providers) = model_providers.as_object_mut() else {
        return Err(invalid_request(
            "config.model_providers must be an object when using HCode providers",
        ));
    };
    model_providers.insert(provider_name.to_string(), provider_json);
    Ok(())
}

fn remove_null_fields(value: &mut JsonValue) {
    match value {
        JsonValue::Object(map) => {
            map.retain(|_, value| !value.is_null());
            for value in map.values_mut() {
                remove_null_fields(value);
            }
        }
        JsonValue::Array(values) => {
            for value in values {
                remove_null_fields(value);
            }
        }
        JsonValue::Null | JsonValue::Bool(_) | JsonValue::Number(_) | JsonValue::String(_) => {}
    }
}

#[cfg(test)]
#[path = "hcode_provider_runtime_tests.rs"]
mod tests;
