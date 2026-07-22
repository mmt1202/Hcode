use std::collections::BTreeMap;
use std::env;
use std::ffi::OsStr;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::io::IsTerminal;
use std::io::Write;
use std::path::Path;
use std::path::PathBuf;
use std::process::Command;
use std::process::ExitStatus;

use anyhow::Context;
use clap::Args;
use clap::Parser;
use clap::Subcommand;
use clap::ValueEnum;
use codex_app_server::AppServerRuntimeOptions;
use codex_app_server::AppServerTransport;
use codex_app_server::AppServerWebsocketAuthArgs;
use codex_arg0::Arg0DispatchPaths;
use codex_config::LoaderOverrides;
use codex_hcode_docs::DEFAULT_OPENHARMONY_DOCS_BRANCH;
use codex_hcode_docs::DEFAULT_OPENHARMONY_DOCS_REPOSITORY;
use codex_hcode_docs::OpenHarmonyDocsIndexRequest;
use codex_hcode_docs::OpenHarmonyDocsSearchRequest;
use codex_hcode_docs::OpenHarmonyDocsSyncPlan;
use codex_hcode_docs::OpenHarmonyDocsSyncRequest;
use codex_hcode_docs::index_openharmony_docs;
use codex_hcode_docs::plan_openharmony_docs_sync;
use codex_hcode_docs::search_openharmony_docs;
use codex_hcode_harmony::ProjectAnalyzer;
use codex_hcode_harmony::ProjectDetector;
use codex_hcode_migration::MigrationAnalyzer;
use codex_hcode_migration::SourceProjectDetector;
use codex_hcode_provider::HcodeProviderAccessMethod;
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderModelProfile;
use codex_hcode_provider::HcodeProviderProfile;
use codex_hcode_provider::HcodeProviderRecommender;
use codex_hcode_provider::HcodeProviderTask;
use codex_hcode_provider::built_in_provider_catalog;
use codex_hcode_provider::built_in_provider_templates;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_provider::provider_category_label;
use codex_hcode_provider::provider_kind_label;
use codex_hcode_provider::validate_provider_config;
use codex_hcode_skills::HcodeSkillRouter;
use codex_hcode_tools::HarmonyToolKind;
use codex_hcode_tools::HarmonyToolRegistry;
use codex_hcode_tools::ToolCommandResult;
use codex_hcode_tools::ToolCommandStatus;
use codex_keyring_store::DefaultKeyringStore;
use codex_keyring_store::KeyringStore;
use codex_protocol::protocol::SessionSource;
use codex_utils_cli::CliConfigOverrides;
use crossterm::event::Event;
use crossterm::event::KeyCode;
use crossterm::event::KeyEventKind;
use crossterm::event::read;
use crossterm::terminal::disable_raw_mode;
use crossterm::terminal::enable_raw_mode;
use serde::Deserialize;
use serde::Serialize;
use tokio::runtime::Runtime;

const HARMONY_TOOL_COMMANDS: &[&str] = &[
    "hvigorw.bat",
    "hvigor",
    "ohpm.cmd",
    "ohpm",
    "hdc.exe",
    "hdc",
    "hilog.exe",
    "hilog",
];

const HCODE_UTILITY_SUBCOMMANDS: &[&str] = &[
    "init",
    "project",
    "tools",
    "diagnostics",
    "migration",
    "providers",
    "docs",
    "skills",
    "app-server",
];

const HCODE_ROOT_OPTIONS: &[&str] = &["-h", "--help", "-V", "--version"];

const HCODE_RUNTIME_CONFIG_FILE: &str = "config.toml";
const HCODE_PROVIDER_CONFIG_DIR: &str = "hcode";
const HCODE_PROVIDER_CONFIG_FILE: &str = "providers.toml";
const HCODE_KEYRING_SERVICE: &str = "hcode-provider-api-key";
const HCODE_PROVIDER_PREFIX: &str = "hcode:";
const HCODE_RUNTIME_WIRE_API: &str = "chat_completions";
const HCODE_BRANDED_ENV: &str = "HCODE_BRANDED";
const HCODE_RESUME_COMMAND_STYLE_ENV: &str = "HCODE_RESUME_COMMAND_STYLE";
const HCODE_RESUME_COMMAND_STYLE_CARGO_RUN: &str = "cargo-run";
const HCODE_MODEL_DISCOVERY_TIMEOUT_SECS: u64 = 10;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeProviderSetupSelection {
    pub provider_id: String,
    pub provider_name: Option<String>,
    pub base_url: String,
    pub models: Vec<String>,
    pub default_model: String,
    pub context_window: Option<u32>,
    pub context_quota: Option<u32>,
    pub access_method: Option<HcodeProviderAccessMethod>,
    pub user_agent: Option<String>,
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PreparedHcodeClientHome {
    pub provider_id: String,
    pub env_key: Option<String>,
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

#[derive(Debug, Clone, PartialEq, Eq)]
struct ModelDiscoveryResult {
    models: Vec<String>,
    endpoint: String,
}

#[derive(Debug, Deserialize)]
struct ModelListResponse {
    data: Vec<ModelListItem>,
}

#[derive(Debug, Deserialize)]
struct ModelListItem {
    id: String,
}

#[derive(Debug, Parser)]
#[command(name = "hcode", about = "HCode local HarmonyOS development utilities")]
pub struct HcodeCli {
    #[command(subcommand)]
    command: HcodeCommand,
}

#[derive(Debug, Subcommand)]
enum HcodeCommand {
    /// Initialize HCode home, provider, and API key configuration.
    Init(InitCommand),
    /// Analyze a HarmonyOS/OpenHarmony project.
    Project(ProjectCommand),
    /// Inspect local HarmonyOS toolchain availability.
    Tools(ToolsCommand),
    /// Convert HarmonyOS tool output into HCode diagnostics.
    Diagnostics(DiagnosticsCommand),
    /// Plan Android/RN/Flutter/Mini Program/Web to HarmonyOS migration.
    Migration(MigrationCommand),
    /// Inspect HCode model provider templates and task strategy.
    Providers(ProvidersCommand),
    /// Sync, index, and search OpenHarmony official documentation.
    Docs(DocsCommand),
    /// Recommend HCode Skills and Knowledge for diagnostics or project risks.
    Skills(SkillsCommand),
    /// Run the Codex app-server backend (used by hcode-desktop).
    AppServer(AppServerCommand),
}

#[derive(Debug, Args)]
struct AppServerCommand {
    /// Transport endpoint URL. Supported values: `stdio://` (default),
    /// `unix://`, `unix://PATH`, `ws://IP:PORT`, `off`.
    #[arg(
        long = "listen",
        value_name = "URL",
        default_value = AppServerTransport::DEFAULT_LISTEN_URL
    )]
    listen: AppServerTransport,

    /// Error out when config.toml contains unknown configuration fields.
    #[arg(long = "strict-config", default_value_t = false)]
    strict_config: bool,

    #[command(flatten)]
    auth: AppServerWebsocketAuthArgs,
}

#[derive(Debug, Args)]
struct InitCommand {
    /// Provider id to configure. Omit to choose interactively.
    #[arg(long, value_name = "PROVIDER")]
    provider: Option<String>,

    /// Override the provider base URL.
    #[arg(long = "base-url", value_name = "URL")]
    base_url: Option<String>,

    /// Override the provider display name.
    #[arg(long, value_name = "NAME")]
    name: Option<String>,

    /// Provider model id. Repeat to configure multiple models; the first is the default.
    #[arg(long, value_name = "MODEL")]
    model: Vec<String>,

    /// Override the default context window for provider models.
    #[arg(long = "context-window", value_name = "TOKENS")]
    context_window: Option<u32>,

    /// Override the usable context quota for provider models.
    #[arg(long = "context-quota", value_name = "TOKENS")]
    context_quota: Option<u32>,

    /// Optional static User-Agent header for provider requests.
    #[arg(long = "user-agent", value_name = "VALUE")]
    user_agent: Option<String>,

    /// Reconfigure even when .hcode already has a provider config.
    #[arg(long, default_value_t = false)]
    force: bool,
}

#[derive(Debug, Args)]
struct ProjectCommand {
    #[command(subcommand)]
    command: ProjectSubcommand,
}

#[derive(Debug, Subcommand)]
enum ProjectSubcommand {
    /// Generate the HCode Harmony project detection summary.
    Detect(ProjectDetectArgs),
    /// Generate the HCode Harmony project analysis summary.
    Analyze(ProjectAnalyzeArgs),
}

#[derive(Debug, Args)]
struct ProjectDetectArgs {
    /// HarmonyOS/OpenHarmony project root.
    #[arg(value_name = "PROJECT_ROOT", default_value = ".")]
    root: PathBuf,
}

#[derive(Debug, Args)]
struct ProjectAnalyzeArgs {
    /// HarmonyOS/OpenHarmony project root.
    #[arg(value_name = "PROJECT_ROOT", default_value = ".")]
    root: PathBuf,
}

#[derive(Debug, Args)]
struct ToolsCommand {
    #[command(subcommand)]
    command: ToolsSubcommand,
}

#[derive(Debug, Subcommand)]
enum ToolsSubcommand {
    /// Detect hvigor, ohpm, hdc, and hilog from PATH and optional candidate files.
    Detect(ToolsDetectArgs),
}

#[derive(Debug, Args)]
struct ToolsDetectArgs {
    /// Workspace root used in the detection report.
    #[arg(long = "workspace", value_name = "DIR", default_value = ".")]
    workspace_root: PathBuf,

    /// Additional executable file candidates to inspect.
    #[arg(long = "candidate", value_name = "PATH")]
    candidates: Vec<PathBuf>,

    /// Do not scan PATH directories for known HarmonyOS command names.
    #[arg(long = "no-path-env", default_value_t = false)]
    no_path_env: bool,
}

#[derive(Debug, Args)]
struct DiagnosticsCommand {
    #[command(subcommand)]
    command: DiagnosticsSubcommand,
}

#[derive(Debug, Args)]
struct MigrationCommand {
    #[command(subcommand)]
    command: MigrationSubcommand,
}

#[derive(Debug, Args)]
struct ProvidersCommand {
    #[command(subcommand)]
    command: ProvidersSubcommand,
}

#[derive(Debug, Args)]
struct DocsCommand {
    #[command(subcommand)]
    command: DocsSubcommand,
}

#[derive(Debug, Args)]
struct SkillsCommand {
    #[command(subcommand)]
    command: SkillsSubcommand,
}

#[derive(Debug, Subcommand)]
enum SkillsSubcommand {
    /// Route captured tool output to recommended HCode Skills and Knowledge files.
    #[command(name = "route-diagnostics")]
    Diagnostics(DiagnosticsSummarizeArgs),
    /// Route project analysis risks to recommended HCode Skills and Knowledge files.
    #[command(name = "route-project")]
    Project(ProjectAnalyzeArgs),
    /// Route migration risks to recommended HCode Skills and Knowledge files.
    #[command(name = "route-migration")]
    Migration(MigrationPlanArgs),
}

#[derive(Debug, Subcommand)]
enum DiagnosticsSubcommand {
    /// Summarize captured stdout/stderr from a HarmonyOS tool command.
    Summarize(DiagnosticsSummarizeArgs),
}

#[derive(Debug, Subcommand)]
enum MigrationSubcommand {
    /// Detect the source stack and migration-relevant files.
    Detect(MigrationDetectArgs),
    /// Generate a migration planning report for a HarmonyOS target project.
    Plan(MigrationPlanArgs),
}

#[derive(Debug, Subcommand)]
enum ProvidersSubcommand {
    /// Add a built-in or relay provider to the current HCode configuration.
    Add(ProviderAddArgs),
    /// Refresh configured model IDs from the provider /models endpoint.
    #[command(name = "refresh-models")]
    RefreshModels(ProviderRefreshModelsArgs),
    /// List built-in provider templates without reading any API keys.
    #[command(name = "list-defaults")]
    ListDefaults,
    /// Validate a HCode provider TOML file without reading key values.
    #[command(name = "validate-config")]
    ValidateConfig(ProviderConfigFileArgs),
    /// Recommend providers for a HCode task.
    Recommend(ProviderRecommendArgs),
}

#[derive(Debug, Subcommand)]
enum DocsSubcommand {
    /// Clone or update the external OpenHarmony docs repository.
    #[command(name = "sync-openharmony")]
    Sync(DocsSyncArgs),
    /// Build the lightweight OpenHarmony markdown index.
    #[command(name = "index-openharmony")]
    Index(DocsIndexArgs),
    /// Search the lightweight OpenHarmony markdown index.
    #[command(name = "search-openharmony")]
    Search(DocsSearchArgs),
}

