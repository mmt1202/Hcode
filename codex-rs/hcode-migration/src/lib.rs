//! Migration planning models for HCode multi-platform to HarmonyOS work.

use std::io;
use std::path::Path;
use std::path::PathBuf;

mod build_loop;
mod generator;
mod semantic;

pub use build_loop::MigrationBuildDiagnostic;
pub use build_loop::MigrationBuildFeedback;
pub use build_loop::MigrationBuildFeedbackAnalyzer;
pub use build_loop::MigrationBuildIssueKind;
pub use build_loop::MigrationBuildSeverity;
pub use generator::MigrationBuildCommand;
pub use generator::MigrationBuildStage;
pub use generator::MigrationContentEncoding;
pub use generator::MigrationGeneration;
pub use generator::MigrationPatchCandidate;
pub use generator::MigrationPatchKind;
pub use generator::RequirementCoverage;
pub use generator::VisualInteractionComparison;
pub use generator::VisualReviewStatus;
pub use generator::generate_semantic_migration;
pub use semantic::MigrationSemanticModel;
pub use semantic::PlatformCapability;
pub use semantic::PlatformCapabilityUse;
pub use semantic::SemanticApi;
pub use semantic::SemanticApiOperation;
pub use semantic::SemanticComponent;
pub use semantic::SemanticInteraction;
pub use semantic::SemanticNode;
pub use semantic::SemanticNodeKind;
pub use semantic::SemanticPage;
pub use semantic::SemanticProperty;
pub use semantic::SemanticResource;
pub use semantic::SemanticResourceKind;
pub use semantic::SemanticRoute;
pub use semantic::SemanticState;
pub use semantic::SemanticStorageKind;
pub use semantic::SemanticStorageOperation;
pub use semantic::SemanticValueType;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SourceStack {
    Unknown,
    Android,
    ReactNative,
    Flutter,
    MiniProgram,
    WebH5,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SourceFeature {
    AndroidManifest,
    GradleBuild,
    AndroidCompose,
    AndroidXmlLayout,
    ReactNativePackage,
    ReactNativeAppEntry,
    ReactNativeNativeModule,
    FlutterPubspec,
    FlutterLib,
    FlutterPlugin,
    MiniProgramAppJson,
    MiniProgramPages,
    MiniProgramStyles,
    WebPackage,
    WebIndexHtml,
    WebStyles,
    LocalizationResources,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationRiskLevel {
    Low,
    Medium,
    High,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationRisk {
    UnknownSourceStack,
    NativePlatformApis,
    CrossPlatformBridge,
    ComplexStateManagement,
    MissingRouteMap,
    ManualResourceReview,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationTaskKind {
    PageMapping,
    ComponentMapping,
    RouteMapping,
    ApiLayerMapping,
    StateManagementMapping,
    ResourceMigration,
    ManualReview,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SourceProjectInfo {
    pub source_root: PathBuf,
    pub source_stack: SourceStack,
    pub detected_features: Vec<SourceFeature>,
    pub pages: Vec<PathBuf>,
    pub components: Vec<PathBuf>,
    pub route_files: Vec<PathBuf>,
    pub api_files: Vec<PathBuf>,
    pub state_files: Vec<PathBuf>,
    pub resource_files: Vec<PathBuf>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationMapping {
    pub source: PathBuf,
    pub target: PathBuf,
    pub kind: MigrationTaskKind,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationTask {
    pub kind: MigrationTaskKind,
    pub title: String,
    pub source_paths: Vec<PathBuf>,
    pub target_hint: Option<PathBuf>,
    pub requires_manual_review: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationReport {
    pub source_project: SourceProjectInfo,
    pub target_project: PathBuf,
    pub page_mapping: Vec<MigrationMapping>,
    pub component_mapping: Vec<MigrationMapping>,
    pub route_mapping: Vec<MigrationMapping>,
    pub api_mapping: Vec<MigrationMapping>,
    pub state_mapping: Vec<MigrationMapping>,
    pub resource_mapping: Vec<MigrationMapping>,
    pub risk_level: MigrationRiskLevel,
    pub risks: Vec<MigrationRisk>,
    pub task_plan: Vec<MigrationTask>,
}

#[derive(Debug, Clone)]
pub struct MigrationAnalyzer {
    source_root: PathBuf,
    target_project: PathBuf,
}

impl MigrationAnalyzer {
    pub fn new(source_root: impl AsRef<Path>, target_project: impl AsRef<Path>) -> Self {
        Self {
            source_root: source_root.as_ref().to_path_buf(),
            target_project: target_project.as_ref().to_path_buf(),
        }
    }

    pub fn analyze(&self) -> io::Result<MigrationReport> {
        let source_project = SourceProjectDetector::new(&self.source_root).detect()?;
        let mut page_mapping = map_paths(
            &source_project.pages,
            &self.target_project,
            MigrationTaskKind::PageMapping,
            "entry/src/main/ets/pages",
        );
        let mut component_mapping = map_paths(
            &source_project.components,
            &self.target_project,
            MigrationTaskKind::ComponentMapping,
            "entry/src/main/ets/components",
        );
        let route_mapping = map_paths(
            &source_project.route_files,
            &self.target_project,
            MigrationTaskKind::RouteMapping,
            "entry/src/main/resources/base/profile",
        );
        let mut api_mapping = map_paths(
            &source_project.api_files,
            &self.target_project,
            MigrationTaskKind::ApiLayerMapping,
            "entry/src/main/ets/api",
        );
        let mut state_mapping = map_paths(
            &source_project.state_files,
            &self.target_project,
            MigrationTaskKind::StateManagementMapping,
            "entry/src/main/ets/state",
        );
        let mut resource_mapping = map_paths(
            &source_project.resource_files,
            &self.target_project,
            MigrationTaskKind::ResourceMigration,
            "entry/src/main/resources/base/media",
        );
        disambiguate_mapping_targets(&mut page_mapping);
        disambiguate_mapping_targets(&mut component_mapping);
        disambiguate_mapping_targets(&mut api_mapping);
        disambiguate_mapping_targets(&mut state_mapping);
        disambiguate_mapping_targets(&mut resource_mapping);

        let risks = migration_risks(&source_project);
        let risk_level = risk_level(&risks);
        let task_plan = migration_tasks(
            &page_mapping,
            &component_mapping,
            &route_mapping,
            &api_mapping,
            &state_mapping,
            &resource_mapping,
            &risks,
        );

        Ok(MigrationReport {
            source_project,
            target_project: self.target_project.clone(),
            page_mapping,
            component_mapping,
            route_mapping,
            api_mapping,
            state_mapping,
            resource_mapping,
            risk_level,
            risks,
            task_plan,
        })
    }
}

#[derive(Debug, Clone)]
pub struct SourceProjectDetector {
    root: PathBuf,
}

impl SourceProjectDetector {
    pub fn new(root: impl AsRef<Path>) -> Self {
        Self {
            root: root.as_ref().to_path_buf(),
        }
    }

    pub fn detect(&self) -> io::Result<SourceProjectInfo> {
        let mut detected_features = Vec::new();
        detect_root_features(&self.root, &mut detected_features);

        let files = collect_source_files(&self.root)?;
        detect_file_features(&files, &mut detected_features);
        let source_stack = classify_source_stack(&detected_features);
        let pages = classify_files(&files, source_stack, FileBucket::Page);
        let components = classify_files(&files, source_stack, FileBucket::Component);
        let route_files = classify_files(&files, source_stack, FileBucket::Route);
        let api_files = classify_files(&files, source_stack, FileBucket::Api);
        let state_files = classify_files(&files, source_stack, FileBucket::State);
        let resource_files = classify_files(&files, source_stack, FileBucket::Resource);

        Ok(SourceProjectInfo {
            source_root: self.root.clone(),
            source_stack,
            detected_features,
            pages,
            components,
            route_files,
            api_files,
            state_files,
            resource_files,
        })
    }
}

fn detect_file_features(files: &[PathBuf], features: &mut Vec<SourceFeature>) {
    for path in files {
        let normalized = render_path(path).to_ascii_lowercase();
        let extension = path
            .extension()
            .and_then(|value| value.to_str())
            .unwrap_or_default();
        if matches!(extension, "kt" | "kts")
            && std::fs::read_to_string(path).is_ok_and(|source| {
                source.contains("androidx.compose") || source.contains("@Composable")
            })
        {
            push_feature(features, SourceFeature::AndroidCompose);
        }
        if normalized.contains("/res/layout/") && extension == "xml" {
            push_feature(features, SourceFeature::AndroidXmlLayout);
        }
        if matches!(extension, "java" | "kt" | "m" | "mm" | "swift")
            && std::fs::read_to_string(path).is_ok_and(|source| {
                source.contains("ReactContextBaseJavaModule")
                    || source.contains("RCTBridgeModule")
                    || source.contains("NativeModules")
            })
        {
            push_feature(features, SourceFeature::ReactNativeNativeModule);
        }
        if extension == "dart"
            && std::fs::read_to_string(path).is_ok_and(|source| {
                source.contains("MethodChannel") || source.contains("EventChannel")
            })
        {
            push_feature(features, SourceFeature::FlutterPlugin);
        }
        if extension == "wxss" {
            push_feature(features, SourceFeature::MiniProgramStyles);
        }
        if matches!(extension, "css" | "scss" | "sass" | "less") {
            push_feature(features, SourceFeature::WebStyles);
        }
        if normalized.contains("/values-")
            || normalized.contains("/i18n/")
            || normalized.contains("/locales/")
            || matches!(extension, "arb")
        {
            push_feature(features, SourceFeature::LocalizationResources);
        }
    }
}

impl SourceProjectInfo {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();
        lines.push("# HCode 迁移源项目识别摘要".to_owned());
        lines.push(String::new());
        lines.push(format!("- 源项目: {}", render_path(&self.source_root)));
        lines.push(format!(
            "- 源技术栈: {}",
            source_stack_label(self.source_stack)
        ));
        lines.push(format!("- 检测特征数: {}", self.detected_features.len()));
        lines.push(format!("- 页面文件: {}", self.pages.len()));
        lines.push(format!("- 组件文件: {}", self.components.len()));
        lines.push(format!("- 路由文件: {}", self.route_files.len()));
        lines.push(format!("- API 文件: {}", self.api_files.len()));
        lines.push(format!("- 状态文件: {}", self.state_files.len()));
        lines.push(format!("- 资源文件: {}", self.resource_files.len()));

        if !self.detected_features.is_empty() {
            lines.push(String::new());
            lines.push("## 检测特征".to_owned());
            for feature in &self.detected_features {
                lines.push(format!("- {}", source_feature_label(*feature)));
            }
        }

        let mut output = lines.join("\n");
        output.push('\n');
        output
    }
}

impl MigrationReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();
        lines.push("# HCode 迁移复刻报告".to_owned());
        lines.push(String::new());
        lines.push("## 概览".to_owned());
        lines.push(format!(
            "- 源项目: {}",
            render_path(&self.source_project.source_root)
        ));
        lines.push(format!("- 目标项目: {}", render_path(&self.target_project)));
        lines.push(format!(
            "- 源技术栈: {}",
            source_stack_label(self.source_project.source_stack)
        ));
        lines.push(format!("- 风险等级: {}", risk_level_label(self.risk_level)));
        lines.push(format!("- 页面映射: {}", self.page_mapping.len()));
        lines.push(format!("- 组件映射: {}", self.component_mapping.len()));
        lines.push(format!("- 路由映射: {}", self.route_mapping.len()));
        lines.push(format!("- API 映射: {}", self.api_mapping.len()));
        lines.push(format!("- 状态映射: {}", self.state_mapping.len()));
        lines.push(format!("- 资源映射: {}", self.resource_mapping.len()));
        lines.push(String::new());
        render_mapping_section(&mut lines, "页面映射", &self.page_mapping);
        render_mapping_section(&mut lines, "组件映射", &self.component_mapping);
        render_mapping_section(&mut lines, "路由映射", &self.route_mapping);
        render_mapping_section(&mut lines, "API 映射", &self.api_mapping);
        render_mapping_section(&mut lines, "状态映射", &self.state_mapping);
        render_mapping_section(&mut lines, "资源映射", &self.resource_mapping);
        render_risks(&mut lines, &self.risks);
        lines.push(String::new());
        render_tasks(&mut lines, &self.task_plan);

        let mut output = lines.join("\n");
        output.push('\n');
        output
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum FileBucket {
    Page,
    Component,
    Route,
    Api,
    State,
    Resource,
}

fn detect_root_features(root: &Path, features: &mut Vec<SourceFeature>) {
    if root.join("AndroidManifest.xml").is_file()
        || root.join("app/src/main/AndroidManifest.xml").is_file()
    {
        push_feature(features, SourceFeature::AndroidManifest);
    }
    if root.join("build.gradle").is_file()
        || root.join("build.gradle.kts").is_file()
        || root.join("settings.gradle").is_file()
        || root.join("settings.gradle.kts").is_file()
    {
        push_feature(features, SourceFeature::GradleBuild);
    }
    if root.join("package.json").is_file() {
        push_feature(features, SourceFeature::WebPackage);
        if package_json_mentions(root, "react-native") {
            push_feature(features, SourceFeature::ReactNativePackage);
            if root.join("index.js").is_file()
                || root.join("App.js").is_file()
                || root.join("App.tsx").is_file()
            {
                push_feature(features, SourceFeature::ReactNativeAppEntry);
            }
        }
    }
    if root.join("pubspec.yaml").is_file() {
        push_feature(features, SourceFeature::FlutterPubspec);
    }
    if root.join("lib").is_dir() && root.join("lib/main.dart").is_file() {
        push_feature(features, SourceFeature::FlutterLib);
    }
    if root.join("app.json").is_file() || root.join("project.config.json").is_file() {
        push_feature(features, SourceFeature::MiniProgramAppJson);
    }
    if root.join("pages").is_dir() {
        push_feature(features, SourceFeature::MiniProgramPages);
    }
    if root.join("index.html").is_file() || root.join("public/index.html").is_file() {
        push_feature(features, SourceFeature::WebIndexHtml);
    }
}

fn package_json_mentions(root: &Path, needle: &str) -> bool {
    std::fs::read_to_string(root.join("package.json"))
        .map(|content| content.contains(needle))
        .unwrap_or(false)
}

fn classify_source_stack(features: &[SourceFeature]) -> SourceStack {
    if features.contains(&SourceFeature::ReactNativePackage)
        || features.contains(&SourceFeature::ReactNativeAppEntry)
    {
        SourceStack::ReactNative
    } else if features.contains(&SourceFeature::FlutterPubspec)
        || features.contains(&SourceFeature::FlutterLib)
    {
        SourceStack::Flutter
    } else if features.contains(&SourceFeature::AndroidManifest)
        || features.contains(&SourceFeature::GradleBuild)
    {
        SourceStack::Android
    } else if features.contains(&SourceFeature::MiniProgramAppJson)
        || features.contains(&SourceFeature::MiniProgramPages)
    {
        SourceStack::MiniProgram
    } else if features.contains(&SourceFeature::WebPackage)
        || features.contains(&SourceFeature::WebIndexHtml)
    {
        SourceStack::WebH5
    } else {
        SourceStack::Unknown
    }
}

pub(crate) fn collect_source_files(root: &Path) -> io::Result<Vec<PathBuf>> {
    if !root.is_dir() {
        return Ok(Vec::new());
    }

    let mut files = Vec::new();
    let mut dirs = vec![root.to_path_buf()];
    while let Some(dir) = dirs.pop() {
        let mut entries = Vec::new();
        for entry in std::fs::read_dir(&dir)? {
            entries.push(entry?);
        }
        entries.sort_by_key(std::fs::DirEntry::path);
        for entry in entries {
            let path = entry.path();
            let file_type = entry.file_type()?;
            if file_type.is_dir() && should_descend(&path) {
                dirs.push(path);
            } else if file_type.is_file() {
                files.push(path);
            }
        }
    }
    files.sort();
    Ok(files)
}

fn should_descend(path: &Path) -> bool {
    !path.components().any(|component| {
        component.as_os_str().to_str().is_some_and(|name| {
            matches!(
                name,
                "node_modules" | ".git" | "build" | ".gradle" | ".dart_tool"
            )
        })
    })
}

fn classify_files(files: &[PathBuf], stack: SourceStack, bucket: FileBucket) -> Vec<PathBuf> {
    files
        .iter()
        .filter(|path| file_matches_bucket(path, stack, bucket))
        .cloned()
        .collect()
}

fn file_matches_bucket(path: &Path, stack: SourceStack, bucket: FileBucket) -> bool {
    match bucket {
        FileBucket::Page => is_page_file(path, stack),
        FileBucket::Component => is_component_file(path, stack),
        FileBucket::Route => is_route_file(path, stack),
        FileBucket::Api => has_any_component(
            path,
            &["api", "apis", "service", "services", "network", "http"],
        ),
        FileBucket::State => has_any_component(
            path,
            &[
                "state",
                "states",
                "store",
                "stores",
                "redux",
                "bloc",
                "provider",
                "viewmodel",
            ],
        ),
        FileBucket::Resource => is_resource_file(path),
    }
}

fn is_page_file(path: &Path, stack: SourceStack) -> bool {
    match stack {
        SourceStack::Android => has_component(path, "activity") || has_component(path, "fragment"),
        SourceStack::ReactNative | SourceStack::WebH5 => {
            has_any_component(path, &["pages", "screens", "routes", "views"])
                && has_extension(path, &["js", "jsx", "ts", "tsx"])
        }
        SourceStack::Flutter => {
            has_any_component(path, &["pages", "screens", "routes", "views"])
                && has_extension(path, &["dart"])
        }
        SourceStack::MiniProgram => {
            has_component(path, "pages") && has_extension(path, &["wxml", "js", "ts"])
        }
        SourceStack::Unknown => false,
    }
}

fn is_component_file(path: &Path, stack: SourceStack) -> bool {
    match stack {
        SourceStack::Android => has_any_component(path, &["widget", "view", "adapter"]),
        SourceStack::ReactNative | SourceStack::WebH5 => {
            has_any_component(path, &["components", "widgets"])
                && has_extension(path, &["js", "jsx", "ts", "tsx"])
        }
        SourceStack::Flutter => {
            has_any_component(path, &["components", "widgets"]) && has_extension(path, &["dart"])
        }
        SourceStack::MiniProgram => has_any_component(path, &["components", "component"]),
        SourceStack::Unknown => false,
    }
}

fn is_route_file(path: &Path, stack: SourceStack) -> bool {
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default();
    match stack {
        SourceStack::Android => {
            file_name == "AndroidManifest.xml" || file_name.contains("navigation")
        }
        SourceStack::ReactNative | SourceStack::WebH5 => {
            file_name.contains("router")
                || file_name.contains("navigation")
                || file_name.contains("routes")
        }
        SourceStack::Flutter => file_name.contains("router") || file_name.contains("routes"),
        SourceStack::MiniProgram => file_name == "app.json",
        SourceStack::Unknown => false,
    }
}

fn is_resource_file(path: &Path) -> bool {
    let extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default();
    matches!(
        extension,
        "css" | "scss" | "sass" | "less" | "arb" | "ttf" | "otf" | "woff" | "woff2"
    ) || has_any_component(path, &["i18n", "locales"])
        || has_any_component(
            path,
            &[
                "res", "assets", "asset", "images", "image", "public", "static",
            ],
        ) && !is_source_code_file(path)
}

fn is_source_code_file(path: &Path) -> bool {
    has_extension(
        path,
        &[
            "java", "kt", "js", "jsx", "ts", "tsx", "dart", "wxml", "wxss",
        ],
    )
}

fn map_paths(
    paths: &[PathBuf],
    target_project: &Path,
    kind: MigrationTaskKind,
    target_dir: &str,
) -> Vec<MigrationMapping> {
    paths
        .iter()
        .map(|source| MigrationMapping {
            source: source.clone(),
            target: target_project
                .join(target_dir)
                .join(target_stem(source, kind)),
            kind,
        })
        .collect()
}

fn target_stem(source: &Path, kind: MigrationTaskKind) -> String {
    let stem = source
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("Migrated");
    match kind {
        MigrationTaskKind::PageMapping => format!("{stem}.ets"),
        MigrationTaskKind::ComponentMapping => format!("{stem}.ets"),
        MigrationTaskKind::ApiLayerMapping => format!("{stem}Api.ets"),
        MigrationTaskKind::StateManagementMapping => format!("{stem}State.ets"),
        MigrationTaskKind::RouteMapping => "main_pages.json".to_owned(),
        MigrationTaskKind::ResourceMigration | MigrationTaskKind::ManualReview => source
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or(stem)
            .to_owned(),
    }
}

fn migration_risks(source: &SourceProjectInfo) -> Vec<MigrationRisk> {
    let mut risks = Vec::new();
    if source.source_stack == SourceStack::Unknown {
        risks.push(MigrationRisk::UnknownSourceStack);
    }
    if matches!(source.source_stack, SourceStack::Android) {
        risks.push(MigrationRisk::NativePlatformApis);
    }
    if matches!(
        source.source_stack,
        SourceStack::ReactNative | SourceStack::Flutter
    ) {
        risks.push(MigrationRisk::CrossPlatformBridge);
    }
    if source.route_files.is_empty() {
        risks.push(MigrationRisk::MissingRouteMap);
    }
    if !source.state_files.is_empty() {
        risks.push(MigrationRisk::ComplexStateManagement);
    }
    if !source.resource_files.is_empty() {
        risks.push(MigrationRisk::ManualResourceReview);
    }
    risks
}

fn risk_level(risks: &[MigrationRisk]) -> MigrationRiskLevel {
    if risks.contains(&MigrationRisk::UnknownSourceStack)
        || risks.contains(&MigrationRisk::NativePlatformApis)
    {
        MigrationRiskLevel::High
    } else if risks.is_empty() {
        MigrationRiskLevel::Low
    } else {
        MigrationRiskLevel::Medium
    }
}

fn migration_tasks(
    page_mapping: &[MigrationMapping],
    component_mapping: &[MigrationMapping],
    route_mapping: &[MigrationMapping],
    api_mapping: &[MigrationMapping],
    state_mapping: &[MigrationMapping],
    resource_mapping: &[MigrationMapping],
    risks: &[MigrationRisk],
) -> Vec<MigrationTask> {
    let mut tasks = Vec::new();
    if !page_mapping.is_empty() {
        tasks.push(task_from_mappings(
            MigrationTaskKind::PageMapping,
            "迁移页面骨架",
            page_mapping,
            false,
        ));
    }
    if !component_mapping.is_empty() {
        tasks.push(task_from_mappings(
            MigrationTaskKind::ComponentMapping,
            "迁移组件骨架",
            component_mapping,
            false,
        ));
    }
    if !route_mapping.is_empty() {
        tasks.push(task_from_mappings(
            MigrationTaskKind::RouteMapping,
            "迁移路由结构",
            route_mapping,
            false,
        ));
    }
    if !api_mapping.is_empty() {
        tasks.push(task_from_mappings(
            MigrationTaskKind::ApiLayerMapping,
            "迁移 API 层",
            api_mapping,
            true,
        ));
    }
    if !state_mapping.is_empty() {
        tasks.push(task_from_mappings(
            MigrationTaskKind::StateManagementMapping,
            "迁移状态管理",
            state_mapping,
            true,
        ));
    }
    if !resource_mapping.is_empty() {
        tasks.push(task_from_mappings(
            MigrationTaskKind::ResourceMigration,
            "迁移资源文件",
            resource_mapping,
            true,
        ));
    }
    if !risks.is_empty() {
        tasks.push(MigrationTask {
            kind: MigrationTaskKind::ManualReview,
            title: "人工处理迁移风险".to_owned(),
            source_paths: Vec::new(),
            target_hint: None,
            requires_manual_review: true,
        });
    }
    tasks
}

fn task_from_mappings(
    kind: MigrationTaskKind,
    title: &str,
    mappings: &[MigrationMapping],
    requires_manual_review: bool,
) -> MigrationTask {
    MigrationTask {
        kind,
        title: title.to_owned(),
        source_paths: mappings
            .iter()
            .map(|mapping| mapping.source.clone())
            .collect(),
        target_hint: mappings.first().map(|mapping| mapping.target.clone()),
        requires_manual_review,
    }
}

fn render_risks(lines: &mut Vec<String>, risks: &[MigrationRisk]) {
    lines.push("## 风险与人工处理点".to_owned());
    if risks.is_empty() {
        lines.push("- 暂未发现迁移风险".to_owned());
    } else {
        for risk in risks {
            lines.push(format!("- {}", risk_label(*risk)));
        }
    }
}

fn render_tasks(lines: &mut Vec<String>, tasks: &[MigrationTask]) {
    lines.push("## 迁移任务计划".to_owned());
    if tasks.is_empty() {
        lines.push("- 暂无可自动规划的迁移任务".to_owned());
    } else {
        for task in tasks {
            lines.push(format!("- {}", task.title));
            lines.push(format!("  - 类型: {}", task_kind_label(task.kind)));
            lines.push(format!("  - 源文件数: {}", task.source_paths.len()));
            lines.push(format!(
                "  - 人工复核: {}",
                if task.requires_manual_review {
                    "是"
                } else {
                    "否"
                }
            ));
            if let Some(target_hint) = &task.target_hint {
                lines.push(format!("  - 目标提示: {}", render_path(target_hint)));
            }
        }
    }
}

fn source_feature_label(feature: SourceFeature) -> &'static str {
    match feature {
        SourceFeature::AndroidManifest => "AndroidManifest.xml",
        SourceFeature::GradleBuild => "Gradle 构建文件",
        SourceFeature::AndroidCompose => "Android Jetpack Compose",
        SourceFeature::AndroidXmlLayout => "Android XML 布局",
        SourceFeature::ReactNativePackage => "react-native package.json 依赖",
        SourceFeature::ReactNativeAppEntry => "React Native App 入口",
        SourceFeature::ReactNativeNativeModule => "React Native Native Module",
        SourceFeature::FlutterPubspec => "Flutter pubspec.yaml",
        SourceFeature::FlutterLib => "Flutter lib/main.dart",
        SourceFeature::FlutterPlugin => "Flutter 平台插件/Channel",
        SourceFeature::MiniProgramAppJson => "小程序 app.json/project.config.json",
        SourceFeature::MiniProgramPages => "小程序 pages 目录",
        SourceFeature::MiniProgramStyles => "小程序 WXSS 样式",
        SourceFeature::WebPackage => "Web package.json",
        SourceFeature::WebIndexHtml => "Web index.html",
        SourceFeature::WebStyles => "Web CSS/预处理样式",
        SourceFeature::LocalizationResources => "本地化资源",
    }
}

fn push_feature(features: &mut Vec<SourceFeature>, feature: SourceFeature) {
    if !features.contains(&feature) {
        features.push(feature);
    }
}

fn has_extension(path: &Path, extensions: &[&str]) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            extensions
                .iter()
                .any(|candidate| extension.eq_ignore_ascii_case(candidate))
        })
}

fn has_any_component(path: &Path, candidates: &[&str]) -> bool {
    candidates
        .iter()
        .any(|candidate| has_component(path, candidate))
}

fn has_component(path: &Path, expected: &str) -> bool {
    path.components().any(|component| {
        component
            .as_os_str()
            .to_str()
            .is_some_and(|name| name.eq_ignore_ascii_case(expected))
    })
}

fn render_path(path: &Path) -> String {
    path.display().to_string().replace('\\', "/")
}

fn source_stack_label(stack: SourceStack) -> &'static str {
    match stack {
        SourceStack::Unknown => "未知项目",
        SourceStack::Android => "Android",
        SourceStack::ReactNative => "React Native",
        SourceStack::Flutter => "Flutter",
        SourceStack::MiniProgram => "小程序",
        SourceStack::WebH5 => "Web/H5",
    }
}

fn risk_level_label(level: MigrationRiskLevel) -> &'static str {
    match level {
        MigrationRiskLevel::Low => "低",
        MigrationRiskLevel::Medium => "中",
        MigrationRiskLevel::High => "高",
    }
}

fn risk_label(risk: MigrationRisk) -> &'static str {
    match risk {
        MigrationRisk::UnknownSourceStack => "无法识别源项目技术栈",
        MigrationRisk::NativePlatformApis => {
            "存在 Android 原生平台 API，需要人工迁移到 HarmonyOS 能力"
        }
        MigrationRisk::CrossPlatformBridge => {
            "存在跨端桥接或插件语义，需要人工核对 HarmonyOS 替代方案"
        }
        MigrationRisk::ComplexStateManagement => "存在状态管理结构，需要人工确认 ArkUI 状态所有权",
        MigrationRisk::MissingRouteMap => "未发现明确路由表，需要人工确认页面入口",
        MigrationRisk::ManualResourceReview => "存在资源文件，需要人工确认尺寸、格式和多端适配",
    }
}

