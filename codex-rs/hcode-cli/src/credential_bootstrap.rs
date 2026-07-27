use std::env;
use std::fs;
use std::path::{Path, PathBuf};

use anyhow::Context;
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderProfile;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_secrets::SecretRef;
use codex_keyring_store::DefaultKeyringStore;
use codex_keyring_store::KeyringStore;
use codex_secrets::SecretName;
use codex_secrets::SecretScope;
use codex_secrets::SecretsBackendKind;
use codex_secrets::SecretsManager;

const HCODE_KEYRING_SERVICE: &str = "hcode-provider-api-key";
const HCODE_PROVIDER_PREFIX: &str = "hcode:";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum CredentialSource {
    ManagedSecret,
    LegacyKeyring,
    Environment,
}

struct ResolvedProviderCredential {
    env_key: String,
    value: String,
    source: CredentialSource,
}

/// Resolves the active Provider before the CLI child or app-server starts.
/// Managed secrets written by the desktop UI are authoritative; the legacy
/// keyring and process environment remain compatibility fallbacks.
pub(crate) fn apply_active_provider_credential(require_credential: bool) -> anyhow::Result<()> {
    let Some(home) = resolve_hcode_home() else {
        return Ok(());
    };
    apply_with_store(
        &home,
        require_credential,
        &DefaultKeyringStore,
        |key| env::var(key).ok(),
    )
}

fn apply_with_store(
    home: &Path,
    require_credential: bool,
    keyring: &dyn KeyringStore,
    env_lookup: impl Fn(&str) -> Option<String>,
) -> anyhow::Result<()> {
    let runtime_path = home.join("config.toml");
    let provider_path = home.join("hcode").join("providers.toml");
    if !runtime_path.is_file() || !provider_path.is_file() {
        return Ok(());
    }

    let runtime_raw = fs::read_to_string(&runtime_path)
        .with_context(|| format!("failed to read {}", runtime_path.display()))?;
    let Some(active_id) = parse_active_provider_id(&runtime_raw) else {
        return Ok(());
    };

    let provider_raw = fs::read_to_string(&provider_path)
        .with_context(|| format!("failed to read {}", provider_path.display()))?;
    let mut config = parse_provider_config_toml(&provider_raw)
        .with_context(|| format!("failed to parse {}", provider_path.display()))?;
    let Some(index) = config.providers.iter().position(|item| item.id == active_id) else {
        return Ok(());
    };

    let resolved = resolve_credential(home, &config.providers[index], keyring, &env_lookup)?;
    let Some(resolved) = resolved else {
        let profile = &config.providers[index];
        if require_credential && declares_credential(profile) {
            anyhow::bail!(
                "HCode provider `{}` has no usable API key. Save it again in Settings > Model & Provider, or configure `{}` in this terminal.",
                profile.id,
                profile
                    .env_key
                    .as_deref()
                    .filter(|value| !value.trim().is_empty())
                    .unwrap_or("the provider environment variable")
            );
        }
        return Ok(());
    };

    let missing_env_key = config.providers[index]
        .env_key
        .as_deref()
        .map_or(true, |value| value.trim().is_empty());
    if missing_env_key {
        config.providers[index].env_key = Some(resolved.env_key.clone());
        persist_provider_config(&provider_path, &config)?;
    }

    // SAFETY: called from main before Tokio or any worker threads are created.
    unsafe {
        env::set_var(&resolved.env_key, resolved.value.trim());
    }
    let _ = resolved.source;
    Ok(())
}

