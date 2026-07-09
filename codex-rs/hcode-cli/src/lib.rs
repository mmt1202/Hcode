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
use codex_hcode_provider::HcodeModelCapability;
use codex_hcode_provider::HcodeProviderAccessMethod;
use codex_hcode_provider::HcodeProviderCategory;
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderModelProfile;
use codex_hcode_provider::HcodeProviderProfile;
use codex_hcode_provider::HcodeProviderRecommender;
use codex_hcode_provider::HcodeProviderTask;
use codex_hcode_provider::HcodeTaskStrategyConfig;
use codex_hcode_provider::built_in_provider_catalog;
use codex_hcode_provider::built_in_provider_templates;
use codex_hcode_provider::capability_label;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_provider::provider_access_method_label;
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
];

const HCODE_RUNTIME_CONFIG_FILE: &str = "config.toml";
const HCODE_PROVIDER_CONFIG_DIR: &str = "hcode";
const HCODE_PROVIDER_CONFIG_FILE: &str = "providers.toml";
const HCODE_KEYRING_SERVICE: &str = "hcode-provider-api-key";
const HCODE_PROVIDER_PREFIX: &str = "hcode:";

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
    }
}

pub fn is_hcode_utility_invocation(args: &[OsString]) -> bool {
    args.first()
        .and_then(|arg| arg.to_str())
        .is_some_and(|arg| HCODE_UTILITY_SUBCOMMANDS.contains(&arg))
}

pub fn default_hcode_home(home_dir: &Path, hcode_home: Option<OsString>) -> PathBuf {
    hcode_home
        .map(PathBuf::from)
        .unwrap_or_else(|| home_dir.join(".hcode"))
}

pub fn run_hcode_client(args: &[OsString]) -> anyhow::Result<ExitStatus> {
    let hcode_home = resolve_hcode_home()?;
    let prepared = prepare_hcode_home(&hcode_home)?;
    let mut command = codex_client_command(args)?;
    command.env("CODEX_HOME", &hcode_home);
    command.env("HCODE_HOME", &hcode_home);
    inject_hcode_provider_env(&mut command, &hcode_home, prepared.env_key.as_deref())?;
    command.status().context("failed to launch HCode client")
}

fn resolve_hcode_home() -> anyhow::Result<PathBuf> {
    let home_dir = user_home_dir().context("failed to resolve user home directory")?;
    Ok(default_hcode_home(&home_dir, env::var_os("HCODE_HOME")))
}

pub fn prepare_hcode_home(hcode_home: &Path) -> anyhow::Result<PreparedHcodeClientHome> {
    fs::create_dir_all(hcode_home)
        .with_context(|| format!("failed to create HCODE_HOME {}", hcode_home.display()))?;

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
    let profile = provider_config
        .providers
        .iter()
        .find(|profile| profile.id == provider_id)
        .with_context(|| format!("HCode provider `{provider_id}` not found in providers.toml"))?;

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
    env_key: Option<&str>,
) -> anyhow::Result<()> {
    let store = DefaultKeyringStore;
    inject_hcode_provider_env_with_store(command, hcode_home, env_key, &store)
}