fn task_kind_label(kind: MigrationTaskKind) -> &'static str {
    match kind {
        MigrationTaskKind::PageMapping => "页面映射",
        MigrationTaskKind::ComponentMapping => "组件映射",
        MigrationTaskKind::RouteMapping => "路由映射",
        MigrationTaskKind::ApiLayerMapping => "API 层映射",
        MigrationTaskKind::StateManagementMapping => "状态管理映射",
        MigrationTaskKind::ResourceMigration => "资源迁移",
        MigrationTaskKind::ManualReview => "人工复核",
    }
}

/// Generate reviewable semantic migration candidates without changing the target project.
pub fn generate_migration_patch_candidates(
    report: &MigrationReport,
) -> io::Result<Vec<MigrationPatchCandidate>> {
    generate_semantic_migration(report).map(|generation| generation.patch_candidates)
}

fn disambiguate_mapping_targets(mappings: &mut [MigrationMapping]) {
    for index in 0..mappings.len() {
        let target = mappings[index].target.clone();
        if mappings[..index]
            .iter()
            .any(|mapping| mapping.target == target)
        {
            let parent = mappings[index]
                .source
                .parent()
                .and_then(Path::file_name)
                .and_then(|name| name.to_str())
                .filter(|name| !name.is_empty())
                .unwrap_or("Migrated");
            let filename = mappings[index]
                .target
                .file_name()
                .and_then(|name| name.to_str())
                .unwrap_or("Migrated.ets");
            mappings[index]
                .target
                .set_file_name(format!("{parent}_{filename}"));
        }
    }
}