#[derive(Debug, Args)]
struct DocsSyncArgs {
    /// Target directory for the external OpenHarmony docs checkout.
    #[arg(
        long = "target",
        value_name = "DIR",
        default_value = "external/openharmony-docs"
    )]
    target_dir: PathBuf,

    /// OpenHarmony docs repository URL.
    #[arg(long = "repo-url", default_value = DEFAULT_OPENHARMONY_DOCS_REPOSITORY)]
    repo_url: String,

    /// Branch to clone or pull.
    #[arg(long, default_value = DEFAULT_OPENHARMONY_DOCS_BRANCH)]
    branch: String,

    /// Print the git command without executing it.
    #[arg(long = "dry-run", default_value_t = false)]
    dry_run: bool,
}

#[derive(Debug, Args)]
struct DocsIndexArgs {
    /// Local OpenHarmony docs checkout to index.
    #[arg(
        long = "source",
        value_name = "DIR",
        default_value = "external/openharmony-docs"
    )]
    source_root: PathBuf,

    /// Output directory for the lightweight HCode index.
    #[arg(
        long = "output",
        value_name = "DIR",
        default_value = "knowledge/hcode/openharmony-index"
    )]
    output_dir: PathBuf,

    /// Source repository URL used in generated index entries.
    #[arg(long = "source-url", default_value = DEFAULT_OPENHARMONY_DOCS_REPOSITORY)]
    source_url: String,

    /// Source commit or revision recorded in generated index entries.
    #[arg(long)]
    commit: Option<String>,
}

#[derive(Debug, Args)]
struct DocsSearchArgs {
    /// Directory containing the lightweight HCode OpenHarmony docs index.
    #[arg(
        long = "index",
        value_name = "DIR",
        default_value = "knowledge/hcode/openharmony-index"
    )]
    index_dir: PathBuf,

    /// Search query.
    #[arg(long)]
    query: String,

    /// Maximum result count.
    #[arg(long, default_value_t = 10)]
    limit: usize,
}

#[derive(Debug, Args)]
struct MigrationDetectArgs {
    /// Android/RN/Flutter/Mini Program/Web source project root.
    #[arg(value_name = "SOURCE_ROOT", default_value = ".")]
    source_root: PathBuf,
}

#[derive(Debug, Args)]
struct MigrationPlanArgs {
    /// Android/RN/Flutter/Mini Program/Web source project root.
    #[arg(value_name = "SOURCE_ROOT", default_value = ".")]
    source_root: PathBuf,

    /// HarmonyOS/OpenHarmony target project root used for path hints.
    #[arg(long = "target", value_name = "TARGET_PROJECT")]
    target_project: PathBuf,
}

#[derive(Debug, Args)]
struct ProviderConfigFileArgs {
    /// HCode provider TOML file.
    #[arg(value_name = "FILE")]
    config_file: PathBuf,
}

#[derive(Debug, Args)]
struct ProviderAddArgs {
    /// Provider id to add, for example deepseek, zhipu-glm, qwen, or custom-relay.
    #[arg(long, value_name = "PROVIDER")]
    provider: String,

    /// Override the provider base URL. Built-in providers already include this.
    #[arg(long = "base-url", value_name = "URL")]
    base_url: Option<String>,

    /// Override the provider display name.
    #[arg(long, value_name = "NAME")]
    name: Option<String>,

    /// Provider model id. Repeat to configure multiple models; fetched models are used when omitted.
    #[arg(long, value_name = "MODEL")]
    model: Vec<String>,

    /// Make this provider/model the active HCode default after adding it.
    #[arg(long, default_value_t = false)]
    activate: bool,

    /// Override the default context window for provider models.
    #[arg(long = "context-window", value_name = "TOKENS")]
    context_window: Option<u32>,

    /// Override the usable context quota for provider models.
    #[arg(long = "context-quota", value_name = "TOKENS")]
    context_quota: Option<u32>,

    /// Optional static User-Agent header for provider requests.
    #[arg(long = "user-agent", value_name = "VALUE")]
    user_agent: Option<String>,
}

#[derive(Debug, Args)]
struct ProviderRefreshModelsArgs {
    /// Provider id to refresh from .hcode/hcode/providers.toml.
    #[arg(long, value_name = "PROVIDER")]
    provider: String,
}

#[derive(Debug, Args)]
struct ProviderRecommendArgs {
    /// HCode task to recommend providers for.
    #[arg(long, value_enum)]
    task: ProviderTaskArg,

    /// Optional HCode provider TOML file. Defaults to built-in templates.
    #[arg(long = "config", value_name = "FILE")]
    config_file: Option<PathBuf>,
}

#[derive(Debug, Args)]
struct DiagnosticsSummarizeArgs {
    /// Source HarmonyOS tool.
    #[arg(long, value_enum)]
    tool: ToolArg,

    /// Command exit code.
    #[arg(long = "exit-code", default_value_t = 1)]
    exit_code: i32,

    /// Inline stdout content.
    #[arg(long)]
    stdout: Option<String>,

    /// Inline stderr content.
    #[arg(long)]
    stderr: Option<String>,

    /// File containing stdout content.
    #[arg(long = "stdout-file", value_name = "FILE")]
    stdout_file: Option<PathBuf>,

    /// File containing stderr content.
    #[arg(long = "stderr-file", value_name = "FILE")]
    stderr_file: Option<PathBuf>,
}

#[derive(Debug, Clone, Copy, ValueEnum)]
enum ToolArg {
    Hvigor,
    Ohpm,
    Hdc,
    Hilog,
}

#[derive(Debug, Clone, Copy, ValueEnum)]
enum ProviderTaskArg {
    #[value(name = "source-analysis")]
    SourceAnalysis,
    #[value(name = "arkts-fix")]
    ArkTsFix,
    Documentation,
    Migration,
    #[value(name = "log-diagnosis")]
    LogDiagnosis,
    #[value(name = "ui-design")]
    UiDesign,
}

pub fn run(cli: HcodeCli) -> anyhow::Result<String> {
    match cli.command {
        HcodeCommand::Init(command) => run_init(command),
        HcodeCommand::Project(command) => run_project(command),
        HcodeCommand::Tools(command) => run_tools(command),
        HcodeCommand::Diagnostics(command) => run_diagnostics(command),
        HcodeCommand::Migration(command) => run_migration(command),
        HcodeCommand::Providers(command) => run_providers(command),
        HcodeCommand::Docs(command) => run_docs(command),
        HcodeCommand::Skills(command) => run_skills(command),
        HcodeCommand::AppServer(command) => run_app_server(command),
    }
}

fn run_app_server(command: AppServerCommand) -> anyhow::Result<String> {
    let hcode_home = resolve_hcode_home()?;
    // The desktop starts `hcode app-server` directly, bypassing
    // `run_hcode_client`. Normalize the provider registry here as well so a
    // configured provider in `hcode/providers.toml` is rendered into the
    // Codex runtime's `model_providers` table before app-server loads it.
    prepare_hcode_home(&hcode_home)?;
    // Align the app-server runtime with HCode home/config conventions.
    // SAFETY: this runs before the Tokio runtime is created, so no other
    // thread is concurrently reading environment variables.
    unsafe {
        std::env::set_var("CODEX_HOME", &hcode_home);
        std::env::set_var("HCODE_HOME", &hcode_home);
        std::env::set_var("CODEX_PROJECT_CONFIG_DIR", ".hcode");
        std::env::set_var(HCODE_BRANDED_ENV, "1");
    }

    let runtime = Runtime::new().context("failed to create Tokio runtime")?;
    runtime.block_on(async {
        let arg0_paths = Arg0DispatchPaths {
            codex_self_exe: std::env::current_exe().ok(),
            ..Default::default()
        };
        let auth = command.auth.try_into_settings()?;
        codex_app_server::run_main_with_transport_options(
            arg0_paths,
            CliConfigOverrides::default(),
            LoaderOverrides::default(),
            command.strict_config,
            false,
            command.listen,
            SessionSource::VSCode,
            auth,
            AppServerRuntimeOptions::default(),
        )
        .await
        .map_err(|err| anyhow::anyhow!("app-server failed: {err}"))?;
        Ok(String::new())
    })
}

pub fn is_hcode_utility_invocation(args: &[OsString]) -> bool {
    args.first()
        .and_then(|arg| arg.to_str())
        .is_some_and(|arg| {
            HCODE_UTILITY_SUBCOMMANDS.contains(&arg) || HCODE_ROOT_OPTIONS.contains(&arg)
        })
}

pub fn default_hcode_home(home_dir: &Path, hcode_home: Option<OsString>) -> PathBuf {
    hcode_home
        .map(PathBuf::from)
        .unwrap_or_else(|| home_dir.join(".hcode"))
}

pub fn run_hcode_client(args: &[OsString]) -> anyhow::Result<ExitStatus> {
    let hcode_home = resolve_hcode_home()?;
    let prepared = prepare_hcode_home(&hcode_home)?;
    let client_args = normalize_hcode_client_args(args);
    let mut command = codex_client_command(&client_args)?;
    configure_hcode_child_command(&mut command, &hcode_home);
    inject_hcode_provider_env(&mut command, &hcode_home, prepared.provider_id.as_str())?;
    command.status().context("failed to launch HCode client")
}

fn configure_hcode_child_command(command: &mut Command, hcode_home: &Path) {
    command.env("CODEX_HOME", hcode_home);
    command.env("HCODE_HOME", hcode_home);
    command.env("CODEX_PROJECT_CONFIG_DIR", ".hcode");
    command.env(HCODE_BRANDED_ENV, "1");
    // Mark the spawned `codex` engine as HCode-invoked so its entry guard
    // (which blocks direct user runs) lets hcode drive it. Children of codex
    // inherit this env, so internal re-execs (sandbox, app-server, …) pass too.
    command.env("HCODE_CODEX_INVOKED", "1");
}

fn normalize_hcode_client_args(args: &[OsString]) -> Vec<OsString> {
    let Some((first, rest)) = args.split_first() else {
        return Vec::new();
    };

    if first == "--resume" {
        let mut normalized = Vec::with_capacity(args.len());
        normalized.push(OsString::from("resume"));
        normalized.extend(rest.iter().cloned());
        return normalized;
    }

    let Some(first) = first.to_str() else {
        return args.to_vec();
    };
    let Some(target) = first.strip_prefix("--resume=") else {
        return args.to_vec();
    };

    let mut normalized = Vec::with_capacity(args.len() + 1);
    normalized.push(OsString::from("resume"));
    normalized.push(OsString::from(target));
    normalized.extend(rest.iter().cloned());
    normalized
}

fn resolve_hcode_home() -> anyhow::Result<PathBuf> {
    let home_dir = user_home_dir().context("failed to resolve user home directory")?;
    Ok(default_hcode_home(&home_dir, env::var_os("HCODE_HOME")))
}

pub fn prepare_hcode_home(hcode_home: &Path) -> anyhow::Result<PreparedHcodeClientHome> {
    fs::create_dir_all(hcode_home)
        .with_context(|| format!("failed to create HCODE_HOME {}", hcode_home.display()))?;

    migrate_legacy_deepseek_models(hcode_home)?;

    if let Some(existing) = detect_prepared_hcode_home(hcode_home)? {
        return Ok(existing);
    }

    if !io::stdin().is_terminal() || !io::stdout().is_terminal() {
        anyhow::bail!(
            "HCode 首次启动需要先配置模型厂商和 API Key。请在交互终端里运行 hcode 完成初始化。"
        );
    }

    let selection = prompt_hcode_provider_setup()?;
    apply_hcode_provider_setup(hcode_home, &selection)
}

fn user_home_dir() -> Option<PathBuf> {
    env::var_os("USERPROFILE")
        .or_else(|| env::var_os("HOME"))
        .map(PathBuf::from)
}