fn inject_hcode_provider_env_with_store(
    command: &mut Command,
    hcode_home: &Path,
    env_key: Option<&str>,
    store: &dyn KeyringStore,
) -> anyhow::Result<()> {
    let Some(env_key) = env_key else {
        return Ok(());
    };
    if env::var_os(env_key).is_some() {
        return Ok(());
    }

    let prepared = detect_prepared_hcode_home(hcode_home)?
        .context("HCode provider config was expected but not found")?;
    let api_key = store
        .load(HCODE_KEYRING_SERVICE, &hcode_provider_account(&prepared.provider_id))
        .map_err(|err| anyhow::anyhow!("failed to load HCode provider API key: {err}"))?
        .with_context(|| {
            format!(
                "HCode provider `{}` is configured but no API key was found. Re-run `hcode` in an interactive terminal to update the provider key.",
                prepared.provider_id
            )
        })?;
    command.env(env_key, api_key);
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
    let option = HCODE_PROVIDER_SETUP_OPTIONS
        .iter()
        .find(|option| option.id == selection.provider_id)
        .with_context(|| format!("unknown HCode provider option `{}`", selection.provider_id))?;
    let provider_dir = hcode_provider_dir(hcode_home);
    fs::create_dir_all(&provider_dir)
        .with_context(|| format!("failed to create {}", provider_dir.display()))?;

    if let Some(api_key) = selection.api_key.as_deref() {
        store
            .save(
                HCODE_KEYRING_SERVICE,
                &hcode_provider_account(option.id),
                api_key,
            )
            .map_err(|err| anyhow::anyhow!("failed to save HCode provider API key: {err}"))?;
    }

    let provider_profile = HcodeProviderProfile {
        id: option.id.to_owned(),
        name: option.name.to_owned(),
        kind: option.kind,
        base_url: Some(selection.base_url.clone()),
        env_key: (!option.env_key.is_empty()).then(|| option.env_key.to_owned()),
        secret_ref: None,
        default_model: Some(selection.model.clone()),
        priority: Some(10),
        capabilities: option.capabilities.to_vec(),
        usage_notes: vec![format!("{} 启动向导生成", option.name)],
        api_key: None,
        bearer_token: None,
        experimental_bearer_token: None,
    };
    let provider_config = HcodeProviderConfig {
        providers: vec![provider_profile],
        task_strategy: HcodeTaskStrategyConfig::default(),
    };
    let provider_config_toml =
        toml::to_string(&provider_config).context("failed to serialize HCode provider config")?;
    fs::write(hcode_provider_config_path(hcode_home), provider_config_toml).with_context(|| {
        format!(
            "failed to write {}",
            hcode_provider_config_path(hcode_home).display()
        )
    })?;

    let runtime_config =
        render_hcode_runtime_config(option.id, &selection.base_url, &selection.model, option);
    fs::write(hcode_runtime_config_path(hcode_home), runtime_config).with_context(|| {
        format!(
            "failed to write {}",
            hcode_runtime_config_path(hcode_home).display()
        )
    })?;

    Ok(PreparedHcodeClientHome {
        provider_id: option.id.to_owned(),
        env_key: (!option.env_key.is_empty()).then(|| option.env_key.to_owned()),
    })
}

fn render_hcode_runtime_config(
    provider_id: &str,
    base_url: &str,
    model: &str,
    option: &HcodeProviderSetupOption,
) -> String {
    let mut config = String::new();
    config.push_str("model_provider = \"");
    config.push_str(HCODE_PROVIDER_PREFIX);
    config.push_str(provider_id);
    config.push_str("\"\n");
    config.push_str("model = \"");
    config.push_str(model);
    config.push_str("\"\n\n");
    config.push_str("[model_providers.\"");
    config.push_str(HCODE_PROVIDER_PREFIX);
    config.push_str(provider_id);
    config.push_str("\"]\n");
    config.push_str("name = \"");
    config.push_str(option.name);
    config.push_str("\"\n");
    config.push_str("base_url = \"");
    config.push_str(base_url);
    config.push_str("\"\n");
    if !option.env_key.is_empty() {
        config.push_str("env_key = \"");
        config.push_str(option.env_key);
        config.push_str("\"\n");
    }
    config.push_str("wire_api = \"responses\"\n");
    config.push_str("requires_openai_auth = false\n");
    config
}

fn prompt_hcode_provider_setup() -> anyhow::Result<HcodeProviderSetupSelection> {
    println!("HCode 首次启动需要先配置模型厂商。\n");
    for (index, option) in HCODE_PROVIDER_SETUP_OPTIONS.iter().enumerate() {
        let capabilities = option
            .capabilities
            .iter()
            .map(|capability| capability_label(*capability))
            .collect::<Vec<_>>()
            .join(" / ");
        println!(
            "{}. {} [{}]",
            index + 1,
            option.name,
            provider_kind_label(option.kind)
        );
        println!("   默认地址: {}", option.base_url);
        println!("   默认模型: {}", option.default_model);
        println!("   能力: {capabilities}");
    }

    let selected_index = prompt_for_provider_index()?;
    let option = &HCODE_PROVIDER_SETUP_OPTIONS[selected_index];
    let base_url = prompt_with_default("Base URL", option.base_url)?;
    let model = prompt_with_default("默认模型", option.default_model)?;
    let api_key = if option.env_key.is_empty() {
        None
    } else {
        Some(prompt_required_hidden(&format!("{} API Key", option.name))?)
    };

    Ok(HcodeProviderSetupSelection {
        provider_id: option.id.to_owned(),
        base_url,
        model,
        api_key,
    })
}