fn render_mapping_section(lines: &mut Vec<String>, title: &str, mappings: &[MigrationMapping]) {
    if mappings.is_empty() {
        return;
    }
    const MAX_RENDERED_MAPPINGS: usize = 50;
    lines.push(format!("## {title}"));
    for mapping in mappings.iter().take(MAX_RENDERED_MAPPINGS) {
        lines.push(format!(
            "- {} -> {}",
            render_path(&mapping.source),
            render_path(&mapping.target)
        ));
    }
    if mappings.len() > MAX_RENDERED_MAPPINGS {
        lines.push(format!(
            "- 其余 {} 条映射已省略",
            mappings.len() - MAX_RENDERED_MAPPINGS
        ));
    }
    lines.push(String::new());
}

#[cfg(test)]
#[path = "migration_integration_tests.rs"]
mod migration_integration_tests;

#[cfg(test)]
mod tests {
    use super::*;
    use pretty_assertions::assert_eq;

    #[test]
    fn detects_react_native_project_and_generates_migration_plan() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        std::fs::write(
            root.join("package.json"),
            r#"{"dependencies":{"react-native":"0.75.0"}}"#,
        )?;
        std::fs::write(
            root.join("App.tsx"),
            "export default function App() { return null; }",
        )?;
        std::fs::create_dir_all(root.join("src/screens"))?;
        std::fs::create_dir_all(root.join("src/components"))?;
        std::fs::write(
            root.join("src/screens/Home.tsx"),
            "export function Home() {}",
        )?;
        std::fs::write(
            root.join("src/components/Card.tsx"),
            "export function Card() {}",
        )?;