fn detect_prepared_hcode_home(
    hcode_home: &Path,
) -> anyhow::Result<Option<PreparedHcodeClientHome>> {
    let runtime_config_path = hcode_runtime_config_path(hcode_home);
    let provider_config_path = hcode_provider_config_path(hcode_home);
    if !runtime_config_path.is_file() || !provider_config_path.is_file() {
        return Ok(None);
    }

    let provider_config = read_provider_config(&provider_config_path)?;
    let runtime_config = fs::read_to_string(&runtime_config_path).with_context(|| {
        format!(
            "failed to read HCode runtime config {}",
            runtime_config_path.display()
        )
    })?;
    let provider_id = parse_runtime_model_provider(&runtime_config)
        .context("HCode runtime config is missing model_provider")?;
    let model = parse_runtime_model(&runtime_config).unwrap_or_else(|| "hcode-coder-1m".to_owned());
    let profile = provider_config
        .providers
        .iter()
        .find(|profile| profile.id == provider_id)
        .with_context(|| format!("HCode provider `{provider_id}` not found in providers.toml"))?;
    let normalized_runtime = render_hcode_runtime_config(&provider_config, &provider_id, &model)?;
    if normalized_runtime != runtime_config {
        fs::write(&runtime_config_path, normalized_runtime).with_context(|| {
            format!(
                "failed to write normalized HCode runtime config {}",
                runtime_config_path.display()
            )
        })?;
    }

    Ok(Some(PreparedHcodeClientHome {
        provider_id,
        env_key: profile.env_key.clone(),
    }))
}

fn hcode_runtime_config_path(hcode_home: &Path) -> PathBuf {
    hcode_home.join(HCODE_RUNTIME_CONFIG_FILE)
}

fn hcode_provider_dir(hcode_home: &Path) -> PathBuf {
    hcode_home.join(HCODE_PROVIDER_CONFIG_DIR)
}

fn hcode_provider_config_path(hcode_home: &Path) -> PathBuf {
    hcode_provider_dir(hcode_home).join(HCODE_PROVIDER_CONFIG_FILE)
}

fn hcode_provider_account(profile_id: &str) -> String {
    format!("provider:{profile_id}")
}

fn hcode_provider_runtime_id(provider_id: &str) -> String {
    format!("{HCODE_PROVIDER_PREFIX}{provider_id}")
}

fn migrate_legacy_deepseek_models(hcode_home: &Path) -> anyhow::Result<()> {
    migrate_legacy_deepseek_runtime_config(&hcode_runtime_config_path(hcode_home))?;
    migrate_legacy_deepseek_provider_config(&hcode_provider_config_path(hcode_home))?;
    backfill_missing_provider_models(&hcode_provider_config_path(hcode_home))?;
    Ok(())
}

fn migrate_legacy_deepseek_runtime_config(path: &Path) -> anyhow::Result<()> {
    if !path.is_file() {
        return Ok(());
    }

    let raw = fs::read_to_string(path)
        .with_context(|| format!("failed to read HCode runtime config {}", path.display()))?;
    let migrated = raw
        .replace("\"deepseek-chat\"", "\"deepseek-v4-pro\"")
        .replace(
            "wire_api = \"responses\"",
            "wire_api = \"chat_completions\"",
        );
    if migrated != raw {
        fs::write(path, migrated).with_context(|| {
            format!(
                "failed to write migrated HCode runtime config {}",
                path.display()
            )
        })?;
    }
    Ok(())
}

fn migrate_legacy_deepseek_provider_config(path: &Path) -> anyhow::Result<()> {
    if !path.is_file() {
        return Ok(());
    }

    let raw = fs::read_to_string(path)
        .with_context(|| format!("failed to read HCode provider config {}", path.display()))?;
    let migrated = raw
        .replace("\"deepseek-chat\"", "\"deepseek-v4-pro\"")
        .replace("\"deepseek-reasoner\"", "\"deepseek-v4-flash\"");
    if migrated != raw {
        fs::write(path, migrated).with_context(|| {
            format!(
                "failed to write migrated HCode provider config {}",
                path.display()
            )
        })?;
    }
    Ok(())
}

fn backfill_missing_provider_models(path: &Path) -> anyhow::Result<()> {
    if !path.is_file() {
        return Ok(());
    }

    let raw = fs::read_to_string(path)
        .with_context(|| format!("failed to read HCode provider config {}", path.display()))?;
    let mut config = parse_provider_config_toml(&raw)
        .with_context(|| format!("failed to parse HCode provider config {}", path.display()))?;

    let templates = built_in_provider_templates();
    let mut changed = false;
    for provider in &mut config.providers {
        let Some(template) = templates.iter().find(|template| template.id == provider.id) else {
            continue;
        };

        for template_model in &template.models {
            if provider
                .models
                .iter()
                .any(|model| model.id == template_model.id)
            {
                continue;
            }

            provider.models.push(template_model.clone());
            changed = true;
        }

        if provider.default_model.is_none() {
            provider.default_model = template.default_model.clone();
            changed = true;
        }
    }

    if changed {
        let updated = toml::to_string(&config)
            .context("failed to serialize HCode provider config backfill")?;
        fs::write(path, updated).with_context(|| {
            format!(
                "failed to write backfilled HCode provider config {}",
                path.display()
            )
        })?;
    }

    Ok(())
}

fn parse_runtime_model_provider(raw: &str) -> Option<String> {
    raw.lines().find_map(|line| {
        let line = line.trim();
        if !line.starts_with("model_provider") {
            return None;
        }
        let (_, value) = line.split_once('=')?;
        let value = value.trim().trim_matches('"');
        value
            .strip_prefix(HCODE_PROVIDER_PREFIX)
            .map(ToOwned::to_owned)
    })
}

fn inject_hcode_provider_env(
    command: &mut Command,
    hcode_home: &Path,
    active_provider_id: &str,
) -> anyhow::Result<()> {
    let store = DefaultKeyringStore;
    inject_hcode_provider_env_with_store(command, hcode_home, active_provider_id, &store)
}

fn inject_hcode_provider_env_with_store(
    command: &mut Command,
    hcode_home: &Path,
    active_provider_id: &str,
    store: &dyn KeyringStore,
) -> anyhow::Result<()> {
    let provider_config = read_provider_config(&hcode_provider_config_path(hcode_home))?;
    for profile in &provider_config.providers {
        let Some(env_key) = profile.env_key.as_deref() else {
            continue;
        };
        if env::var_os(env_key).is_some() || command.get_envs().any(|(key, _)| key == env_key) {
            continue;
        }

        let api_key = store
            .load(HCODE_KEYRING_SERVICE, &hcode_provider_account(&profile.id))
            .map_err(|err| anyhow::anyhow!("failed to load HCode provider API key: {err}"))?;
        match api_key {
            Some(api_key) => {
                command.env(env_key, api_key);
            }
            None if profile.id == active_provider_id => {
                anyhow::bail!(
                    "HCode provider `{}` is configured but no API key was found. Run `hcode providers refresh-models --provider {}` or `hcode providers add --provider {}` in an interactive terminal to update the provider key.",
                    profile.id,
                    profile.id,
                    profile.id
                );
            }
            None => {}
        }
    }
    Ok(())
}

fn apply_hcode_provider_setup(
    hcode_home: &Path,
    selection: &HcodeProviderSetupSelection,
) -> anyhow::Result<PreparedHcodeClientHome> {
    let store = DefaultKeyringStore;
    apply_hcode_provider_setup_with_store(hcode_home, selection, &store)
}

fn apply_hcode_provider_setup_with_store(
    hcode_home: &Path,
    selection: &HcodeProviderSetupSelection,
    store: &dyn KeyringStore,
) -> anyhow::Result<PreparedHcodeClientHome> {
    let template = built_in_provider_templates()
        .into_iter()
        .find(|template| template.id == selection.provider_id)
        .with_context(|| format!("unknown HCode provider option `{}`", selection.provider_id))?;
    let provider_dir = hcode_provider_dir(hcode_home);
    fs::create_dir_all(&provider_dir)
        .with_context(|| format!("failed to create {}", provider_dir.display()))?;

    if let Some(api_key) = selection.api_key.as_deref() {
        store
            .save(
                HCODE_KEYRING_SERVICE,
                &hcode_provider_account(&template.id),
                api_key,
            )
            .map_err(|err| anyhow::anyhow!("failed to save HCode provider API key: {err}"))?;
    }

    let models = setup_models(selection, &template);
    let env_key = template.env_key.clone();
    let provider_name = selection
        .provider_name
        .clone()
        .unwrap_or_else(|| template.name.clone());
    let provider_profile = HcodeProviderProfile {
        id: template.id.clone(),
        name: provider_name.clone(),
        kind: template.kind,
        category: template.category,
        access_method: selection.access_method.or(template.access_method),
        base_url: Some(selection.base_url.clone()),
        env_key: env_key.clone(),
        secret_ref: None,
        default_model: Some(selection.default_model.clone()),
        default_context_window: selection.context_window.or(template.default_context_window),
        context_quota: selection.context_quota.or(template.context_quota),
        user_agent: selection.user_agent.clone(),
        priority: Some(10),
        models,
        capabilities: template.capabilities.clone(),
        usage_notes: vec![format!(
            "{} 启动向导生成；可在 .hcode/hcode/providers.toml 继续添加模型",
            template.name
        )],
        api_key: None,
        bearer_token: None,
        experimental_bearer_token: None,
    };
    let mut provider_config = read_or_default_provider_config(hcode_home)?;
    upsert_provider_profile(&mut provider_config.providers, provider_profile);
    let provider_config_toml =
        toml::to_string(&provider_config).context("failed to serialize HCode provider config")?;
    fs::write(hcode_provider_config_path(hcode_home), provider_config_toml).with_context(|| {
        format!(
            "failed to write {}",
            hcode_provider_config_path(hcode_home).display()
        )
    })?;

    let runtime_config =
        render_hcode_runtime_config(&provider_config, &template.id, &selection.default_model)?;
    fs::write(hcode_runtime_config_path(hcode_home), runtime_config).with_context(|| {
        format!(
            "failed to write {}",
            hcode_runtime_config_path(hcode_home).display()
        )
    })?;

    Ok(PreparedHcodeClientHome {
        provider_id: template.id,
        env_key,
    })
}

fn read_or_default_provider_config(hcode_home: &Path) -> anyhow::Result<HcodeProviderConfig> {
    let path = hcode_provider_config_path(hcode_home);
    if !path.is_file() {
        return Ok(HcodeProviderConfig::default());
    }
    read_provider_config(&path)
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

fn setup_models(
    selection: &HcodeProviderSetupSelection,
    template: &HcodeProviderProfile,
) -> Vec<HcodeProviderModelProfile> {
    let model_ids = merge_model_ids(
        selection.models.clone(),
        template.models.iter().map(|model| model.id.clone()),
    );
    model_ids
        .iter()
        .map(|model_id| {
            let template_model = template.models.iter().find(|model| model.id == *model_id);
            HcodeProviderModelProfile {
                id: model_id.clone(),
                name: template_model
                    .and_then(|model| model.name.clone())
                    .or_else(|| Some(model_id.clone())),
                context_window: selection
                    .context_window
                    .or_else(|| template_model.and_then(|model| model.context_window))
                    .or(template.default_context_window),
                context_quota: selection
                    .context_quota
                    .or_else(|| template_model.and_then(|model| model.context_quota))
                    .or(template.context_quota),
                capabilities: template_model
                    .map(|model| model.capabilities.clone())
                    .unwrap_or_default(),
            }
        })
        .collect()
}

fn provider_models_from_ids(
    template: &HcodeProviderProfile,
    model_ids: &[String],
    context_window: Option<u32>,
    context_quota: Option<u32>,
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
                context_window: context_window
                    .or_else(|| template_model.and_then(|model| model.context_window))
                    .or(template.default_context_window),
                context_quota: context_quota
                    .or_else(|| template_model.and_then(|model| model.context_quota))
                    .or(template.context_quota),
                capabilities: template_model
                    .map(|model| model.capabilities.clone())
                    .unwrap_or_default(),
            }
        })
        .collect()
}