fn resolve_credential(
    home: &Path,
    profile: &HcodeProviderProfile,
    keyring: &dyn KeyringStore,
    env_lookup: &impl Fn(&str) -> Option<String>,
) -> anyhow::Result<Option<ResolvedProviderCredential>> {
    let env_key = profile
        .env_key
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(ToOwned::to_owned)
        .unwrap_or_else(|| generated_env_key(&profile.id));

    let mut refs = profile
        .secret_ref
        .as_deref()
        .and_then(parse_managed_ref)
        .into_iter()
        .collect::<Vec<_>>();
    let conventional = SecretRef {
        namespace: "hcode".to_owned(),
        key: profile.id.clone(),
    };
    if !refs.contains(&conventional) {
        refs.push(conventional);
    }

    let mut managed_secret_error = None;
    for secret_ref in refs {
        match load_managed_secret(home, &secret_ref) {
            Ok(Some(value)) => {
                return Ok(Some(ResolvedProviderCredential {
                    env_key,
                    value,
                    source: CredentialSource::ManagedSecret,
                }));
            }
            Ok(None) => {}
            Err(error) => managed_secret_error = Some(error),
        }
    }

    if let Some(value) = keyring
        .load(HCODE_KEYRING_SERVICE, &format!("provider:{}", profile.id))
        .map_err(|err| anyhow::anyhow!("failed to load legacy HCode provider key: {err}"))?
        .and_then(non_empty)
    {
        return Ok(Some(ResolvedProviderCredential {
            env_key,
            value,
            source: CredentialSource::LegacyKeyring,
        }));
    }

    let mut candidates = profile
        .secret_ref
        .as_deref()
        .and_then(|value| value.trim().strip_prefix("env:"))
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(ToOwned::to_owned)
        .into_iter()
        .collect::<Vec<_>>();
    if let Some(configured) = profile
        .env_key
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        if !candidates.iter().any(|candidate| candidate == configured) {
            candidates.push(configured.to_owned());
        }
    }

    for candidate in candidates {
        if let Some(value) = env_lookup(&candidate).and_then(non_empty) {
            return Ok(Some(ResolvedProviderCredential {
                env_key,
                value,
                source: CredentialSource::Environment,
            }));
        }
    }

    if let Some(error) = managed_secret_error {
        return Err(error.context(
            "managed HCode secret is unavailable and no legacy keyring or environment fallback was found",
        ));
    }
    Ok(None)
}

fn load_managed_secret(home: &Path, secret_ref: &SecretRef) -> anyhow::Result<Option<String>> {
    let manager = SecretsManager::new(home.to_path_buf(), SecretsBackendKind::Local);
    manager
        .get(
            &SecretScope::Global,
            &managed_name(&secret_ref.namespace, &secret_ref.key)?,
        )
        .map_err(|err| anyhow::anyhow!("failed to read HCode managed secret: {err}"))
        .map(|value| value.and_then(non_empty))
}

fn managed_name(namespace: &str, key: &str) -> anyhow::Result<SecretName> {
    let encoded = format!(
        "HCODE_{}__{}",
        encode_name_part(namespace)?,
        encode_name_part(key)?
    );
    SecretName::new(&encoded).map_err(|err| anyhow::anyhow!("invalid managed secret name: {err}"))
}

fn encode_name_part(raw: &str) -> anyhow::Result<String> {
    let raw = raw.trim();
    if raw.is_empty() {
        anyhow::bail!("secret namespace/key must not be empty");
    }
    let mut encoded = String::new();
    for byte in raw.bytes() {
        match byte {
            b'A'..=b'Z' | b'0'..=b'9' | b'_' => encoded.push(byte as char),
            b'a'..=b'z' => encoded.push((byte as char).to_ascii_uppercase()),
            _ => encoded.push_str(&format!("_X{byte:02X}")),
        }
    }
    Ok(encoded)
}

fn parse_managed_ref(raw: &str) -> Option<SecretRef> {
    SecretRef::parse(raw).ok().or_else(|| {
        let (namespace, key) = raw.trim().split_once('/')?;
        let namespace = namespace.trim();
        let key = key.trim();
        (!namespace.is_empty() && !key.is_empty()).then(|| SecretRef {
            namespace: namespace.to_owned(),
            key: key.to_owned(),
        })
    })
}

fn parse_active_provider_id(runtime_toml: &str) -> Option<String> {
    let value = runtime_toml.parse::<toml::Value>().ok()?;
    let provider = value.get("model_provider")?.as_str()?.trim();
    let provider = provider
        .strip_prefix(HCODE_PROVIDER_PREFIX)
        .unwrap_or(provider)
        .trim();
    (!provider.is_empty()).then(|| provider.to_owned())
}

fn persist_provider_config(path: &Path, config: &HcodeProviderConfig) -> anyhow::Result<()> {
    fs::write(
        path,
        toml::to_string(config).context("failed to serialize HCode provider config")?,
    )
    .with_context(|| format!("failed to write {}", path.display()))
}

fn declares_credential(profile: &HcodeProviderProfile) -> bool {
    profile
        .env_key
        .as_deref()
        .is_some_and(|value| !value.trim().is_empty())
        || profile
            .secret_ref
            .as_deref()
            .is_some_and(|value| !value.trim().is_empty())
}

