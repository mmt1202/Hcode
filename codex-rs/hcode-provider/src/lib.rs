//! HCode model provider configuration and task strategy models.

mod config;
mod defaults;
mod render;
mod strategy;

pub use config::HcodeModelCapability;
pub use config::HcodeProviderAccessMethod;
pub use config::HcodeProviderCatalog;
pub use config::HcodeProviderCategory;
pub use config::HcodeProviderConfig;
pub use config::HcodeProviderKind;
pub use config::HcodeProviderModelProfile;
pub use config::HcodeProviderProfile;
pub use config::HcodeProviderTask;
pub use config::HcodeProviderValidationIssue;
pub use config::HcodeProviderValidationReport;
pub use config::HcodeTaskStrategyConfig;
pub use config::capability_label;
pub use config::parse_provider_config_toml;
pub use config::provider_access_method_label;
pub use config::provider_category_label;
pub use config::provider_kind_label;
pub use config::task_label;
pub use config::validate_provider_config;
pub use defaults::built_in_provider_catalog;
pub use defaults::built_in_provider_templates;
pub use render::render_provider_catalog;
pub use strategy::HcodeProviderRecommendation;
pub use strategy::HcodeProviderRecommendationReport;
pub use strategy::HcodeProviderRecommender;

#[cfg(test)]
#[path = "provider_tests.rs"]
mod tests;