fn prompt_or_load_provider_api_key(
    profile: &HcodeProviderProfile,
    supplied_api_key: Option<String>,
    store: &dyn KeyringStore,
) -> anyhow::Result<Option<String>> {
    let Some(env_key) = profile.env_key.as_deref() else {
        return Ok(None);
    };
    if let Some(api_key) = supplied_api_key.filter(|value| !value.trim().is_empty()) {
        store
            .save(
                HCODE_KEYRING_SERVICE,
                &hcode_provider_account(&profile.id),
                &api_key,
            )
            .map_err(|err| anyhow::anyhow!("failed to save HCode provider API key: {err}"))?;
        return Ok(Some(api_key));
    }
    if let Ok(api_key) = env::var(env_key)
        && !api_key.trim().is_empty()
    {
        return Ok(Some(api_key));
    }
    if let Some(api_key) = store
        .load(HCODE_KEYRING_SERVICE, &hcode_provider_account(&profile.id))
        .map_err(|err| anyhow::anyhow!("failed to load HCode provider API key: {err}"))?
        .filter(|value| !value.trim().is_empty())
    {
        return Ok(Some(api_key));
    }
    if !io::stdin().is_terminal() || !io::stdout().is_terminal() {
        return Ok(None);
    }

    let api_key = prompt_required_hidden(&format!("{} API Key", profile.name))?;
    store
        .save(
            HCODE_KEYRING_SERVICE,
            &hcode_provider_account(&profile.id),
            &api_key,
        )
        .map_err(|err| anyhow::anyhow!("failed to save HCode provider API key: {err}"))?;
    Ok(Some(api_key))
}

fn existing_runtime_selection(hcode_home: &Path) -> anyhow::Result<Option<(String, String)>> {
    let path = hcode_runtime_config_path(hcode_home);
    if !path.is_file() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path)
        .with_context(|| format!("failed to read HCode runtime config {}", path.display()))?;
    let provider_id = parse_runtime_model_provider(&raw);
    let model = parse_runtime_model(&raw);
    Ok(provider_id.zip(model))
}

fn parse_runtime_model(raw: &str) -> Option<String> {
    raw.lines().find_map(|line| {
        let line = line.trim();
        if !line.starts_with("model") || line.starts_with("model_provider") {
            return None;
        }
        let (_, value) = line.split_once('=')?;
        Some(value.trim().trim_matches('"').to_owned())
    })
}

fn restore_runtime_active_provider_if_needed(
    hcode_home: &Path,
    existing_active: Option<&(String, String)>,
) -> anyhow::Result<()> {
    let Some((active_provider, active_model)) = existing_active else {
        return Ok(());
    };
    let config = read_provider_config(&hcode_provider_config_path(hcode_home))?;
    let runtime = render_hcode_runtime_config(&config, active_provider, active_model)?;
    fs::write(hcode_runtime_config_path(hcode_home), runtime).with_context(|| {
        format!(
            "failed to write {}",
            hcode_runtime_config_path(hcode_home).display()
        )
    })?;
    Ok(())
}

fn runtime_config_from_existing_active(
    hcode_home: &Path,
    provider_config: &HcodeProviderConfig,
) -> anyhow::Result<String> {
    let existing = existing_runtime_selection(hcode_home)?;
    if let Some((provider_id, model)) = existing {
        return render_hcode_runtime_config(provider_config, &provider_id, &model);
    }
    let provider = provider_config
        .providers
        .first()
        .context("HCode provider config has no providers")?;
    let model = provider
        .default_model
        .as_deref()
        .or_else(|| provider.models.first().map(|model| model.id.as_str()))
        .unwrap_or("hcode-coder-1m");
    render_hcode_runtime_config(provider_config, &provider.id, model)
}

fn render_hcode_runtime_config(
    provider_config: &HcodeProviderConfig,
    active_provider_id: &str,
    active_model: &str,
) -> anyhow::Result<String> {
    let mut model_providers = BTreeMap::new();
    for provider in &provider_config.providers {
        let http_headers = provider.user_agent.as_ref().and_then(|user_agent| {
            let user_agent = user_agent.trim();
            (!user_agent.is_empty())
                .then(|| BTreeMap::from([("User-Agent".to_owned(), user_agent.to_owned())]))
        });
        model_providers.insert(
            hcode_provider_runtime_id(provider.id.as_str()),
            HcodeRuntimeProviderToml {
                name: provider.name.clone(),
                base_url: provider.base_url.clone(),
                env_key: provider.env_key.clone(),
                wire_api: HCODE_RUNTIME_WIRE_API.to_owned(),
                requires_openai_auth: false,
                http_headers,
            },
        );
    }
    toml::to_string(&HcodeRuntimeConfigToml {
        model_provider: hcode_provider_runtime_id(active_provider_id),
        model: active_model.to_owned(),
        model_providers,
    })
    .context("failed to serialize HCode runtime config")
}

fn prompt_hcode_provider_setup() -> anyhow::Result<HcodeProviderSetupSelection> {
    let options = built_in_provider_templates();
    println!("HCode 首次启动需要先配置模型厂商。\n");
    let selected_index = prompt_for_provider_index(&options)?;
    let option = &options[selected_index];
    let fallback_model = option.default_model.as_deref().unwrap_or("hcode-coder-1m");
    let is_custom_relay = option.id == "custom-relay";
    let base_url = if is_custom_relay {
        prompt_with_default(
            "Base URL",
            option
                .base_url
                .as_deref()
                .unwrap_or("https://api.example.com/v1"),
        )?
    } else {
        option
            .base_url
            .clone()
            .unwrap_or_else(|| "https://api.example.com/v1".to_owned())
    };
    let user_agent = if is_custom_relay {
        prompt_optional_with_default("User-Agent", "HCode/1.0")?
    } else {
        None
    };
    let api_key = prompt_or_load_provider_api_key(option, None, &DefaultKeyringStore)?;
    let models = if is_custom_relay {
        prompt_custom_relay_models(
            &base_url,
            user_agent.as_deref(),
            api_key.as_deref(),
            fallback_model,
        )?
    } else {
        discover_models_or_template(option, &base_url, user_agent.as_deref(), api_key.as_deref())
    };
    let default_model = models
        .first()
        .cloned()
        .unwrap_or_else(|| fallback_model.to_owned());
    let context_window = if is_custom_relay {
        Some(prompt_optional_u32_with_default(
            "上下文窗口 tokens",
            default_context_window_for_setup(option),
        )?)
    } else {
        option.default_context_window
    };
    let context_quota = if is_custom_relay {
        Some(prompt_optional_u32_with_default(
            "上下文额度 tokens",
            default_context_window_for_setup(option),
        )?)
    } else {
        option.context_quota
    };

    Ok(HcodeProviderSetupSelection {
        provider_id: option.id.to_owned(),
        provider_name: None,
        base_url,
        models,
        default_model,
        context_window,
        context_quota,
        access_method: option.access_method,
        user_agent,
        api_key,
    })
}

fn prompt_for_provider_index(options: &[HcodeProviderProfile]) -> anyhow::Result<usize> {
    if io::stdin().is_terminal() && io::stdout().is_terminal() {
        return prompt_for_provider_index_interactive(options);
    }

    loop {
        for (index, option) in options.iter().enumerate() {
            println!("{}. {}", index + 1, provider_choice_label(option));
        }
        let input = prompt_raw(&format!("选择厂商 [1-{}]", options.len()))?;
        let Ok(index) = input.parse::<usize>() else {
            eprintln!("请输入数字序号。\n");
            continue;
        };
        if (1..=options.len()).contains(&index) {
            return Ok(index - 1);
        }
        eprintln!("序号超出范围。\n");
    }
}

fn prompt_for_provider_index_interactive(
    options: &[HcodeProviderProfile],
) -> anyhow::Result<usize> {
    let _raw_mode = RawModeGuard::new()?;
    let mut selected = 0usize;
    render_provider_picker(options, selected)?;
    loop {
        let Event::Key(event) = read().context("failed to read provider picker key")? else {
            continue;
        };
        if event.kind != KeyEventKind::Press {
            continue;
        }
        match event.code {
            KeyCode::Up | KeyCode::Char('k') => {
                selected = selected.saturating_sub(1);
                render_provider_picker(options, selected)?;
            }
            KeyCode::Down | KeyCode::Char('j') => {
                selected = selected
                    .saturating_add(1)
                    .min(options.len().saturating_sub(1));
                render_provider_picker(options, selected)?;
            }
            KeyCode::Enter => {
                println!();
                return Ok(selected);
            }
            KeyCode::Char(ch) if ch.is_ascii_digit() => {
                let Some(index) = ch.to_digit(10).map(|value| value as usize) else {
                    continue;
                };
                if (1..=options.len()).contains(&index) {
                    println!();
                    return Ok(index - 1);
                }
            }
            KeyCode::Esc => anyhow::bail!("已取消 HCode 模型厂商选择"),
            _ => {}
        }
    }
}

fn render_provider_picker(options: &[HcodeProviderProfile], selected: usize) -> anyhow::Result<()> {
    print!("\x1b[2J\x1b[H");
    println!("选择模型厂商，上下箭头移动，Enter 确认。\n");
    for (index, option) in options.iter().enumerate() {
        let marker = if index == selected { ">" } else { " " };
        println!("{marker} {}. {}", index + 1, provider_choice_label(option));
    }
    io::stdout()
        .flush()
        .context("failed to flush provider picker")
}

fn provider_choice_label(option: &HcodeProviderProfile) -> String {
    let category = option
        .category
        .map(provider_category_label)
        .unwrap_or("未分组");
    format!(
        "{} [{} / {}]",
        option.name,
        category,
        provider_kind_label(option.kind),
    )
}

struct RawModeGuard;

impl RawModeGuard {
    fn new() -> anyhow::Result<Self> {
        enable_raw_mode().context("failed to enable raw mode")?;
        Ok(Self)
    }
}

impl Drop for RawModeGuard {
    fn drop(&mut self) {
        let _ = disable_raw_mode();
    }
}

fn prompt_custom_relay_models(
    base_url: &str,
    user_agent: Option<&str>,
    api_key: Option<&str>,
    fallback_model: &str,
) -> anyhow::Result<Vec<String>> {
    if let Some(api_key) = api_key {
        match discover_openai_compatible_models(base_url, api_key, user_agent) {
            Ok(result) => {
                println!(
                    "已从 {} 发现 {} 个模型，默认写入全部模型，默认模型为 {}。\n",
                    result.endpoint,
                    result.models.len(),
                    result.models[0]
                );
                return Ok(result.models);
            }
            Err(err) => {
                eprintln!("自动获取模型列表失败：{err}");
                eprintln!("将切换为手动填写模型 ID。\n");
            }
        }
    }
    prompt_model_list(fallback_model)
}

fn prompt_model_list(default_model: &str) -> anyhow::Result<Vec<String>> {
    let raw = prompt_with_default("模型 ID，多个用英文逗号分隔", default_model)?;
    Ok(parse_model_list(&raw, default_model))
}

fn prompt_optional_u32_with_default(label: &str, default_value: u32) -> anyhow::Result<u32> {
    loop {
        let raw = prompt_with_default(label, &default_value.to_string())?;
        match raw.parse::<u32>() {
            Ok(value) if value > 0 => return Ok(value),
            _ => eprintln!("请输入大于 0 的数字。\n"),
        }
    }
}

fn prompt_optional_with_default(
    label: &str,
    default_value: &str,
) -> anyhow::Result<Option<String>> {
    let value = prompt_with_default(label, default_value)?;
    Ok((!value.trim().is_empty()).then_some(value))
}

fn default_context_window_for_setup(option: &HcodeProviderProfile) -> u32 {
    option
        .default_context_window
        .or_else(|| option.models.first().and_then(|model| model.context_window))
        .unwrap_or(1_000_000)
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
        .context("failed to build model discovery HTTP client")?;
    let mut request = client.get(&endpoint).bearer_auth(api_key);
    if let Some(user_agent) = user_agent
        && !user_agent.trim().is_empty()
    {
        request = request.header(reqwest::header::USER_AGENT, user_agent);
    }
    let response = request
        .send()
        .with_context(|| format!("failed to request {endpoint}"))?
        .error_for_status()
        .with_context(|| format!("model discovery request to {endpoint} returned an error"))?;
    let payload = response
        .json::<ModelListResponse>()
        .with_context(|| format!("failed to parse model discovery response from {endpoint}"))?;
    let models = unique_models(payload.data.into_iter().map(|item| item.id));
    if models.is_empty() {
        anyhow::bail!("{endpoint} returned no model ids");
    }
    Ok(ModelDiscoveryResult { models, endpoint })
}

fn models_endpoint(base_url: &str) -> String {
    let trimmed = base_url.trim_end_matches('/');
    if trimmed.ends_with("/models") {
        trimmed.to_owned()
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
        unique.push(trimmed.to_owned());
    }
    unique
}

fn parse_model_list(raw: &str, fallback: &str) -> Vec<String> {
    let models = unique_models(raw.split(',').map(str::to_owned));
    if models.is_empty() {
        vec![fallback.to_owned()]
    } else {
        models
    }
}