fn generated_env_key(provider_id: &str) -> String {
    let id = provider_id
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() {
                character.to_ascii_uppercase()
            } else {
                '_'
            }
        })
        .collect::<String>();
    format!("HCODE_{id}_API_KEY")
}

fn non_empty(value: String) -> Option<String> {
    let value = value.trim();
    (!value.is_empty()).then(|| value.to_owned())
}

fn resolve_hcode_home() -> Option<PathBuf> {
    env::var_os("HCODE_HOME").map(PathBuf::from).or_else(|| {
        env::var_os("USERPROFILE")
            .or_else(|| env::var_os("HOME"))
            .map(PathBuf::from)
            .map(|home| home.join(".hcode"))
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use codex_keyring_store::tests::MockKeyringStore;

    fn fixture(home: &Path, active: &str, providers: &str) -> anyhow::Result<()> {
        fs::create_dir_all(home.join("hcode"))?;
        fs::write(
            home.join("config.toml"),
            format!("model_provider = \"hcode:{active}\"\nmodel = \"test-model\"\n"),
        )?;
        fs::write(home.join("hcode").join("providers.toml"), providers)?;
        Ok(())
    }

    #[test]
    fn managed_secret_overrides_legacy_key_and_environment() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let home = temp.path().join(".hcode");
        fixture(
            &home,
            "deepseek",
            r#"
[[providers]]
id = "old-provider"
name = "Old"
kind = "openAiCompatible"
env_key = "DEEPSEEK_API_KEY"

[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
env_key = "DEEPSEEK_API_KEY"
default_model = "deepseek-v4-pro"
"#,
        )?;
        SecretsManager::new(home.clone(), SecretsBackendKind::Local).set(
            &SecretScope::Global,
            &managed_name("hcode", "deepseek")?,
            "  sk-current-managed  ",
        )?;
        let keyring = MockKeyringStore::default();
        keyring.save(
            HCODE_KEYRING_SERVICE,
            "provider:deepseek",
            "sk-obsolete-keyring",
        )?;

        let config = parse_provider_config_toml(&fs::read_to_string(
            home.join("hcode").join("providers.toml"),
        )?)?;
        let profile = config
            .providers
            .iter()
            .find(|item| item.id == "deepseek")
            .unwrap();
        let resolved = resolve_credential(&home, profile, &keyring, &|_| {
            Some("sk-obsolete-environment".to_owned())
        })?
        .unwrap();

        assert_eq!(resolved.env_key, "DEEPSEEK_API_KEY");
        assert_eq!(resolved.value, "sk-current-managed");
        assert_eq!(resolved.source, CredentialSource::ManagedSecret);
        Ok(())
    }

    #[test]
    fn only_active_provider_legacy_key_is_selected_for_shared_env() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let home = temp.path().join(".hcode");
        fixture(
            &home,
            "second",
            r#"
[[providers]]
id = "first"
name = "First"
kind = "openAiCompatible"
env_key = "SHARED_API_KEY"

[[providers]]
id = "second"
name = "Second"
kind = "openAiCompatible"
env_key = "SHARED_API_KEY"
"#,
        )?;
        let keyring = MockKeyringStore::default();
        keyring.save(HCODE_KEYRING_SERVICE, "provider:first", "sk-first")?;
        keyring.save(HCODE_KEYRING_SERVICE, "provider:second", "sk-second")?;
        let config = parse_provider_config_toml(&fs::read_to_string(
            home.join("hcode").join("providers.toml"),
        )?)?;
        let profile = config
            .providers
            .iter()
            .find(|item| item.id == "second")
            .unwrap();
        let resolved = resolve_credential(&home, profile, &keyring, &|_| None)?.unwrap();

        assert_eq!(resolved.value, "sk-second");
        assert_eq!(resolved.source, CredentialSource::LegacyKeyring);
        Ok(())
    }

    #[test]
    fn provider_without_env_key_gets_stable_name() {
        assert_eq!(
            generated_env_key("team/deep-seek"),
            "HCODE_TEAM_DEEP_SEEK_API_KEY"
        );
    }

    #[test]
    fn active_provider_parser_accepts_hcode_prefix() {
        assert_eq!(
            parse_active_provider_id("model_provider = \"hcode:deepseek\"\n"),
            Some("deepseek".to_owned())
        );
    }
}
