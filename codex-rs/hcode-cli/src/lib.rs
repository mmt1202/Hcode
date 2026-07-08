use std::env;
use std::ffi::OsString;
use std::fs;
use std::path::Path;
use std::path::PathBuf;
use std::process::Command;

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
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderRecommender;
use codex_hcode_provider::HcodeProviderTask;
use codex_hcode_provider::built_in_provider_catalog;
use codex_hcode_provider::built_in_provider_templates;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_provider::validate_provider_config;
use codex_hcode_skills::HcodeSkillRouter;
use codex_hcode_tools::HarmonyToolKind;
use codex_hcode_tools::HarmonyToolRegistry;
use codex_hcode_tools::ToolCommandResult;
use codex_hcode_tools::ToolCommandStatus;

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

#[derive(Debug, Parser)]
#[command(name = "hcode", about = "HCode local HarmonyOS development utilities")]
pub struct HcodeCli {
    #[command(subcommand)]
    command: HcodeCommand,
}

#[derive(Debug, Subcommand)]
enum HcodeCommand {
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
        HcodeCommand::Project(command) => run_project(command),
        HcodeCommand::Tools(command) => run_tools(command),
        HcodeCommand::Diagnostics(command) => run_diagnostics(command),
        HcodeCommand::Migration(command) => run_migration(command),
        HcodeCommand::Providers(command) => run_providers(command),
        HcodeCommand::Docs(command) => run_docs(command),
        HcodeCommand::Skills(command) => run_skills(command),
    }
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
}