fn prompt_with_default(label: &str, default_value: &str) -> anyhow::Result<String> {
    let input = prompt_raw(&format!("{label} [{default_value}]"))?;
    if input.trim().is_empty() {
        Ok(default_value.to_owned())
    } else {
        Ok(input)
    }
}

fn prompt_required_hidden(label: &str) -> anyhow::Result<String> {
    loop {
        let value = prompt_hidden(label)?;
        if !value.trim().is_empty() {
            return Ok(value);
        }
        eprintln!("该项不能为空。\n");
    }
}

fn prompt_raw(label: &str) -> anyhow::Result<String> {
    print!("{label}: ");
    io::stdout().flush().context("failed to flush stdout")?;
    let mut buffer = String::new();
    let bytes_read = io::stdin()
        .read_line(&mut buffer)
        .context("failed to read stdin")?;
    if bytes_read == 0 {
        anyhow::bail!("无法从当前终端读取 {label}，请在交互终端里运行 hcode init")
    }
    Ok(buffer.trim().to_owned())
}

fn prompt_hidden(label: &str) -> anyhow::Result<String> {
    prompt_raw(label)
}

fn codex_client_command(args: &[OsString]) -> anyhow::Result<Command> {
    if let Some(path) = env::var_os("HCODE_CODEX_BIN") {
        let mut command = Command::new(path);
        command.args(args);
        mark_hcode_resume_launcher(&mut command);
        return Ok(command);
    }

    if let Some(cargo) = env::var_os("CARGO") {
        let mut command = Command::new(cargo);
        command.args(["run", "--bin", "codex", "--"]);
        command.args(args);
        command.env(
            HCODE_RESUME_COMMAND_STYLE_ENV,
            HCODE_RESUME_COMMAND_STYLE_CARGO_RUN,
        );
        return Ok(command);
    }

    if let Some(path) = sibling_codex_binary()? {
        let mut command = Command::new(path);
        command.args(args);
        mark_hcode_resume_launcher(&mut command);
        return Ok(command);
    }

    let mut command = Command::new("codex");
    command.args(args);
    mark_hcode_resume_launcher(&mut command);
    Ok(command)
}

fn mark_hcode_resume_launcher(command: &mut Command) {
    if env::var_os("CARGO").is_some() {
        command.env(
            HCODE_RESUME_COMMAND_STYLE_ENV,
            HCODE_RESUME_COMMAND_STYLE_CARGO_RUN,
        );
    }
}

fn sibling_codex_binary() -> anyhow::Result<Option<PathBuf>> {
    let mut path = env::current_exe().context("failed to resolve current executable")?;
    path.set_file_name(codex_binary_name());
    Ok(path.is_file().then_some(path))
}

fn codex_binary_name() -> &'static OsStr {
    #[cfg(windows)]
    {
        OsStr::new("codex.exe")
    }
    #[cfg(not(windows))]
    {
        OsStr::new("codex")
    }
}

fn run_init(command: InitCommand) -> anyhow::Result<String> {
    let hcode_home = resolve_hcode_home()?;
    fs::create_dir_all(&hcode_home)
        .with_context(|| format!("failed to create HCODE_HOME {}", hcode_home.display()))?;

    if !command.force
        && let Some(existing) = detect_prepared_hcode_home(&hcode_home)?
    {
        return Ok(render_hcode_init_summary(
            &hcode_home,
            &existing,
            /*created*/ false,
        ));
    }

    let selection = init_selection_from_command(command)?;
    let prepared = apply_hcode_provider_setup(&hcode_home, &selection)?;
    Ok(render_hcode_init_summary(
        &hcode_home,
        &prepared,
        /*created*/ true,
    ))
}

fn init_selection_from_command(
    command: InitCommand,
) -> anyhow::Result<HcodeProviderSetupSelection> {
    let Some(provider_id) = command.provider else {
        return prompt_hcode_provider_setup();
    };
    let option = built_in_provider_templates()
        .into_iter()
        .find(|option| option.id == provider_id)
        .with_context(|| format!("unknown HCode provider `{provider_id}`"))?;
    let is_custom_relay = option.id == "custom-relay";
    let base_url = command
        .base_url
        .or_else(|| is_custom_relay.then(|| option.base_url.clone()).flatten())
        .or_else(|| option.base_url.clone())
        .unwrap_or_else(|| "https://api.example.com/v1".to_owned());
    let user_agent = is_custom_relay.then_some(command.user_agent).flatten();
    let api_key = prompt_or_load_provider_api_key(&option, None, &DefaultKeyringStore)?;
    let fallback_model = option
        .default_model
        .as_deref()
        .or_else(|| option.models.first().map(|model| model.id.as_str()))
        .unwrap_or("hcode-coder-1m");
    let models = if !is_custom_relay && command.model.is_empty() {
        discover_models_or_template(
            &option,
            &base_url,
            user_agent.as_deref(),
            api_key.as_deref(),
        )
    } else if !is_custom_relay {
        parse_model_list(&command.model.join(","), fallback_model)
    } else if command.model.is_empty() {
        match api_key.as_deref() {
            Some(api_key) => {
                match discover_openai_compatible_models(&base_url, api_key, user_agent.as_deref()) {
                    Ok(result) => result.models,
                    Err(err) => {
                        eprintln!("自动获取模型列表失败：{err}");
                        eprintln!("未传入 --model，继续使用默认模型 {fallback_model}。\n");
                        vec![fallback_model.to_owned()]
                    }
                }
            }
            None => vec![fallback_model.to_owned()],
        }
    } else {
        parse_model_list(&command.model.join(","), fallback_model)
    };
    let default_model = models
        .first()
        .cloned()
        .unwrap_or_else(|| fallback_model.to_owned());
    let context_window = if is_custom_relay {
        command
            .context_window
            .or(option.default_context_window)
            .or_else(|| option.models.first().and_then(|model| model.context_window))
    } else {
        option
            .default_context_window
            .or_else(|| option.models.first().and_then(|model| model.context_window))
    };
    let context_quota = if is_custom_relay {
        command
            .context_quota
            .or(option.context_quota)
            .or_else(|| option.models.first().and_then(|model| model.context_quota))
    } else {
        option
            .context_quota
            .or_else(|| option.models.first().and_then(|model| model.context_quota))
    };
    Ok(HcodeProviderSetupSelection {
        provider_id,
        provider_name: command.name,
        base_url,
        models,
        default_model,
        context_window,
        context_quota,
        access_method: option.access_method,
        user_agent,
        api_key,
    })
}

fn template_model_ids(option: &HcodeProviderProfile, fallback_model: &str) -> Vec<String> {
    let mut models = option
        .models
        .iter()
        .map(|model| model.id.trim())
        .filter(|model| !model.is_empty())
        .map(ToOwned::to_owned)
        .collect::<Vec<_>>();
    if models.is_empty() {
        models.push(fallback_model.to_owned());
    }
    models
}

fn discover_models_or_template(
    option: &HcodeProviderProfile,
    base_url: &str,
    user_agent: Option<&str>,
    api_key: Option<&str>,
) -> Vec<String> {
    let fallback_model = option.default_model.as_deref().unwrap_or("hcode-coder-1m");
    let template_models = template_model_ids(option, fallback_model);
    let Some(api_key) = api_key else {
        return template_models;
    };

    match discover_openai_compatible_models(base_url, api_key, user_agent) {
        Ok(result) => {
            println!(
                "已从 {} 发现 {} 个模型；将和 HCode 内置模型合并写入。\n",
                result.endpoint,
                result.models.len(),
            );
            merge_model_ids(
                template_models,
                result
                    .models
                    .into_iter()
                    .map(|model| normalize_discovered_model_id(option.id.as_str(), &model)),
            )
        }
        Err(err) => {
            eprintln!("自动获取模型列表失败：{err}");
            eprintln!("继续使用 HCode 内置模型列表。\n");
            template_models
        }
    }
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
        models.push(trimmed.to_owned());
    }
    models
}

fn normalize_discovered_model_id(provider_id: &str, model: &str) -> String {
    if provider_id == "deepseek" {
        match model.trim() {
            "deepseek-chat" => return "deepseek-v4-pro".to_owned(),
            "deepseek-reasoner" => return "deepseek-v4-flash".to_owned(),
            _ => {}
        }
    }
    model.to_owned()
}

fn render_hcode_init_summary(
    hcode_home: &Path,
    prepared: &PreparedHcodeClientHome,
    created: bool,
) -> String {
    let mut output = String::new();
    output.push_str("# HCode 初始化结果\n\n");
    output.push_str("- 状态: ");
    output.push_str(if created { "已写入" } else { "已存在" });
    output.push('\n');
    output.push_str("- HCODE_HOME: ");
    output.push_str(&render_path(hcode_home));
    output.push('\n');
    output.push_str("- Runtime config: ");
    output.push_str(&render_path(&hcode_runtime_config_path(hcode_home)));
    output.push('\n');
    output.push_str("- Provider config: ");
    output.push_str(&render_path(&hcode_provider_config_path(hcode_home)));
    output.push('\n');
    output.push_str("- Provider: hcode:");
    output.push_str(&prepared.provider_id);
    output.push('\n');
    output.push_str("- HCode 账号登录: 不使用\n");
    if let Some(env_key) = &prepared.env_key {
        output.push_str("- API Key env: ");
        output.push_str(env_key);
        output.push_str(" (由 hcode 启动时注入)\n");
    } else {
        output.push_str("- API Key env: 不需要\n");
    }
    output
}

fn render_provider_add_summary(hcode_home: &Path, provider_id: &str, activated: bool) -> String {
    let mut output = String::new();
    output.push_str("# HCode Provider 添加结果\n\n");
    output.push_str("- Provider: hcode:");
    output.push_str(provider_id);
    output.push('\n');
    output.push_str("- 状态: 已写入 providers.toml\n");
    output.push_str("- 当前默认: ");
    output.push_str(if activated {
        "已切换到该 provider"
    } else {
        "保持原 provider"
    });
    output.push('\n');
    output.push_str("- Provider config: ");
    output.push_str(&render_path(&hcode_provider_config_path(hcode_home)));
    output.push('\n');
    output.push_str("- Runtime config: ");
    output.push_str(&render_path(&hcode_runtime_config_path(hcode_home)));
    output.push('\n');
    output
}

fn run_project(command: ProjectCommand) -> anyhow::Result<String> {
    match command.command {
        ProjectSubcommand::Detect(args) => {
            let project = ProjectDetector::new(args.root).detect()?;
            Ok(render_detection_summary(&project))
        }
        ProjectSubcommand::Analyze(args) => {
            let report = ProjectAnalyzer::new(args.root).analyze()?;
            Ok(report.to_chinese_summary())
        }
    }
}

fn render_detection_summary(project: &codex_hcode_harmony::ProjectInfo) -> String {
    let mut lines = Vec::new();
    lines.push("# HCode Harmony 项目识别摘要".to_owned());
    lines.push(String::new());
    lines.push(format!(
        "- Harmony 项目: {}",
        if project.is_harmony_project {
            "是"
        } else {
            "否"
        }
    ));
    lines.push(format!("- 项目类型: {:?}", project.project_type));
    lines.push(format!(
        "- 项目根目录: {}",
        render_path(&project.project_root)
    ));
    lines.push(format!("- 模块数量: {}", project.modules.len()));
    lines.push(format!(
        "- 入口模块: {}",
        project.entry_module.as_deref().unwrap_or("未发现")
    ));
    lines.push(format!("- ArkTS 根目录数: {}", project.arkts_roots.len()));
    lines.push(format!("- 构建文件数: {}", project.build_files.len()));
    lines.push(format!("- 清单文件数: {}", project.manifest_files.len()));
    lines.push(format!("- 包配置数: {}", project.package_files.len()));
    lines.push(format!("- 特征数: {}", project.detected_features.len()));
    lines.push(format!("- 警告数: {}", project.warnings.len()));

    if !project.modules.is_empty() {
        lines.push(String::new());
        lines.push("## 模块".to_owned());
        for module in &project.modules {
            lines.push(format!(
                "- {} ({:?}) {}",
                module.name,
                module.module_type,
                render_path(&module.path)
            ));
        }
    }

    let mut output = lines.join("\n");
    output.push('\n');
    output
}

fn render_path(path: &std::path::Path) -> String {
    path.display().to_string().replace('\\', "/")
}