fn prompt_for_provider_index() -> anyhow::Result<usize> {
    loop {
        let input = prompt_raw(&format!(
            "选择厂商 [1-{}]",
            HCODE_PROVIDER_SETUP_OPTIONS.len()
        ))?;
        let Ok(index) = input.parse::<usize>() else {
            eprintln!("请输入数字序号。\n");
            continue;
        };
        if (1..=HCODE_PROVIDER_SETUP_OPTIONS.len()).contains(&index) {
            return Ok(index - 1);
        }
        eprintln!("序号超出范围。\n");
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
    io::stdin()
        .read_line(&mut buffer)
        .context("failed to read stdin")?;
    Ok(buffer.trim().to_owned())
}

fn prompt_hidden(label: &str) -> anyhow::Result<String> {
    prompt_raw(label)
}

fn codex_client_command(args: &[OsString]) -> anyhow::Result<Command> {
    if let Some(path) = env::var_os("HCODE_CODEX_BIN") {
        let mut command = Command::new(path);
        command.args(args);
        return Ok(command);
    }

    if let Some(path) = sibling_codex_binary()? {
        let mut command = Command::new(path);
        command.args(args);
        return Ok(command);
    }

    if let Some(cargo) = env::var_os("CARGO") {
        let mut command = Command::new(cargo);
        command.args(["run", "--bin", "codex", "--"]);
        command.args(args);
        return Ok(command);
    }

    let mut command = Command::new("codex");
    command.args(args);
    Ok(command)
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
    let option = HCODE_PROVIDER_SETUP_OPTIONS
        .iter()
        .find(|option| option.id == provider_id)
        .with_context(|| format!("unknown HCode provider `{provider_id}`"))?;
    let base_url = command
        .base_url
        .unwrap_or_else(|| option.base_url.to_owned());
    let model = command
        .model
        .unwrap_or_else(|| option.default_model.to_owned());
    let api_key = if option.env_key.is_empty() {
        None
    } else {
        Some(prompt_required_hidden(&format!("{} API Key", option.name))?)
    };
    Ok(HcodeProviderSetupSelection {
        provider_id,
        base_url,
        model,
        api_key,
    })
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
    output.push_str("- Codex/OpenAI 登录: 不使用\n");
    if let Some(env_key) = &prepared.env_key {
        output.push_str("- API Key env: ");
        output.push_str(env_key);
        output.push_str(" (由 hcode 启动时注入)\n");
    } else {
        output.push_str("- API Key env: 不需要\n");
    }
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
        assert!(is_hcode_utility_invocation(&[OsString::from("project")]));
        assert!(is_hcode_utility_invocation(&[OsString::from("providers")]));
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
                base_url: "https://api.deepseek.com/v1".to_owned(),
                model: "deepseek-chat".to_owned(),
                api_key: Some("sk-hcode-test-secret".to_owned()),
            },
            &keyring,
        )?;

        let runtime_config = fs::read_to_string(hcode_runtime_config_path(&hcode_home))?;
        let provider_config = fs::read_to_string(hcode_provider_config_path(&hcode_home))?;

        assert_eq!(prepared.provider_id, "deepseek");
        assert_eq!(prepared.env_key.as_deref(), Some("HCODE_DEEPSEEK_API_KEY"));
        assert!(runtime_config.contains("model_provider = \"hcode:deepseek\""));
        assert!(runtime_config.contains("requires_openai_auth = false"));
        assert!(runtime_config.contains("env_key = \"HCODE_DEEPSEEK_API_KEY\""));
        assert!(provider_config.contains("id = \"deepseek\""));
        assert!(provider_config.contains("env_key = \"HCODE_DEEPSEEK_API_KEY\""));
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
    fn prepared_hcode_home_is_detected_without_overwriting_existing_config() -> anyhow::Result<()> {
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
        let provider_before = fs::read_to_string(&provider_path)?;
        let runtime_before = fs::read_to_string(&runtime_path)?;

        let prepared = prepare_hcode_home(&hcode_home)?;

        assert_eq!(prepared.provider_id, "qwen");
        assert_eq!(prepared.env_key.as_deref(), Some("HCODE_QWEN_API_KEY"));
        assert_eq!(fs::read_to_string(&provider_path)?, provider_before);
        assert_eq!(fs::read_to_string(&runtime_path)?, runtime_before);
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
                base_url: "https://api.deepseek.com/v1".to_owned(),
                model: "deepseek-chat".to_owned(),
                api_key: Some("sk-hcode-test-secret".to_owned()),
            },
            &keyring,
        )?;

        let mut command = Command::new("codex");
        inject_hcode_provider_env_with_store(
            &mut command,
            &hcode_home,
            Some("HCODE_DEEPSEEK_API_KEY"),
            &keyring,
        )?;

        let env_value = command
            .get_envs()
            .find(|(key, _)| *key == OsStr::new("HCODE_DEEPSEEK_API_KEY"))
            .and_then(|(_, value)| value)
            .and_then(|value| value.to_str());
        assert_eq!(env_value, Some("sk-hcode-test-secret"));
        Ok(())
    }

    #[test]
    fn init_command_is_recognized_as_hcode_utility() {
        assert!(is_hcode_utility_invocation(&[OsString::from("init")]));
    }
}