        let report = MigrationAnalyzer::new(root, root.join("harmony-target")).analyze()?;

        assert_eq!(report.source_project.source_stack, SourceStack::ReactNative);
        assert_eq!(report.page_mapping.len(), 1);
        assert_eq!(report.component_mapping.len(), 1);
        assert_eq!(report.route_mapping.len(), 0);
        assert!(report.risks.contains(&MigrationRisk::CrossPlatformBridge));

        Ok(())
    }

    #[test]
    fn detects_flutter_project_pages_and_state_files() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        std::fs::write(root.join("pubspec.yaml"), "name: demo")?;
        std::fs::create_dir_all(root.join("lib/pages"))?;
        std::fs::create_dir_all(root.join("lib/state"))?;
        std::fs::write(root.join("lib/main.dart"), "void main() {}")?;
        std::fs::write(root.join("lib/pages/home.dart"), "class HomePage {}")?;
        std::fs::write(root.join("lib/state/app_state.dart"), "class AppState {}")?;

        let info = SourceProjectDetector::new(root).detect()?;

        assert_eq!(info.source_stack, SourceStack::Flutter);
        assert_eq!(info.pages.len(), 1);
        assert_eq!(info.state_files.len(), 1);

        Ok(())
    }

    #[test]
    fn renders_stable_chinese_migration_summary() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        std::fs::write(root.join("app.json"), r#"{"pages":["pages/index/index"]}"#)?;
        std::fs::create_dir_all(root.join("pages/index"))?;
        std::fs::write(root.join("pages/index/index.wxml"), "<view />")?;

        let report = MigrationAnalyzer::new(root, root.join("harmony-target")).analyze()?;
        let summary = report.to_chinese_summary();

        assert!(summary.contains("# HCode 迁移复刻报告"));
        assert!(summary.contains("- 源技术栈: 小程序"));
        assert!(summary.contains("- 路由映射: 1"));
        assert!(summary.contains("## 迁移任务计划"));

        Ok(())
    }

    #[test]
    fn renders_source_project_detection_summary() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        std::fs::write(root.join("pubspec.yaml"), "name: demo")?;
        std::fs::create_dir_all(root.join("lib"))?;
        std::fs::write(root.join("lib/main.dart"), "void main() {}")?;

        let info = SourceProjectDetector::new(root).detect()?;
        let summary = info.to_chinese_summary();

        assert!(summary.contains("# HCode 迁移源项目识别摘要"));
        assert!(summary.contains("- 源技术栈: Flutter"));
        assert!(summary.contains("- Flutter pubspec.yaml"));

        Ok(())
    }

    #[test]
    fn generates_page_skeleton_and_route_list_from_actual_pages() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let root = fixture.path();
        std::fs::write(root.join("app.json"), r#"{"pages":["pages/index/index"]}"#)?;
        std::fs::create_dir_all(root.join("pages/index"))?;
        std::fs::create_dir_all(root.join("pages/detail"))?;
        std::fs::write(root.join("pages/index/index.wxml"), "<view />")?;
        std::fs::write(root.join("pages/detail/detail.wxml"), "<view />")?;

        let report = MigrationAnalyzer::new(root, root.join("harmony-target")).analyze()?;
        let skeletons = generate_migration_patch_candidates(&report)?;

        let page_files: Vec<_> = skeletons
            .iter()
            .filter(|f| f.target_path.starts_with("entry/src/main/ets/pages"))
            .collect();
        assert_eq!(page_files.len(), 2);
        let index_file = page_files
            .iter()
            .find(|f| f.target_path.ends_with("index.ets"))
            .expect("index page skeleton should be generated");
        assert!(index_file.content.contains("@Entry"));
        assert!(index_file.content.contains("struct Index"));

        let route_file = skeletons
            .iter()
            .find(|f| f.target_path.ends_with("main_pages.json"))
            .expect("route skeleton should be generated");
        // Route list must reflect the actual migrated page stems, not the
        // literal "main_pages" stem of the route mapping's own target.
        assert!(route_file.content.contains("\"pages/index\""));
        assert!(route_file.content.contains("\"pages/detail\""));
        assert!(!route_file.content.contains("main_pages\""));

        Ok(())
    }
}