fn run_tools(command: ToolsCommand) -> anyhow::Result<String> {
    match command.command {
        ToolsSubcommand::Detect(args) => {
            let mut candidates = args.candidates;
            if !args.no_path_env {
                candidates.extend(path_env_candidates(env::var_os("PATH")));
            }

            let summary = HarmonyToolRegistry::detect_from_paths(args.workspace_root, &candidates);
            Ok(summary.to_chinese_summary())
        }
    }
}

fn run_diagnostics(command: DiagnosticsCommand) -> anyhow::Result<String> {
    match command.command {
        DiagnosticsSubcommand::Summarize(args) => {
            let result = command_result_from_args(args)?;
            Ok(result.to_chinese_summary())
        }
    }
}

fn run_migration(command: MigrationCommand) -> anyhow::Result<String> {
    match command.command {
        MigrationSubcommand::Detect(args) => {
            let source_project = SourceProjectDetector::new(args.source_root).detect()?;
            Ok(source_project.to_chinese_summary())
        }
        MigrationSubcommand::Plan(args) => {
            let report = MigrationAnalyzer::new(args.source_root, args.target_project).analyze()?;
            Ok(report.to_chinese_summary())
        }
    }
}

fn run_providers(command: ProvidersCommand) -> anyhow::Result<String> {
    match command.command {
        ProvidersSubcommand::Add(args) => run_provider_add(args),
        ProvidersSubcommand::RefreshModels(args) => run_provider_refresh_models(args),
        ProvidersSubcommand::ListDefaults => Ok(built_in_provider_catalog().to_chinese_summary()),
        ProvidersSubcommand::ValidateConfig(args) => {
            let config = read_provider_config(&args.config_file)?;
            Ok(validate_provider_config(&config).to_chinese_summary())
        }
        ProvidersSubcommand::Recommend(args) => {
            let config = match args.config_file {
                Some(path) => read_provider_config(&path)?,
                None => HcodeProviderConfig {
                    providers: built_in_provider_templates(),
                    task_strategy: Default::default(),
                },
            };
            let report = HcodeProviderRecommender::recommend(args.task.into(), &config);
            Ok(report.to_chinese_summary())
        }
    }
}

fn run_provider_add(args: ProviderAddArgs) -> anyhow::Result<String> {
    let hcode_home = resolve_hcode_home()?;
    fs::create_dir_all(&hcode_home)
        .with_context(|| format!("failed to create HCODE_HOME {}", hcode_home.display()))?;
    let existing_active = existing_runtime_selection(&hcode_home)?;

    let option = built_in_provider_templates()
        .into_iter()
        .find(|option| option.id == args.provider)
        .with_context(|| format!("unknown HCode provider `{}`", args.provider))?;
    let base_url = args
        .base_url
        .or_else(|| option.base_url.clone())
        .unwrap_or_else(|| "https://api.example.com/v1".to_owned());
    let api_key = prompt_or_load_provider_api_key(&option, None, &DefaultKeyringStore)?;
    let fallback_model = option
        .default_model
        .as_deref()
        .or_else(|| option.models.first().map(|model| model.id.as_str()))
        .unwrap_or("hcode-coder-1m");
    let models = if args.model.is_empty() {
        discover_models_or_template(
            &option,
            &base_url,
            args.user_agent.as_deref(),
            api_key.as_deref(),
        )
    } else {
        parse_model_list(&args.model.join(","), fallback_model)
    };
    let default_model = models
        .first()
        .cloned()
        .unwrap_or_else(|| fallback_model.to_owned());

    let selection = HcodeProviderSetupSelection {
        provider_id: option.id,
        provider_name: args.name,
        base_url,
        models,
        default_model,
        context_window: args.context_window.or(option.default_context_window),
        context_quota: args.context_quota.or(option.context_quota),
        access_method: option.access_method,
        user_agent: args.user_agent,
        api_key,
    };
    let prepared = apply_hcode_provider_setup(&hcode_home, &selection)?;
    if !args.activate {
        restore_runtime_active_provider_if_needed(&hcode_home, existing_active.as_ref())?;
    }

    Ok(render_provider_add_summary(
        &hcode_home,
        prepared.provider_id.as_str(),
        args.activate,
    ))
}

fn run_provider_refresh_models(args: ProviderRefreshModelsArgs) -> anyhow::Result<String> {
    let hcode_home = resolve_hcode_home()?;
    let provider_path = hcode_provider_config_path(&hcode_home);
    let mut config = read_provider_config(&provider_path)?;
    let index = config
        .providers
        .iter()
        .position(|profile| profile.id == args.provider)
        .with_context(|| {
            format!(
                "HCode provider `{}` not found in providers.toml",
                args.provider
            )
        })?;
    let mut profile = config.providers[index].clone();
    let api_key = prompt_or_load_provider_api_key(&profile, None, &DefaultKeyringStore)?
        .with_context(|| {
            format!(
                "HCode provider `{}` needs an API key before models can be refreshed",
                profile.id
            )
        })?;
    let base_url = profile
        .base_url
        .as_deref()
        .with_context(|| format!("HCode provider `{}` has no base_url", profile.id))?;
    let result =
        discover_openai_compatible_models(base_url, &api_key, profile.user_agent.as_deref())?;
    let merged_models = merge_model_ids(
        profile
            .models
            .iter()
            .map(|model| model.id.clone())
            .collect(),
        result
            .models
            .into_iter()
            .map(|model| normalize_discovered_model_id(profile.id.as_str(), &model)),
    );
    profile.models = provider_models_from_ids(
        &profile,
        &merged_models,
        profile.default_context_window,
        profile.context_quota,
    );
    if profile.default_model.is_none() {
        profile.default_model = profile.models.first().map(|model| model.id.clone());
    }
    config.providers[index] = profile;
    let updated = toml::to_string(&config).context("failed to serialize HCode provider config")?;
    fs::write(&provider_path, updated)
        .with_context(|| format!("failed to write {}", provider_path.display()))?;

    let runtime = runtime_config_from_existing_active(&hcode_home, &config)?;
    fs::write(hcode_runtime_config_path(&hcode_home), runtime).with_context(|| {
        format!(
            "failed to write {}",
            hcode_runtime_config_path(&hcode_home).display()
        )
    })?;

    Ok(format!(
        "# HCode 模型刷新结果\n\n- Provider: hcode:{}\n- 来源: {}\n- 模型数量: {}\n- Provider config: {}\n",
        args.provider,
        result.endpoint,
        merged_models.len(),
        render_path(&provider_path)
    ))
}

fn run_docs(command: DocsCommand) -> anyhow::Result<String> {
    match command.command {
        DocsSubcommand::Sync(args) => {
            let request = OpenHarmonyDocsSyncRequest::new(args.target_dir)
                .repository(args.repo_url)
                .branch(args.branch);
            let plan = plan_openharmony_docs_sync(&request);
            if args.dry_run {
                return Ok(plan.to_chinese_summary());
            }

            execute_sync_plan(&plan)
        }
        DocsSubcommand::Index(args) => {
            let mut request = OpenHarmonyDocsIndexRequest::new(args.source_root, args.output_dir)
                .source_repository(args.source_url);
            if let Some(commit) = args.commit {
                request = request.source_commit(commit);
            }
            Ok(index_openharmony_docs(&request)?.to_chinese_summary())
        }
        DocsSubcommand::Search(args) => {
            let report = search_openharmony_docs(
                &OpenHarmonyDocsSearchRequest::new(args.index_dir, args.query).limit(args.limit),
            )?;
            Ok(report.to_chinese_summary())
        }
    }
}

fn execute_sync_plan(plan: &OpenHarmonyDocsSyncPlan) -> anyhow::Result<String> {
    if let Some(parent) = plan.target_dir.parent() {
        fs::create_dir_all(parent)
            .with_context(|| format!("failed to create {}", parent.display()))?;
    }

    let output = Command::new(&plan.command[0])
        .args(&plan.command[1..])
        .output()
        .with_context(|| format!("failed to execute {}", plan.command.join(" ")))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    if !output.status.success() {
        anyhow::bail!(
            "OpenHarmony docs sync failed with status {:?}\nstdout:\n{}\nstderr:\n{}",
            output.status.code(),
            stdout,
            stderr
        );
    }

    let mut summary = plan.to_chinese_summary();
    summary.push_str("## 执行结果\n");
    summary.push_str("- 状态: 成功\n");
    if !stdout.trim().is_empty() {
        summary.push_str("- stdout:\n");
        summary.push_str(stdout.trim());
        summary.push('\n');
    }
    if !stderr.trim().is_empty() {
        summary.push_str("- stderr:\n");
        summary.push_str(stderr.trim());
        summary.push('\n');
    }
    Ok(summary)
}

fn run_skills(command: SkillsCommand) -> anyhow::Result<String> {
    match command.command {
        SkillsSubcommand::Diagnostics(args) => {
            let result = command_result_from_args(args)?;
            let routing = HcodeSkillRouter::route_diagnostics(&result.to_diagnostics());
            Ok(routing.to_chinese_summary())
        }
        SkillsSubcommand::Project(args) => {
            let report = ProjectAnalyzer::new(args.root).analyze()?;
            let routing = HcodeSkillRouter::route_project_report(&report);
            Ok(routing.to_chinese_summary())
        }
        SkillsSubcommand::Migration(args) => {
            let report = MigrationAnalyzer::new(args.source_root, args.target_project).analyze()?;
            let routing = HcodeSkillRouter::route_migration_report(&report);
            Ok(routing.to_chinese_summary())
        }
    }
}

fn read_provider_config(path: &Path) -> anyhow::Result<HcodeProviderConfig> {
    let raw = fs::read_to_string(path)
        .with_context(|| format!("failed to read provider config {}", path.display()))?;
    parse_provider_config_toml(&raw)
        .with_context(|| format!("failed to parse provider config {}", path.display()))
}

fn command_result_from_args(args: DiagnosticsSummarizeArgs) -> anyhow::Result<ToolCommandResult> {
    let stdout = read_text_arg(args.stdout, args.stdout_file, "stdout")?;
    let stderr = read_text_arg(args.stderr, args.stderr_file, "stderr")?;
    let status = if args.exit_code == 0 {
        ToolCommandStatus::Succeeded
    } else {
        ToolCommandStatus::Failed
    };

    Ok(ToolCommandResult {
        tool: args.tool.into(),
        status,
        exit_code: Some(args.exit_code),
        stdout,
        stderr,
    })
}

fn read_text_arg(
    inline: Option<String>,
    file: Option<PathBuf>,
    label: &'static str,
) -> anyhow::Result<String> {
    match (inline, file) {
        (Some(text), None) => Ok(text),
        (None, Some(path)) => fs::read_to_string(&path)
            .with_context(|| format!("failed to read {label} file {}", path.display())),
        (None, None) => Ok(String::new()),
        (Some(_), Some(path)) => anyhow::bail!(
            "provide either --{label} or --{label}-file {}, not both",
            path.display()
        ),
    }
}

fn path_env_candidates(raw_path: Option<OsString>) -> Vec<PathBuf> {
    let Some(raw_path) = raw_path else {
        return Vec::new();
    };

    env::split_paths(&raw_path)
        .filter(|dir| !dir.as_os_str().is_empty())
        .flat_map(|dir| {
            HARMONY_TOOL_COMMANDS
                .iter()
                .map(move |command| dir.join(command))
        })
        .filter(|path| path.is_file())
        .collect()
}

impl From<ToolArg> for HarmonyToolKind {
    fn from(value: ToolArg) -> Self {
        match value {
            ToolArg::Hvigor => HarmonyToolKind::Hvigor,
            ToolArg::Ohpm => HarmonyToolKind::Ohpm,
            ToolArg::Hdc => HarmonyToolKind::Hdc,
            ToolArg::Hilog => HarmonyToolKind::Hilog,
        }
    }
}

