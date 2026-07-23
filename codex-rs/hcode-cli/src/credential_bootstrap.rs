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

/// Makes the active HCode Provider credential available before either the CLI
/// client or the in-process app-server starts.
///
/// HCode's settings UI stores Provider keys in the managed local secret store,
/// while older CLI builds stored them in a dedicated OS keyring entry. This
/// bootstrapper deliberately prefers the managed value so an obsolete process
/// environment variable or legacy keyring entry cannot keep overriding the key
/// the user most recently saved in Settings.
pub(crate) fn apply_active_provider_credential(require_credential: bool) -> anyhow::Result<()> {
    let Some(hcode_home) = resolve_hcode_home() else {
        return Ok(());
    };
    apply_active_provider_credential_with_store(
        &hcode_home,
        require_credential,
        &DefaultKeyringStore,
        |key| env::var(key).ok(),
    )
}

fn apply_active_provider_credential_with_store(
    hcode_home: &Path,
    require_credential: bool,
    keyring: &dyn KeyringStore,
    env_lookup: impl Fn(&str) -> Option<String>,
) -> anyhow::Result<()> {
    let runtime_path = hcode_home.join("config.toml");
    let provider_path = hcode_home.join("hcode").join("providers.toml");
    if !runtime_path.is_file() || !provider_path.is_file() {
        return Ok(());
    }

    let runtime_raw = fs::read_to_string(&runtime_path)
        .with_context(|| format!("failed to read HCode runtime config {}", runtime_path.display()))?;
    let Some(active_provider_id) = parse_active_provider_id(&runtime_raw) else {
        return Ok(());
    };

    let provider_raw = fs::read_to_string(&provider_path)
        .with_context(|| format!("failed to read HCode provider config {}", provider_path.display()))?;
    let mut provider_config = parse_provider_config_toml(&provider_raw)
        .with_context(|| format!("failed to parse HCode provider config {}", provider_path.display()))?;
    let Some(profile_index) = provider_config
        .providers
        .iter()
        .position(|profile| profile.id == active_provider_id)
    else {
        return Ok(());
    };

    let resolved = resolve_active_provider_credential(
        hcode_home,
        &provider_config.providers[profile_index],
        keyring,
        &env_lookup,
    )?;

    let Some(resolved) = resolved else {
        let profile = &provider_config.providers[profile_index];
        if require_credential && provider_declares_credential(profile) {
            anyhow::bail!(
                "HCode provider `{}` has no usable API key. Open HCode Settings > Model & Provider and save the key again, or configure `{}` in the current terminal.",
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

    if provider_config.providers[profile_index]
        .env_key
        .as_deref()
        .is_none_or(|value| value.trim().is_empty())
    {
        provider_config.providers[profile_index].env_key = Some(resolved.env_key.clone());
        persist_provider_config(&provider_path, &provider_config)?;
    }

    // SAFETY: main calls this before creating the Tokio runtime or any worker
    // threads. The value is never printed and only the active provider's env
    // key is changed.
    unsafe {
        env::set_var(&resolved.env_key, resolved.value.trim());
    }

    // Keep the source observable to tests and debuggers without exposing the
    // secret itself. This is intentionally not logged in normal operation.
    let _ = resolved.source;
    Ok(())
}

fn resolve_active_provider_credential(
    hcode_home: &Path,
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
        .unwrap_or_else(|| generated_provider_env_key(&profile.id));

    let mut managed_refs = Vec::new();
    if let Some(secret_ref) = profile
        .secret_ref
        .as_deref()
        .and_then(parse_managed_secret_ref)
    {
        managed_refs.push(secret_ref);
    }
    let conventional_ref = SecretRef {
        namespace: "hcode".to_owned(),
        key: profile.id.clone(),
    };
    if !managed_refs.contains(&conventional_ref) {
        managed_refs.push(conventional_ref);
    }

    for secret_ref in managed_refs {
        if let Some(value) = load_managed_secret(hcode_home, &secret_ref)? {
            return Ok(Some(ResolvedProviderCredential {
                env_key,
                value,
                source: CredentialSource::ManagedSecret,
            }));
        }
    }

    if let Some(value) = keyring
        .load(
            HCODE_KEYRING_SERVICE,
            &format!("provider:{}", profile.id),
        )
        .map_err(|err| anyhow::anyhow!("failed to load legacy HCode provider key: {err}"))?
        .and_then(non_empty_secret)
    {
        return Ok(Some(ResolvedProviderCredential {
            env_key,
            value,
            source: CredentialSource::LegacyKeyring,
        }));
    }

    let mut env_candidates = Vec::new();
    if let Some(explicit) = profile
        .secret_ref
        .as_deref()
        .and_then(|value| value.trim().strip_prefix("env:"))
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        env_candidates.push(explicit.to_owned());
    }
    if let Some(configured) = profile
        .env_key
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        && !env_candidates.iter().any(|candidate| candidate == configured)
    {
        env_candidates.push(configured.to_owned());
    }

    for candidate in env_candidates {
        if let Some(value) = env_lookup(&candidate).and_then(non_empty_secret) {
            return Ok(Some(ResolvedProviderCredential {
                env_key,
                value,
                source: CredentialSource::Environment,
            }));
        }
    }

    Ok(None)
}

fn load_managed_secret(
    hcode_home: &Path,
    secret_ref: &SecretRef,
) -> anyhow::Result<Option<String>> {
    let name = managed_secret_name(&secret_ref.namespace, &secret_ref.key)?;
    let manager = SecretsManager::new(hcode_home.to_path_buf(), SecretsBackendKind::Local);
    manager
        .get(&SecretScope::Global, &name)
        .map_err(|err| anyhow::anyhow!("failed to read HCode managed secret: {err}"))
        .map(|value| value.and_then(non_empty_secret))
}

fn managed_secret_name(namespace: &str, key: &str) -> anyhow::Result<SecretName> {
    let encoded = format!(
        "HCODE_{}__{}",
        encode_secret_name_part(namespace)?,
        encode_secret_name_part(key)?
    );
    SecretName::new(&encoded).map_err(|err| anyhow::anyhow!("invalid managed secret name: {err}"))
}

fn encode_secret_name_part(raw: &str) -> anyhow::Result<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        anyhow::bail!("secret namespace/key must not be empty");
    }
    let mut encoded = String::new();
    for byte in trimmed.bytes() {
        match byte {
            b'A'..=b'Z' | b'0'..=b'9' | b'_' => encoded.push(byte as char),
            b'a'..=b'z' => encoded.push((byte as char).to_ascii_uppercase()),
            _ => encoded.push_str(&format!("_X{byte:02X}")),
        }
    }
    Ok(encoded)
}

