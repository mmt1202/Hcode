use super::shared::v2_enum_from_core;
use codex_protocol::openai_models::InputModality;
use codex_protocol::openai_models::ModelAvailabilityNux as CoreModelAvailabilityNux;
use codex_protocol::openai_models::ReasoningEffort;
use codex_protocol::openai_models::default_input_modalities;
use codex_protocol::protocol::ModelRerouteReason as CoreModelRerouteReason;
use codex_protocol::protocol::ModelVerification as CoreModelVerification;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use serde_json::Value as JsonValue;
use std::path::PathBuf;
use ts_rs::TS;

v2_enum_from_core!(
    pub enum ModelRerouteReason from CoreModelRerouteReason {
        HighRiskCyberActivity
    }
);

v2_enum_from_core!(
    pub enum ModelVerification from CoreModelVerification {
        TrustedAccessForCyber
    }
);

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelProviderCapabilitiesReadParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelProviderCapabilitiesReadResponse {
    pub namespace_tools: bool,
    pub image_generation: bool,
    pub web_search: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderDefaultsListParams {
    /// Opaque pagination cursor returned by a previous call.
    #[ts(optional = nullable)]
    pub cursor: Option<String>,
    /// Optional page size; defaults to a reasonable server-side value.
    #[ts(optional = nullable)]
    pub limit: Option<u32>,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeProviderKind {
    OpenAiCompatible,
    DeepSeek,
    Qwen,
    ZhipuGlm,
    MoonshotKimi,
    StepFun,
    MiniMax,
    VolcengineArk,
    BaiduQianfan,
    XiaomiMimo,
    ModelScope,
    AggregatorRelay,
    AzureOpenAi,
    Local,
    EnterpriseGateway,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeProviderCategory {
    Official,
    ChinaOfficial,
    AggregatorRelay,
    ThirdParty,
    Local,
    Enterprise,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeProviderAccessMethod {
    OfficialApi,
    OpenAiCompatible,
    RelayGateway,
    AzureOpenAi,
    LocalOpenAiCompatible,
    EnterpriseGateway,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeModelCapability {
    Reasoning,
    Code,
    LongContext,
    ToolCalling,
    Vision,
    Design,
    LowCost,
    LocalExecution,
    EnterprisePolicy,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeProviderTask {
    SourceAnalysis,
    ArkTsFix,
    Documentation,
    Migration,
    LogDiagnosis,
    UiDesign,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderModelProfile {
    pub id: String,
    pub name: Option<String>,
    pub context_window: Option<u32>,
    pub context_quota: Option<u32>,
    pub capabilities: Vec<HcodeModelCapability>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderProfile {
    pub id: String,
    pub name: String,
    pub kind: HcodeProviderKind,
    pub category: Option<HcodeProviderCategory>,
    pub access_method: Option<HcodeProviderAccessMethod>,
    pub base_url: Option<String>,
    pub env_key: Option<String>,
    pub secret_ref: Option<String>,
    pub default_model: Option<String>,
    pub default_context_window: Option<u32>,
    pub context_quota: Option<u32>,
    pub user_agent: Option<String>,
    pub priority: Option<u32>,
    pub models: Vec<HcodeProviderModelProfile>,
    pub capabilities: Vec<HcodeModelCapability>,
    pub usage_notes: Vec<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderDefaultsListResponse {
    pub data: Vec<HcodeProviderProfile>,
    /// Opaque cursor to pass to the next call to continue after the last item.
    /// If None, there are no more items to return.
    pub next_cursor: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderConfigValidateParams {
    pub config_toml: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderValidationIssue {
    pub provider_id: Option<String>,
    pub field: String,
    pub message: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderConfigValidateResponse {
    pub provider_count: usize,
    pub valid: bool,
    pub issues: Vec<HcodeProviderValidationIssue>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderConfigReadParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderConfigReadResponse {
    pub exists: bool,
    pub config_toml: String,
    pub provider_count: usize,
    pub valid: bool,
    pub issues: Vec<HcodeProviderValidationIssue>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderConfigWriteParams {
    pub config_toml: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderConfigWriteResponse {
    pub provider_count: usize,
    pub valid: bool,
    pub issues: Vec<HcodeProviderValidationIssue>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderRecommendParams {
    pub task: HcodeProviderTask,
    /// Optional HCode provider TOML. When omitted, built-in provider templates are used.
    #[ts(optional = nullable)]
    pub config_toml: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderRecommendation {
    pub provider_id: String,
    pub name: String,
    pub kind: HcodeProviderKind,
    pub default_model: Option<String>,
    pub score: u32,
    pub reasons: Vec<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProviderRecommendResponse {
    pub task: HcodeProviderTask,
    pub recommendations: Vec<HcodeProviderRecommendation>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsIndexSummaryParams {
    pub index_json: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsIndexSummaryResponse {
    pub source_repository: String,
    pub source_commit: Option<String>,
    pub document_count: usize,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSearchParams {
    pub index_json: String,
    pub query: String,
    /// Optional result cap; defaults to a reasonable server-side value.
    #[ts(optional = nullable)]
    pub limit: Option<u32>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSearchResult {
    pub relative_path: String,
    pub title: String,
    pub headings: Vec<String>,
    pub snippet: String,
    pub source_url: String,
    pub score: usize,
    pub matched_terms: Vec<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSearchResponse {
    pub query: String,
    pub results: Vec<HcodeDocsSearchResult>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsLicense {
    pub identifier: String,
    pub notice: Option<String>,
    pub source_url: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSource {
    pub id: String,
    pub root: PathBuf,
    pub label: String,
    pub license: HcodeDocsLicense,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeDocsUnavailableReason {
    SourceMissing,
    SourceNotDirectory,
    EmptyQuery,
    IndexMissing,
    SourceNotRegistered,
    CapacityExceeded,
    RemoteAccessUnsupported,
    InvalidDocument,
    IoError,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSourceRegisterParams {
    pub source: HcodeDocsSource,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSourceListParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsSourceListResponse {
    pub available: bool,
    pub unavailable_reason: Option<HcodeDocsUnavailableReason>,
    pub sources: Vec<HcodeDocsSource>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsIndexUpdateParams {
    pub source_id: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsIndexOperationResponse {
    pub available: bool,
    pub unavailable_reason: Option<HcodeDocsUnavailableReason>,
    pub source_id: Option<String>,
    pub indexed: usize,
    pub reused: usize,
    pub removed: usize,
    pub skipped_oversized: usize,
    pub document_count: usize,
    pub indexed_bytes: u64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsIndexStatusParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsIndexStatusResponse {
    pub available: bool,
    pub unavailable_reason: Option<HcodeDocsUnavailableReason>,
    pub version: Option<u32>,
    pub source_count: usize,
    pub document_count: usize,
    pub indexed_bytes: u64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsLocalSearchParams {
    pub query: String,
    #[ts(optional = nullable)]
    pub source_ids: Option<Vec<String>>,
    #[ts(optional = nullable)]
    pub project_context: Option<Vec<String>>,
    #[ts(optional = nullable)]
    pub limit: Option<u32>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsLocalSearchResult {
    pub source_id: String,
    pub relative_path: String,
    pub title: String,
    pub summary: String,
    pub score: usize,
    pub line: usize,
    pub column: usize,
    pub source_url: Option<String>,
    pub license: HcodeDocsLicense,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDocsLocalSearchResponse {
    pub available: bool,
    pub unavailable_reason: Option<HcodeDocsUnavailableReason>,
    pub query: String,
    pub results: Vec<HcodeDocsLocalSearchResult>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProjectAnalyzeParams {
    pub project_root: PathBuf,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeProjectAnalyzeResponse {
    pub project_root: String,
    pub is_harmony_project: bool,
    pub project_type: String,
    pub module_count: usize,
    pub page_count: usize,
    pub component_count: usize,
    pub api_file_count: usize,
    pub state_file_count: usize,
    pub route_file_count: usize,
    pub resource_dir_count: usize,
    pub risks: Vec<String>,
    pub recommendations: Vec<String>,
    pub summary: String,
    pub app_gallery_preflight: HcodeAppGalleryPreflightResponse,
    pub device_workflow: HcodeDeviceWorkflowResponse,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAppGalleryPreflightResponse {
    /// Static project inspection only; this is never a publication approval.
    pub release_ready: bool,
    pub checks: Vec<HcodeAppGalleryCheck>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAppGalleryCheck {
    pub id: String,
    pub status: String,
    pub location: Option<String>,
    pub message: String,
    pub remediation: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDeviceWorkflowResponse {
    /// Tool discovery is performed by hcodeTools/detect before any planned action.
    pub tool_status: String,
    pub artifact_path: Option<String>,
    pub bundle_name: Option<String>,
    pub ability_name: Option<String>,
    /// Every action must be submitted to hcodeTools/buildCommand and then the
    /// existing Codex approval/exec path; this response never executes it.
    pub actions: Vec<HcodeToolAction>,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeToolKind {
    Hvigor,
    Ohpm,
    Hdc,
    Hilog,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeToolCommandStatus {
    Succeeded,
    Failed,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDiagnosticsSummarizeParams {
    pub tool: HcodeToolKind,
    pub status: HcodeToolCommandStatus,
    #[ts(optional = nullable)]
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeToolDiagnostic {
    pub tool: HcodeToolKind,
    pub kind: String,
    pub severity: String,
    pub location: Option<String>,
    pub message: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDiagnosticsSummarizeResponse {
    pub diagnostics: Vec<HcodeToolDiagnostic>,
    pub summary: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationPlanParams {
    pub source_root: PathBuf,
    pub target_project: PathBuf,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationPlanResponse {
    pub source_root: String,
    pub target_project: String,
    pub source_stack: String,
    pub risk_level: String,
    pub page_mapping_count: usize,
    pub component_mapping_count: usize,
    pub route_mapping_count: usize,
    pub api_mapping_count: usize,
    pub state_mapping_count: usize,
    pub resource_mapping_count: usize,
    pub task_count: usize,
    pub risks: Vec<String>,
    pub summary: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelListParams {
    /// Opaque pagination cursor returned by a previous call.
    #[ts(optional = nullable)]
    pub cursor: Option<String>,
    /// Optional page size; defaults to a reasonable server-side value.
    #[ts(optional = nullable)]
    pub limit: Option<u32>,
    /// When true, include models that are hidden from the default picker list.
    #[ts(optional = nullable)]
    pub include_hidden: Option<bool>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelAvailabilityNux {
    pub message: String,
}

impl From<CoreModelAvailabilityNux> for ModelAvailabilityNux {
    fn from(value: CoreModelAvailabilityNux) -> Self {
        Self {
            message: value.message,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelServiceTier {
    pub id: String,
    pub name: String,
    pub description: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct Model {
    pub id: String,
    pub model: String,
    pub upgrade: Option<String>,
    pub upgrade_info: Option<ModelUpgradeInfo>,
    pub availability_nux: Option<ModelAvailabilityNux>,
    pub display_name: String,
    pub description: String,
    pub hidden: bool,
    pub supported_reasoning_efforts: Vec<ReasoningEffortOption>,
    pub default_reasoning_effort: ReasoningEffort,
    #[serde(default = "default_input_modalities")]
    pub input_modalities: Vec<InputModality>,
    #[serde(default)]
    pub supports_personality: bool,
    /// Deprecated: use `serviceTiers` instead.
    #[serde(default)]
    pub additional_speed_tiers: Vec<String>,
    #[serde(default)]
    pub service_tiers: Vec<ModelServiceTier>,
    /// Catalog default service tier id for this model, when one is configured.
    #[serde(default)]
    pub default_service_tier: Option<String>,
    // Only one model should be marked as default.
    pub is_default: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelUpgradeInfo {
    pub model: String,
    pub upgrade_copy: Option<String>,
    pub model_link: Option<String>,
    pub migration_markdown: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ReasoningEffortOption {
    pub reasoning_effort: ReasoningEffort,
    pub description: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelListResponse {
    pub data: Vec<Model>,
    /// Opaque cursor to pass to the next call to continue after the last item.
    /// If None, there are no more items to return.
    pub next_cursor: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelReroutedNotification {
    pub thread_id: String,
    pub turn_id: String,
    pub from_model: String,
    pub to_model: String,
    pub reason: ModelRerouteReason,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelVerificationNotification {
    pub thread_id: String,
    pub turn_id: String,
    pub verifications: Vec<ModelVerification>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct TurnModerationMetadataNotification {
    pub thread_id: String,
    pub turn_id: String,
    pub metadata: JsonValue,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct ModelSafetyBufferingUpdatedNotification {
    pub thread_id: String,
    pub turn_id: String,
    pub model: String,
    pub use_cases: Vec<String>,
    pub reasons: Vec<String>,
    pub show_buffering_ui: bool,
    pub faster_model: Option<String>,
}

// HCode Tools API types - toolchain detection and command building

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeToolsDetectParams {
    pub workspace_root: PathBuf,
    /// Optional explicit candidate paths to check (in addition to PATH scan).
    #[ts(optional = nullable)]
    pub candidate_paths: Option<Vec<PathBuf>>,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeToolDetectionStatus {
    Available,
    Missing,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeDetectedTool {
    pub command: String,
    pub resolved_path: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeToolDetectionReport {
    pub tool: HcodeToolKind,
    pub status: HcodeToolDetectionStatus,
    pub detected: Option<HcodeDetectedTool>,
    pub candidate_commands: Vec<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeToolsDetectResponse {
    pub workspace_root: String,
    pub reports: Vec<HcodeToolDetectionReport>,
    pub summary: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeToolAction {
    HvigorBuild {
        task: String,
    },
    OhpmInstall,
    HdcListTargets,
    HdcInstall {
        package_path: String,
    },
    HdcLaunch {
        bundle_name: String,
        ability_name: String,
    },
    HilogRead {
        lines: Option<u32>,
    },
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeToolsBuildCommandParams {
    pub workspace_root: PathBuf,
    pub action: HcodeToolAction,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeToolsBuildCommandResponse {
    pub tool: HcodeToolKind,
    pub program: String,
    pub args: Vec<String>,
    pub working_dir: String,
    /// Human-readable action description for approval UI.
    pub action_description: String,
}

// HCode Secrets API types

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretsReadParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretEntry {
    pub namespace: String,
    pub key: String,
    pub env_var: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretsReadResponse {
    pub secrets: Vec<HcodeSecretEntry>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretsWriteParams {
    pub secrets: Vec<HcodeSecretEntry>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretsWriteResponse {
    pub written_count: usize,
}

// HCode Bot config API types

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotValidationIssue {
    pub platform: Option<String>,
    pub field: String,
    pub message: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotConfigReadParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotConfigReadResponse {
    pub exists: bool,
    pub config_toml: String,
    pub connection_count: usize,
    pub valid: bool,
    pub issues: Vec<HcodeBotValidationIssue>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotConfigWriteParams {
    pub config_toml: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotConfigWriteResponse {
    pub connection_count: usize,
    pub valid: bool,
    pub issues: Vec<HcodeBotValidationIssue>,
}

// HCode aggregated settings API

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSettingsReadParams {
    pub workspace_root: PathBuf,
    #[ts(optional = nullable)]
    pub candidate_paths: Option<Vec<PathBuf>>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSettingsReadResponse {
    /// codex-app-server crate version.
    pub app_server_version: String,
    /// Whether provider config (providers.toml) exists.
    pub provider_config_exists: bool,
    pub provider_count: usize,
    /// Whether bot config (bots.toml) exists.
    pub bot_config_exists: bool,
    pub bot_connection_count: usize,
    /// Whether any secret refs are configured.
    pub secret_count: usize,
    /// Toolchain detection: workspace root (normalized).
    pub toolchain_workspace_root: String,
    /// Toolchain detection: per-tool reports.
    pub toolchain_reports: Vec<HcodeToolDetectionReport>,
    /// Toolchain detection: human-readable summary.
    pub toolchain_summary: String,
}

// HCode semantic migration generation

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationGenerateParams {
    pub source_root: PathBuf,
    pub target_project: PathBuf,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeMigrationPatchKind {
    CreateText,
    CopyBinaryResource,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeMigrationContentEncoding {
    Utf8,
    Base64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationPatchCandidate {
    pub target_path: String,
    pub source_path: Option<String>,
    pub kind: HcodeMigrationPatchKind,
    pub encoding: HcodeMigrationContentEncoding,
    pub content: String,
    pub requirement_ids: Vec<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeMigrationBuildStage {
    InstallDependencies,
    Clean,
    Compile,
    Package,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationBuildCommand {
    pub stage: HcodeMigrationBuildStage,
    pub program: String,
    pub args: Vec<String>,
    pub cwd: String,
    pub requires_approval: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationBuildFeedbackParams {
    pub source_root: PathBuf,
    pub target_project: PathBuf,
    pub stage: HcodeMigrationBuildStage,
    #[ts(optional = nullable)]
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationBuildDiagnostic {
    pub kind: String,
    pub severity: String,
    pub code: Option<String>,
    pub message: String,
    pub source_path: Option<String>,
    pub line: Option<u32>,
    pub patch_guidance: Vec<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationBuildFeedbackResponse {
    pub stage: HcodeMigrationBuildStage,
    pub exit_code: Option<i32>,
    pub succeeded: bool,
    pub diagnostics: Vec<HcodeMigrationBuildDiagnostic>,
    /// Canonical generated files implicated by diagnostics and differing from disk.
    /// Applying them still requires the normal Patch approval flow.
    pub patch_candidates: Vec<HcodeMigrationPatchCandidate>,
    pub summary: String,
    pub commands_executed: bool,
    pub writes_applied: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeMigrationVisualReviewStatus {
    Pending,
    Matched,
    Different,
    AcceptedDifference,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationVisualComparison {
    pub source_path: String,
    pub target_path: String,
    pub source_semantics: Vec<String>,
    pub target_semantics: Vec<String>,
    pub interaction_semantics: Vec<String>,
    pub review_checklist: Vec<String>,
    pub status: HcodeMigrationVisualReviewStatus,
    pub reviewer_note: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationPlatformCapability {
    pub source_path: String,
    pub capability: String,
    pub source_api: String,
    pub harmony_api: String,
    pub permission: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationRequirementCoverage {
    pub requirement_id: String,
    pub generated_file_count: usize,
    pub evidence: Vec<String>,
}

/// Compatibility view for clients that only understand UTF-8 file candidates.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationSkeletonFile {
    pub target_path: String,
    pub content: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeMigrationGenerateResponse {
    /// Canonical migration output. Applying these entries requires the normal Patch approval flow.
    pub patch_candidates: Vec<HcodeMigrationPatchCandidate>,
    pub patch_candidate_count: usize,
    /// UTF-8 compatibility projection of `patch_candidates` for older clients.
    pub files: Vec<HcodeMigrationSkeletonFile>,
    pub file_count: usize,
    pub platform_capabilities: Vec<HcodeMigrationPlatformCapability>,
    /// Suggested commands only. Generation never executes these commands.
    pub build_commands: Vec<HcodeMigrationBuildCommand>,
    pub build_status: String,
    pub visual_comparisons: Vec<HcodeMigrationVisualComparison>,
    pub coverage: Vec<HcodeMigrationRequirementCoverage>,
    pub writes_applied: bool,
}