impl From<ProviderTaskArg> for HcodeProviderTask {
    fn from(value: ProviderTaskArg) -> Self {
        match value {
            ProviderTaskArg::SourceAnalysis => HcodeProviderTask::SourceAnalysis,
            ProviderTaskArg::ArkTsFix => HcodeProviderTask::ArkTsFix,
            ProviderTaskArg::Documentation => HcodeProviderTask::Documentation,
            ProviderTaskArg::Migration => HcodeProviderTask::Migration,
            ProviderTaskArg::LogDiagnosis => HcodeProviderTask::LogDiagnosis,
            ProviderTaskArg::UiDesign => HcodeProviderTask::UiDesign,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use codex_keyring_store::tests::MockKeyringStore;
    use pretty_assertions::assert_eq;

    #[test]
    fn model_discovery_endpoint_appends_models_path() {
        assert_eq!(
            models_endpoint("https://relay.example.test/v1"),
            "https://relay.example.test/v1/models"
        );
        assert_eq!(
            models_endpoint("https://relay.example.test/v1/"),
            "https://relay.example.test/v1/models"
        );
        assert_eq!(
            models_endpoint("https://relay.example.test/v1/models"),
            "https://relay.example.test/v1/models"
        );
    }

    #[test]
    fn model_discovery_parser_keeps_unique_non_empty_ids() -> anyhow::Result<()> {
        let payload = serde_json::from_str::<ModelListResponse>(
            r#"{
                "data": [
                    { "id": " hcode-coder-1m " },
                    { "id": "" },
                    { "id": "hcode-coder-1m" },
                    { "id": "hcode-fast" }
                ]
            }"#,
        )?;

        assert_eq!(
            unique_models(payload.data.into_iter().map(|item| item.id)),
            vec!["hcode-coder-1m".to_owned(), "hcode-fast".to_owned()]
        );
        Ok(())
    }

    #[test]
    fn parse_model_list_deduplicates_manual_model_ids() {
        assert_eq!(
            parse_model_list(" hcode-coder-1m, hcode-fast, hcode-coder-1m ", "fallback"),
            vec!["hcode-coder-1m".to_owned(), "hcode-fast".to_owned()]
        );
        assert_eq!(
            parse_model_list("  ", "fallback"),
            vec!["fallback".to_owned()]
        );
    }

    #[test]
    fn diagnostics_summary_uses_selected_tool_and_log_content() -> anyhow::Result<()> {
        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "diagnostics",
            "summarize",
            "--tool",
            "hvigor",
            "--exit-code",
            "1",
            "--stderr",
            "ArkTS:ERROR File: entry/src/main/ets/pages/Index.ets:12:5\nCannot find name 'routeInfo'.",
        ])?)?;

        assert_eq!(
            output,
            concat!(
                "# HCode Harmony 命令诊断摘要\n",
                "\n",
                "- 工具: hvigor\n",
                "- 状态: failed\n",
                "- 退出码: 1\n",
                "- 诊断数: 1\n",
                "\n",
                "## Diagnostics\n",
                "- error / arkTsCompileError @ entry/src/main/ets/pages/Index.ets:12:5\n",
                "  - Cannot find name 'routeInfo'.\n",
            )
        );

        Ok(())
    }

    #[test]
    fn project_detect_renders_detector_summary() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        fs::write(root.join("build-profile.json5"), "{}")?;
        fs::write(root.join("hvigorfile.ts"), "export default {}")?;
        fs::create_dir_all(root.join("entry/src/main/ets"))?;
        fs::write(
            root.join("entry/src/main/module.json5"),
            r#"{"module":{"type":"entry"}}"#,
        )?;

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "project",
            "detect",
            &root.display().to_string(),
        ])?)?;

        assert!(output.contains("# HCode Harmony 项目识别摘要"));
        assert!(output.contains("- Harmony 项目: 是"));
        assert!(output.contains("- 模块数量: 1"));

        Ok(())
    }

    #[test]
    fn tools_detect_accepts_explicit_candidates_without_path_scan() -> anyhow::Result<()> {
        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "tools",
            "detect",
            "--workspace",
            "D:/Hcode/demo",
            "--no-path-env",
            "--candidate",
            "C:/Harmony/bin/hvigorw.bat",
            "--candidate",
            "C:/Harmony/bin/hdc.exe",
        ])?)?;

        assert!(output.contains("# HCode Harmony 工具链检测报告"));
        assert!(output.contains("- hvigor: 已发现"));
        assert!(output.contains("- hdc: 已发现"));
        assert!(output.contains("- ohpm: 未发现"));
        assert!(output.contains("- hilog: 未发现"));

        Ok(())
    }

    #[test]
    fn skills_route_diagnostics_recommends_hcode_skill_and_knowledge() -> anyhow::Result<()> {
        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "skills",
            "route-diagnostics",
            "--tool",
            "hilog",
            "--exit-code",
            "0",
            "--stdout",
            "07-07 12:00:01.234 100 200 E HCode: WebView load failed",
        ])?)?;

        assert!(output.contains("# HCode Skill 路由建议"));
        assert!(output.contains("- hcode-webview-debug"));
        assert!(output.contains("knowledge/hcode/debug/webview.md"));

        Ok(())
    }

    #[test]
    fn migration_detect_renders_source_project_summary() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        fs::write(root.join("pubspec.yaml"), "name: demo")?;
        fs::create_dir_all(root.join("lib"))?;
        fs::write(root.join("lib/main.dart"), "void main() {}")?;

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "migration",
            "detect",
            &root.display().to_string(),
        ])?)?;

        assert!(output.contains("# HCode 迁移源项目识别摘要"));
        assert!(output.contains("- 源技术栈: Flutter"));

        Ok(())
    }

    #[test]
    fn migration_plan_renders_target_mapping_summary() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        fs::write(root.join("app.json"), r#"{"pages":["pages/index/index"]}"#)?;
        fs::create_dir_all(root.join("pages/index"))?;
        fs::write(root.join("pages/index/index.wxml"), "<view />")?;

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "migration",
            "plan",
            &root.display().to_string(),
            "--target",
            &root.join("harmony-target").display().to_string(),
        ])?)?;

        assert!(output.contains("# HCode 迁移复刻报告"));
        assert!(output.contains("- 源技术栈: 小程序"));
        assert!(output.contains("- 路由映射: 1"));

        Ok(())
    }

    #[test]
    fn skills_route_migration_recommends_migration_skill() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        fs::write(
            root.join("package.json"),
            r#"{"dependencies":{"react-native":"0.75.0"}}"#,
        )?;
        fs::write(
            root.join("App.tsx"),
            "export default function App() { return null; }",
        )?;

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "skills",
            "route-migration",
            &root.display().to_string(),
            "--target",
            &root.join("harmony-target").display().to_string(),
        ])?)?;

        assert!(output.contains("# HCode Skill 路由建议"));
        assert!(output.contains("- hcode-migration"));
        assert!(output.contains("knowledge/hcode/migration/rules.md"));

        Ok(())
    }

    #[test]
    fn rejects_inline_and_file_for_same_stream() {
        let cli = match HcodeCli::try_parse_from([
            "hcode",
            "diagnostics",
            "summarize",
            "--tool",
            "ohpm",
            "--stdout",
            "inline",
            "--stdout-file",
            "stdout.log",
        ]) {
            Ok(cli) => cli,
            Err(err) => panic!("arguments should parse: {err}"),
        };
        let err = match run(cli) {
            Ok(output) => panic!("duplicate stdout source should fail, got {output}"),
            Err(err) => err,
        };

        assert!(
            err.to_string()
                .contains("provide either --stdout or --stdout-file")
        );
    }

    #[test]
    fn providers_list_defaults_renders_templates() -> anyhow::Result<()> {
        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "providers",
            "list-defaults",
        ])?)?;

        assert!(output.contains("# HCode 模型供应商默认模板"));
        assert!(output.contains("DeepSeek"));
        assert!(output.contains("Qwen"));

        Ok(())
    }

    #[test]
    fn providers_validate_config_rejects_inline_api_key() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let config_file = fixture.path().join("providers.toml");
        fs::write(
            &config_file,
            r#"
[[providers]]
id = "bad-provider"
name = "Bad Provider"
kind = "openAiCompatible"
base_url = "https://models.example.test/v1"
api_key = "sk-secret-value"
capabilities = ["code"]
"#,
        )?;

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "providers",
            "validate-config",
            &config_file.display().to_string(),
        ])?)?;

        assert!(output.contains("- 结果: 失败"));
        assert!(output.contains("field=api_key"));
        assert!(!output.contains("sk-secret-value"));

        Ok(())
    }

    #[test]
    fn providers_recommend_uses_config_task_strategy() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let config_file = fixture.path().join("providers.toml");
        fs::write(
            &config_file,
            r#"
[[providers]]
id = "enterprise"
name = "Enterprise Gateway"
kind = "enterpriseGateway"
base_url = "https://models.example.test/v1"
env_key = "HCODE_ENTERPRISE_KEY"
capabilities = ["reasoning", "code", "longContext"]

[[providers]]
id = "local"
name = "Local Model"
kind = "local"
base_url = "http://localhost:11434/v1"
capabilities = ["code"]

[task_strategy]
migration = ["local", "enterprise"]
"#,
        )?;

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "providers",
            "recommend",
            "--task",
            "migration",
            "--config",
            &config_file.display().to_string(),
        ])?)?;

        assert!(output.contains("# HCode 模型任务推荐"));
        assert!(output.contains("- 任务: 迁移复刻"));
        assert!(output.contains("- Local Model (local)"));
        assert!(output.contains("- Enterprise Gateway (enterprise)"));

        Ok(())
    }

    #[test]
    fn docs_index_and_search_openharmony_round_trip() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let source = fixture.path().join("openharmony-docs");
        let output = fixture.path().join("openharmony-index");
        let doc = source.join("zh-cn/application-dev/application-models/uiability.md");
        fs::create_dir_all(doc.parent().expect("doc has parent"))?;
        fs::write(
            &doc,
            concat!(
                "# UIAbility 生命周期\n",
                "\n",
                "![diagram](figures/lifecycle.png)\n",
                "\n",
                "Want 参数用于跨 Ability 传递页面启动信息。\n",
            ),
        )?;

        let index_output = run(HcodeCli::try_parse_from([
            "hcode",
            "docs",
            "index-openharmony",
            "--source",
            &source.display().to_string(),
            "--output",
            &output.display().to_string(),
            "--source-url",
            "https://gitee.com/openharmony/docs",
            "--commit",
            "abc123",
        ])?)?;

        assert!(index_output.contains("# HCode OpenHarmony 文档索引报告"));
        assert!(index_output.contains("- 文档数: 1"));
        assert!(index_output.contains("- 移除图片引用: 1"));

        let search_output = run(HcodeCli::try_parse_from([
            "hcode",
            "docs",
            "search-openharmony",
            "--index",
            &output.display().to_string(),
            "--query",
            "UIAbility Want",
        ])?)?;

        assert!(search_output.contains("# HCode OpenHarmony 文档搜索结果"));
        assert!(search_output.contains("- 命中数: 1"));
        assert!(search_output.contains("UIAbility 生命周期"));
        assert!(search_output.contains("zh-cn/application-dev/application-models/uiability.md"));
        assert!(search_output.contains("https://gitee.com/openharmony/docs/blob/abc123/"));

        Ok(())
    }

    #[test]
    fn docs_sync_openharmony_dry_run_renders_git_command() -> anyhow::Result<()> {
        let fixture = tempfile::tempdir()?;
        let target = fixture.path().join("external").join("openharmony-docs");

        let output = run(HcodeCli::try_parse_from([
            "hcode",
            "docs",
            "sync-openharmony",
            "--target",
            &target.display().to_string(),
            "--repo-url",
            "https://gitee.com/openharmony/docs",
            "--branch",
            "master",
            "--dry-run",
        ])?)?;

        assert!(output.contains("# HCode OpenHarmony 文档同步计划"));
        assert!(output.contains("- 动作: clone"));
        assert!(output.contains("git clone --depth 1 --branch master"));

        Ok(())
    }

    #[test]
    fn hcode_without_utility_subcommand_launches_client() {
        assert!(!is_hcode_utility_invocation(&[]));
        assert!(!is_hcode_utility_invocation(&[
            OsString::from("--model"),
            OsString::from("gpt-5")
        ]),);
        assert!(!is_hcode_utility_invocation(&[
            OsString::from("--resume"),
            OsString::from("1234")
        ]),);
        assert!(is_hcode_utility_invocation(&[OsString::from("project")]));
        assert!(is_hcode_utility_invocation(&[OsString::from("providers")]));
    }

    #[test]
    fn hcode_resume_flag_is_normalized_for_codex_client() {
        assert_eq!(
            normalize_hcode_client_args(&[OsString::from("--resume"), OsString::from("1234")]),
            vec![OsString::from("resume"), OsString::from("1234")]
        );
        assert_eq!(
            normalize_hcode_client_args(&[OsString::from("--resume=1234")]),
            vec![OsString::from("resume"), OsString::from("1234")]
        );
        assert_eq!(
            normalize_hcode_client_args(&[
                OsString::from("--resume"),
                OsString::from("--"),
                OsString::from("-starts-with-dash")
            ]),
            vec![
                OsString::from("resume"),
                OsString::from("--"),
                OsString::from("-starts-with-dash")
            ]
        );
    }

    #[test]
    fn hcode_default_home_is_hcode_directory() {
        let home = Path::new("C:/Users/alice");

        assert_eq!(default_hcode_home(home, None), home.join(".hcode"));
        assert_eq!(
            default_hcode_home(home, Some(OsString::from("D:/HCodeHome"))),
            PathBuf::from("D:/HCodeHome")
        );
    }

    #[test]
    fn prepare_hcode_home_creates_missing_directory() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");

        fs::create_dir_all(hcode_provider_dir(&hcode_home))?;
        fs::write(
            hcode_provider_config_path(&hcode_home),
            r#"
[[providers]]
id = "local-openai-compatible"
name = "本地 OpenAI 兼容模型"
kind = "local"
base_url = "http://localhost:11434/v1"
default_model = "qwen2.5-coder"
capabilities = ["code", "lowCost", "localExecution"]
"#,
        )?;
        fs::write(
            hcode_runtime_config_path(&hcode_home),
            r#"model_provider = "hcode:local-openai-compatible"
model = "qwen2.5-coder"
"#,
        )?;

        let prepared = prepare_hcode_home(&hcode_home)?;

        assert!(hcode_home.is_dir());
        assert_eq!(prepared.provider_id, "local-openai-compatible");
        Ok(())
    }

    #[test]
    fn provider_setup_writes_hcode_runtime_without_openai_auth() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");
        fs::create_dir_all(&hcode_home)?;
        let keyring = MockKeyringStore::default();

        let prepared = apply_hcode_provider_setup_with_store(
            &hcode_home,
            &HcodeProviderSetupSelection {
                provider_id: "deepseek".to_owned(),
                provider_name: None,
                base_url: "https://api.deepseek.com/v1".to_owned(),
                models: vec!["deepseek-v4-pro".to_owned()],
                default_model: "deepseek-v4-pro".to_owned(),
                context_window: Some(128_000),
                context_quota: Some(128_000),
                access_method: Some(HcodeProviderAccessMethod::OfficialApi),
                user_agent: None,
                api_key: Some("sk-hcode-test-secret".to_owned()),
            },
            &keyring,
        )?;

        let runtime_config = fs::read_to_string(hcode_runtime_config_path(&hcode_home))?;
        let provider_config = fs::read_to_string(hcode_provider_config_path(&hcode_home))?;

        assert_eq!(prepared.provider_id, "deepseek");
        assert_eq!(prepared.env_key.as_deref(), Some("HCODE_DEEPSEEK_API_KEY"));
        assert!(runtime_config.contains("model_provider = \"hcode:deepseek\""));
        assert!(runtime_config.contains("wire_api = \"chat_completions\""));
        assert!(!runtime_config.contains("wire_api = \"responses\""));
        assert!(runtime_config.contains("requires_openai_auth = false"));
        assert!(runtime_config.contains("env_key = \"HCODE_DEEPSEEK_API_KEY\""));
        assert!(provider_config.contains("id = \"deepseek\""));
        assert!(provider_config.contains("env_key = \"HCODE_DEEPSEEK_API_KEY\""));
        assert!(provider_config.contains("id = \"deepseek-v4-pro\""));
        assert!(provider_config.contains("id = \"deepseek-v4-flash\""));
        assert!(!runtime_config.contains("sk-hcode-test-secret"));
        assert!(!provider_config.contains("sk-hcode-test-secret"));
        assert_eq!(
            keyring
                .saved_value(&hcode_provider_account("deepseek"))
                .as_deref(),
            Some("sk-hcode-test-secret")
        );

        Ok(())
    }

    #[test]
    fn provider_setup_writes_custom_relay_models_context_and_user_agent() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");
        fs::create_dir_all(&hcode_home)?;
        let keyring = MockKeyringStore::default();

        apply_hcode_provider_setup_with_store(
            &hcode_home,
            &HcodeProviderSetupSelection {
                provider_id: "custom-relay".to_owned(),
                provider_name: Some("Team Relay".to_owned()),
                base_url: "https://relay.example.test/v1".to_owned(),
                models: vec!["hcode-coder-1m".to_owned(), "hcode-fast".to_owned()],
                default_model: "hcode-coder-1m".to_owned(),
                context_window: Some(1_000_000),
                context_quota: Some(800_000),
                access_method: Some(HcodeProviderAccessMethod::RelayGateway),
                user_agent: Some("HCode/1.0 TeamRelay".to_owned()),
                api_key: Some("sk-relay-secret".to_owned()),
            },
            &keyring,
        )?;

        let runtime_config = fs::read_to_string(hcode_runtime_config_path(&hcode_home))?;
        let provider_config = fs::read_to_string(hcode_provider_config_path(&hcode_home))?;

        assert!(runtime_config.contains("model_provider = \"hcode:custom-relay\""));
        assert!(runtime_config.contains("model = \"hcode-coder-1m\""));
        assert!(runtime_config.contains("User-Agent"));
        assert!(provider_config.contains("category = \"aggregatorRelay\""));
        assert!(provider_config.contains("access_method = \"relayGateway\""));
        assert!(provider_config.contains("default_context_window = 1000000"));
        assert!(provider_config.contains("context_quota = 800000"));
        assert!(provider_config.contains("id = \"hcode-coder-1m\""));
        assert!(provider_config.contains("id = \"hcode-fast\""));
        assert!(!provider_config.contains("sk-relay-secret"));
        assert_eq!(
            keyring
                .saved_value(&hcode_provider_account("custom-relay"))
                .as_deref(),
            Some("sk-relay-secret")
        );
        Ok(())
    }

    #[test]
    fn prepared_hcode_home_is_detected_and_runtime_is_normalized() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");
        fs::create_dir_all(hcode_provider_dir(&hcode_home))?;
        let provider_path = hcode_provider_config_path(&hcode_home);
        let runtime_path = hcode_runtime_config_path(&hcode_home);
        fs::write(
            &provider_path,
            r#"
[[providers]]
id = "qwen"
name = "Qwen"
kind = "qwen"
base_url = "https://dashscope.aliyuncs.com/compatible-mode/v1"
env_key = "HCODE_QWEN_API_KEY"
default_model = "qwen-coder-plus"
capabilities = ["code", "longContext"]
"#,
        )?;
        fs::write(
            &runtime_path,
            r#"model_provider = "hcode:qwen"
model = "qwen-coder-plus"
"#,
        )?;

        let prepared = prepare_hcode_home(&hcode_home)?;
        let runtime_after = fs::read_to_string(&runtime_path)?;
        let provider_after = fs::read_to_string(&provider_path)?;

        assert_eq!(prepared.provider_id, "qwen");
        assert_eq!(prepared.env_key.as_deref(), Some("HCODE_QWEN_API_KEY"));
        assert!(provider_after.contains("id = \"qwen\""));
        assert!(provider_after.contains("id = \"qwen-coder-plus\""));
        assert!(provider_after.contains("id = \"qwen-plus\""));
        assert!(runtime_after.contains("model_provider = \"hcode:qwen\""));
        assert!(runtime_after.contains("model = \"qwen-coder-plus\""));
        assert!(runtime_after.contains("[model_providers.\"hcode:qwen\"]"));
        assert!(runtime_after.contains("requires_openai_auth = false"));
        Ok(())
    }

    #[test]
    fn prepare_hcode_home_migrates_legacy_deepseek_model_ids() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");
        fs::create_dir_all(hcode_provider_dir(&hcode_home))?;
        fs::write(
            hcode_provider_config_path(&hcode_home),
            r#"
[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
env_key = "HCODE_DEEPSEEK_API_KEY"
default_model = "deepseek-chat"

[[providers.models]]
id = "deepseek-chat"

[[providers.models]]
id = "deepseek-reasoner"
"#,
        )?;
        fs::write(
            hcode_runtime_config_path(&hcode_home),
            r#"model_provider = "hcode:deepseek"
model = "deepseek-chat"
wire_api = "responses"
"#,
        )?;

        let prepared = prepare_hcode_home(&hcode_home)?;
        let runtime_after = fs::read_to_string(hcode_runtime_config_path(&hcode_home))?;
        let provider_after = fs::read_to_string(hcode_provider_config_path(&hcode_home))?;

        assert_eq!(prepared.provider_id, "deepseek");
        assert!(runtime_after.contains("model = \"deepseek-v4-pro\""));
        assert!(runtime_after.contains("wire_api = \"chat_completions\""));
        assert!(provider_after.contains("default_model = \"deepseek-v4-pro\""));
        assert!(provider_after.contains("id = \"deepseek-v4-pro\""));
        assert!(provider_after.contains("id = \"deepseek-v4-flash\""));
        Ok(())
    }

    #[test]
    fn prepare_hcode_home_backfills_missing_built_in_models() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");
        fs::create_dir_all(hcode_provider_dir(&hcode_home))?;
        fs::write(
            hcode_provider_config_path(&hcode_home),
            r#"
[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
env_key = "HCODE_DEEPSEEK_API_KEY"
default_model = "deepseek-v4-pro"

[[providers.models]]
id = "deepseek-v4-pro"
"#,
        )?;
        fs::write(
            hcode_runtime_config_path(&hcode_home),
            r#"model_provider = "hcode:deepseek"
model = "deepseek-v4-pro"
"#,
        )?;

        let prepared = prepare_hcode_home(&hcode_home)?;
        let provider_after = fs::read_to_string(hcode_provider_config_path(&hcode_home))?;

        assert_eq!(prepared.provider_id, "deepseek");
        assert!(provider_after.contains("id = \"deepseek-v4-pro\""));
        assert!(provider_after.contains("id = \"deepseek-v4-flash\""));
        Ok(())
    }

    #[test]
    fn hcode_provider_key_is_injected_for_codex_child_process() -> anyhow::Result<()> {
        let temp = tempfile::tempdir()?;
        let hcode_home = temp.path().join(".hcode");
        fs::create_dir_all(&hcode_home)?;
        let keyring = MockKeyringStore::default();
        apply_hcode_provider_setup_with_store(
            &hcode_home,
            &HcodeProviderSetupSelection {
                provider_id: "deepseek".to_owned(),
                provider_name: None,
                base_url: "https://api.deepseek.com/v1".to_owned(),
                models: vec!["deepseek-v4-pro".to_owned()],
                default_model: "deepseek-v4-pro".to_owned(),
                context_window: Some(128_000),
                context_quota: Some(128_000),
                access_method: Some(HcodeProviderAccessMethod::OfficialApi),
                user_agent: None,
                api_key: Some("sk-hcode-test-secret".to_owned()),
            },
            &keyring,
        )?;

        let mut command = Command::new("codex");
        inject_hcode_provider_env_with_store(&mut command, &hcode_home, "deepseek", &keyring)?;

        let env_value = command
            .get_envs()
            .find(|(key, _)| *key == OsStr::new("HCODE_DEEPSEEK_API_KEY"))
            .and_then(|(_, value)| value)
            .and_then(|value| value.to_str());
        assert_eq!(env_value, Some("sk-hcode-test-secret"));
        Ok(())
    }

    #[test]
    fn hcode_child_command_uses_hcode_for_home_and_project_config_dir() {
        let hcode_home = Path::new("C:/Users/alice/.hcode");
        let mut command = Command::new("codex");

        configure_hcode_child_command(&mut command, hcode_home);

        let envs = command
            .get_envs()
            .map(|(key, value)| {
                (
                    key.to_string_lossy().to_string(),
                    value.map(|value| value.to_string_lossy().to_string()),
                )
            })
            .collect::<BTreeMap<_, _>>();

        assert_eq!(
            envs.get("CODEX_HOME").and_then(|value| value.as_deref()),
            Some("C:/Users/alice/.hcode")
        );
        assert_eq!(
            envs.get("HCODE_HOME").and_then(|value| value.as_deref()),
            Some("C:/Users/alice/.hcode")
        );
        assert_eq!(
            envs.get("CODEX_PROJECT_CONFIG_DIR")
                .and_then(|value| value.as_deref()),
            Some(".hcode")
        );
        assert_eq!(
            envs.get(HCODE_BRANDED_ENV)
                .and_then(|value| value.as_deref()),
            Some("1")
        );
    }

    #[test]
    fn init_command_is_recognized_as_hcode_utility() {
        assert!(is_hcode_utility_invocation(&[OsString::from("init")]));
    }
}