fn parse_managed_secret_ref(raw: &str) -> Option<SecretRef> {
    SecretRef::parse(raw).ok().or_else(|| {
        let (namespace, key) = raw.trim().split_once('/')?;
        let namespace = namespace.trim();
        let key = key.trim();
        if namespace.is_empty() || key.is_empty() {
            return None;
        }
        Some(SecretRef {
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
    let rendered = toml::to_string(config).context("failed to serialize HCode provider config")?;
    fs::write(path, rendered)
        .with_context(|| format!("failed to write HCode provider config {}", path.display()))
}

fn provider_declares_credential(profile: &HcodeProviderProfile) -> bool {
    profile
        .env_key
        .as_deref()
        .is_some_and(|value| !value.trim().is_empty())
        || profile
            .secret_ref
            .as_deref()
            .is_some_and(|value| !value.trim().is_empty())
}

fn generated_provider_env_key(provider_id: &str) -> String {
    let normalized = provider_id
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() {
                character.to_ascii_uppercase()
            } else {
                '_'
            }
        })
        .collect::<String>();
    format!("HCODE_{normalized}_API_KEY")
}

fn non_empty_secret(value: String) -> Option<String> {
    let trimmed = value.trim();
    (!trimmed.is_empty()).then(|| trimmed.to_owned())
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

    fn write_provider_fixture(
        home: &Path,
        active_provider: &str,
        provider_toml: &str,
    ) -> anyhow::Result<()> {
        fs::create_dir_all(home.join("hcode"))?;
        fs::write(
            home.join("config.toml"),
            format!("model_provider = \"hcode:{active_provider}\"\nmodel = \"test-model\"\n"),
        )?;
        fs::write(home.join("hcode").join("providers.toml"), provider_toml)?;
        Ok(())
    }

    #[test]
    fn managed_setting_secret_overrides_legacy_key_and_environment() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let home = temp.path().join(".hcode");
        write_provider_fixture(
            &home,
            "deepseek",
            r#"
[[providers]]
id = "old-provider"
name = "Old"
kind = "custom"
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

        let manager = SecretsManager::new(home.clone(), SecretsBackendKind::Local);
        manager.set(
            &SecretScope::Global,
            &managed_secret_name("hcode", "deepseek")?,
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
            .find(|profile| profile.id == "deepseek")
            .unwrap();
        let resolved = resolve_active_provider_credential(&home, profile, &keyring, &|_| {
            Some("sk-obsolete-environment".to_owned())
        })?
        .unwrap();

        assert_eq!(resolved.env_key, "DEEPSEEK_API_KEY");
        assert_eq!(resolved.value, "sk-current-managed");
        assert_eq!(resolved.source, CredentialSource::ManagedSecret);
        Ok(())
    }

    #[test]
    fn active_provider_uses_its_own_legacy_key_when_env_names_are_shared() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let home = temp.path().join(".hcode");
        write_provider_fixture(
            &home,
            "second",
            r#"
[[providers]]
id = "first"
name = "First"
kind = "custom"
env_key = "SHARED_API_KEY"

[[providers]]
id = "second"
name = "Second"
kind = "custom"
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
            .find(|profile| profile.id == "second")
            .unwrap();
        let resolved = resolve_active_provider_credential(&home, profile, &keyring, &|_| None)?
            .unwrap();

        assert_eq!(resolved.value, "sk-second");
        assert_eq!(resolved.source, CredentialSource::LegacyKeyring);
        Ok(())
    }

    #[test]
    fn provider_without_env_key_gets_stable_hcode_env_name() {
        assert_eq!(
            generated_provider_env_key("team/deep-seek"),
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
