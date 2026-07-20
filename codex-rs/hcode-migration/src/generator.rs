use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

use crate::MigrationReport;
use crate::semantic::MigrationSemanticModel;
use crate::semantic::PlatformCapability;
use crate::semantic::SemanticApi;
use crate::semantic::SemanticComponent;
use crate::semantic::SemanticNode;
use crate::semantic::SemanticNodeKind;
use crate::semantic::SemanticPage;
use crate::semantic::SemanticProperty;
use crate::semantic::SemanticResourceKind;
use crate::semantic::SemanticState;
use crate::semantic::SemanticStorageKind;
use crate::semantic::SemanticValueType;
use crate::semantic::analyze_semantics;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationPatchKind {
    CreateText,
    CopyBinaryResource,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationContentEncoding {
    Utf8,
    Base64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationPatchCandidate {
    pub target_path: PathBuf,
    pub source_path: Option<PathBuf>,
    pub kind: MigrationPatchKind,
    pub encoding: MigrationContentEncoding,
    pub content: String,
    pub requirement_ids: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationBuildStage {
    InstallDependencies,
    Clean,
    Compile,
    Package,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationBuildCommand {
    pub stage: MigrationBuildStage,
    pub program: String,
    pub args: Vec<String>,
    pub cwd: PathBuf,
    pub requires_approval: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VisualReviewStatus {
    Pending,
    Matched,
    Different,
    AcceptedDifference,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VisualInteractionComparison {
    pub source_path: PathBuf,
    pub target_path: PathBuf,
    pub source_semantics: Vec<String>,
    pub target_semantics: Vec<String>,
    pub interaction_semantics: Vec<String>,
    pub review_checklist: Vec<String>,
    pub status: VisualReviewStatus,
    pub reviewer_note: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RequirementCoverage {
    pub requirement_id: String,
    pub generated_file_count: usize,
    pub evidence: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationGeneration {
    pub semantic_model: MigrationSemanticModel,
    pub patch_candidates: Vec<MigrationPatchCandidate>,
    pub build_commands: Vec<MigrationBuildCommand>,
    pub visual_comparisons: Vec<VisualInteractionComparison>,
    pub coverage: Vec<RequirementCoverage>,
}

pub fn generate_semantic_migration(report: &MigrationReport) -> io::Result<MigrationGeneration> {
    let semantic_model = analyze_semantics(report)?;
    let mut patch_candidates = project_foundation_candidates(&semantic_model);
    for page in &semantic_model.pages {
        let route = semantic_model
            .routes
            .iter()
            .find(|route| route.target_page.ends_with(&page.target_name));
        patch_candidates.push(text_candidate(
            page_target(report, page),
            Some(page.source_path.clone()),
            generate_page(page, route),
            &["MIG-011", "MIG-012", "MIG-013", "MIG-017"],
        ));
    }
    for component in &semantic_model.components {
        patch_candidates.push(text_candidate(
            component_target(report, component),
            Some(component.source_path.clone()),
            generate_component(component),
            &["MIG-012", "MIG-017"],
        ));
    }
    patch_candidates.push(text_candidate(
        PathBuf::from("entry/src/main/resources/base/profile/main_pages.json"),
        None,
        generate_main_pages(&semantic_model),
        &["MIG-013", "MIG-018"],
    ));
    if !semantic_model.routes.is_empty() {
        patch_candidates.push(text_candidate(
            PathBuf::from("entry/src/main/ets/router/MigrationRouter.ets"),
            None,
            generate_router(&semantic_model),
            &["MIG-013"],
        ));
    }
    for state in &semantic_model.states {
        patch_candidates.push(text_candidate(
            state_target(report, state),
            Some(state.source_path.clone()),
            generate_state(state),
            &["MIG-014"],
        ));
        if !state.storage.is_empty() {
            patch_candidates.push(text_candidate(
                PathBuf::from(format!(
                    "entry/src/main/ets/storage/{}StateStorage.ets",
                    state.target_name
                )),
                Some(state.source_path.clone()),
                generate_storage(&state.target_name, &state.storage),
                &["MIG-014", "MIG-015"],
            ));
        }
    }
    for api in &semantic_model.apis {
        patch_candidates.extend(generate_api_candidates(report, api));
    }
    if !semantic_model.capabilities.is_empty() {
        patch_candidates.push(text_candidate(
            PathBuf::from("entry/src/main/ets/platform/MigratedPlatformCapabilities.ets"),
            None,
            generate_platform_capabilities(&semantic_model),
            &["MIG-016"],
        ));
    }
    patch_candidates.push(text_candidate(
        PathBuf::from("entry/src/main/module.json5"),
        None,
        generate_module_profile(&semantic_model),
        &["MIG-016", "MIG-018"],
    ));
    for resource in &semantic_model.resources {
        let target_path = relative_target(report, &resource.target_path);
        match resource.kind {
            SemanticResourceKind::Image | SemanticResourceKind::Font => {
                let bytes = fs::read(&resource.source_path)?;
                patch_candidates.push(MigrationPatchCandidate {
                    target_path,
                    source_path: Some(resource.source_path.clone()),
                    kind: MigrationPatchKind::CopyBinaryResource,
                    encoding: MigrationContentEncoding::Base64,
                    content: encode_base64(&bytes),
                    requirement_ids: vec!["MIG-017".to_owned()],
                });
            }
            SemanticResourceKind::Localization
            | SemanticResourceKind::Theme
            | SemanticResourceKind::Style => {}
        }
    }
    patch_candidates.extend(generate_text_resource_candidates(
        &semantic_model.resources,
    )?);
    let build_commands = build_commands(&report.target_project);
    let visual_comparisons = visual_comparisons(report, &semantic_model);
    let coverage = coverage(
        report,
        &semantic_model,
        &patch_candidates,
        &build_commands,
        &visual_comparisons,
    );
    Ok(MigrationGeneration {
        semantic_model,
        patch_candidates,
        build_commands,
        visual_comparisons,
        coverage,
    })
}

fn project_foundation_candidates(model: &MigrationSemanticModel) -> Vec<MigrationPatchCandidate> {
    let first_page = model
        .routes
        .first()
        .map(|route| route.target_page.as_str())
        .unwrap_or("pages/Index");
    let mut candidates = vec![
        text_candidate(
            PathBuf::from("oh-package.json5"),
            None,
            "{\n  \"modelVersion\": \"5.0.0\",\n  \"name\": \"hcode-migrated-app\",\n  \"version\": \"1.0.0\",\n  \"description\": \"HarmonyOS application migrated by HCode\",\n  \"dependencies\": {}\n}\n".to_owned(),
            &["MIG-018"],
        ),
        text_candidate(
            PathBuf::from("build-profile.json5"),
            None,
            "{\n  \"app\": { \"signingConfigs\": [] },\n  \"modules\": [{ \"name\": \"entry\", \"srcPath\": \"./entry\", \"targets\": [{ \"name\": \"default\", \"applyToProducts\": [\"default\"] }] }]\n}\n".to_owned(),
            &["MIG-018"],
        ),
        text_candidate(
            PathBuf::from("hvigorfile.ts"),
            None,
            "import { appTasks } from '@ohos/hvigor-ohos-plugin';\n\nexport default { system: appTasks, plugins: [] };\n".to_owned(),
            &["MIG-018"],
        ),
        text_candidate(
            PathBuf::from("entry/oh-package.json5"),
            None,
            "{\n  \"name\": \"entry\",\n  \"version\": \"1.0.0\",\n  \"description\": \"Migrated entry module\",\n  \"main\": \"\",\n  \"author\": \"\",\n  \"license\": \"\",\n  \"dependencies\": {}\n}\n".to_owned(),
            &["MIG-018"],
        ),
        text_candidate(
            PathBuf::from("entry/hvigorfile.ts"),
            None,
            "import { hapTasks } from '@ohos/hvigor-ohos-plugin';\n\nexport default { system: hapTasks, plugins: [] };\n".to_owned(),
            &["MIG-018"],
        ),
        text_candidate(
            PathBuf::from("entry/build-profile.json5"),
            None,
            "{\n  \"apiType\": \"stageMode\",\n  \"buildOption\": {},\n  \"targets\": [{ \"name\": \"default\" }]\n}\n".to_owned(),
            &["MIG-018"],
        ),
        text_candidate(
            PathBuf::from("entry/src/main/ets/entryability/EntryAbility.ets"),
            None,
            format!("import {{ UIAbility }} from '@kit.AbilityKit';\nimport {{ window }} from '@kit.ArkUI';\n\nexport default class EntryAbility extends UIAbility {{\n  onWindowStageCreate(windowStage: window.WindowStage): void {{\n    windowStage.loadContent('{first_page}');\n  }}\n}}\n"),
            &["MIG-018"],
        ),
    ];
    if model.pages.is_empty() {
        candidates.push(text_candidate(
            PathBuf::from("entry/src/main/ets/pages/Index.ets"),
            None,
            "@Entry\n@Component\nstruct Index {\n  build() {\n    Column() {\n      Text('No migratable source page was detected')\n    }\n    .width('100%')\n    .height('100%')\n    .justifyContent(FlexAlign.Center)\n  }\n}\n".to_owned(),
            &["MIG-010", "MIG-018"],
        ));
    }
    candidates
}

fn generate_page(page: &SemanticPage, route: Option<&crate::semantic::SemanticRoute>) -> String {
    let mut output = String::new();
    output.push_str("import { router } from '@kit.ArkUI';\n\n");
    output.push_str("@Entry\n@Component\nstruct ");
    output.push_str(&page.target_name);
    output.push_str(" {\n");
    if let Some(title) = &page.title {
        output.push_str(&format!(
            "  @State private title: string = '{}';\n",
            escape_arkts(title)
        ));
    }
    if !page.interactions.is_empty() {
        output.push_str("  @State private lastInteraction: string = '';\n");
        for interaction in &page.interactions {
            output.push_str(&format!(
                "\n  private {}(): void {{\n    this.lastInteraction = '{}';\n  }}\n",
                safe_method_name(&interaction.handler),
                escape_arkts(&interaction.event)
            ));
        }
    }
    if route.is_some_and(|route| !route.parameters.is_empty()) {
        output.push_str("  private routeParams: Record<string, Object> = {};\n\n  aboutToAppear(): void {\n    this.routeParams = (router.getParams() as Record<string, Object>) ?? {};\n  }\n");
    }
    output.push_str("\n  build() {\n    Column({ space: 12 }) {\n");
    if page.nodes.is_empty() {
        output.push_str("      Blank().layoutWeight(1)\n");
    } else {
        for (index, node) in page.nodes.iter().enumerate().take(40) {
            output.push_str(&render_node(node, index, &page.interactions, 6));
        }
    }
    if route.is_some_and(|route| route.supports_back) {
        output.push_str("      Button('Back').onClick(() => router.back())\n");
    }
    output.push_str("    }\n    .width('100%')\n    .height('100%')\n    .padding({ left: 16, right: 16, top: 12, bottom: 12 })\n  }\n}\n");
    output
}

fn generate_component(component: &SemanticComponent) -> String {
    let mut output = format!("@Component\nexport struct {} {{\n", component.target_name);
    for property in &component.properties {
        output.push_str(&format!(
            "  @Prop {}: {} = {};\n",
            safe_identifier(&property.name),
            arkts_type(property.value_type),
            arkts_default(property.value_type)
        ));
    }
    for event in &component.events {
        output.push_str(&format!(
            "  {}: () => void = (): void => {{}};\n",
            safe_method_name(event)
        ));
    }
    for slot in &component.slots {
        output.push_str(&format!(
            "  @BuilderParam {}: () => void = this.defaultContent;\n",
            safe_identifier(slot)
        ));
    }
    if !component.slots.is_empty() {
        output.push_str("\n  @Builder\n  private defaultContent(): void {\n    Blank()\n  }\n");
    }
    if component
        .lifecycle
        .iter()
        .any(|value| value == "aboutToAppear")
    {
        output.push_str("\n  aboutToAppear(): void {\n    // Source lifecycle is preserved as an ArkUI appearance hook.\n  }\n");
    }
    if component
        .lifecycle
        .iter()
        .any(|value| value == "aboutToDisappear")
    {
        output.push_str("\n  aboutToDisappear(): void {\n    // Source disposal boundary is preserved as an ArkUI disappearance hook.\n  }\n");
    }
    output.push_str("\n  build() {\n    Column({ space: 8 }) {\n");
    for (index, node) in component.nodes.iter().enumerate().take(32) {
        output.push_str(&render_node(node, index, &[], 6));
    }
    for slot in &component.slots {
        output.push_str(&format!("      this.{}()\n", safe_identifier(slot)));
    }
    output.push_str("    }\n    .width('100%')\n  }\n}\n");
    output
}

fn render_node(
    node: &SemanticNode,
    index: usize,
    interactions: &[crate::semantic::SemanticInteraction],
    indent: usize,
) -> String {
    let prefix = " ".repeat(indent);
    let value = escape_arkts(node.value.as_deref().unwrap_or_default());
    match node.kind {
        SemanticNodeKind::Column => format!("{prefix}Column() {{}}.width('100%')\n"),
        SemanticNodeKind::Row => format!("{prefix}Row() {{}}.width('100%')\n"),
        SemanticNodeKind::Stack => format!("{prefix}Stack() {{}}.width('100%')\n"),
        SemanticNodeKind::List => format!("{prefix}List() {{}}.width('100%').layoutWeight(1)\n"),
        SemanticNodeKind::Text => format!(
            "{prefix}Text('{}').fontSize(16).fontColor($r('app.color.text_primary'))\n",
            if value.is_empty() {
                format!("Content {}", index + 1)
            } else {
                value
            }
        ),
        SemanticNodeKind::Button => {
            let handler = interactions
                .get(index % interactions.len().max(1))
                .map(|interaction| safe_method_name(&interaction.handler));
            let callback = handler
                .map(|name| format!(".onClick(() => this.{name}())"))
                .unwrap_or_default();
            format!(
                "{prefix}Button('{}'){}\n",
                if value.is_empty() { "Action" } else { &value },
                callback
            )
        }
        SemanticNodeKind::Input => {
            format!("{prefix}TextInput({{ placeholder: 'Enter value' }}).width('100%')\n")
        }
        SemanticNodeKind::Image => {
            format!("{prefix}Image('').objectFit(ImageFit.Contain).width('100%').height(180)\n")
        }
        SemanticNodeKind::Toggle => {
            format!("{prefix}Toggle({{ type: ToggleType.Switch, isOn: false }})\n")
        }
        SemanticNodeKind::CustomComponent => {
            format!("{prefix}Text('Custom component').fontSize(14)\n")
        }
    }
}

fn generate_main_pages(model: &MigrationSemanticModel) -> String {
    let mut entries = model
        .routes
        .iter()
        .map(|route| format!("    \"{}\"", route.target_page))
        .collect::<Vec<_>>();
    if entries.is_empty() {
        entries.push("    \"pages/Index\"".to_owned());
    }
    let entries = entries.join(",\n");
    format!("{{\n  \"src\": [\n{entries}\n  ]\n}}\n")
}

fn generate_router(model: &MigrationSemanticModel) -> String {
    let mut output =
        String::from("import { router } from '@kit.ArkUI';\n\nexport class MigrationRouter {\n");
    for route in &model.routes {
        let method = format!(
            "open{}",
            route
                .target_page
                .split('/')
                .next_back()
                .map(capitalize)
                .unwrap_or_else(|| "Page".to_owned())
        );
        output.push_str(&format!(
            "  static {}(params: Record<string, Object> = {{}}): Promise<void> {{\n    return router.pushUrl({{ url: '{}', params }});\n  }}\n\n",
            method, route.target_page
        ));
    }
    output.push_str("  static back(): void {\n    router.back();\n  }\n}\n");
    output
}

fn generate_state(state: &SemanticState) -> String {
    let mut output = format!(
        "@Observed\nexport class {} {{\n  readonly sourcePattern: string = '{}';\n",
        state.target_name,
        escape_arkts(&state.source_pattern)
    );
    for field in &state.fields {
        output.push_str(&format!(
            "  {}: {} = {};\n",
            safe_identifier(&field.name),
            arkts_type(field.value_type),
            arkts_default(field.value_type)
        ));
    }
    for action in &state.actions {
        output.push_str(&format!(
            "\n  {}(): void {{\n    this.notifyStateChanged();\n  }}\n",
            safe_method_name(action)
        ));
    }
    output.push_str("\n  private notifyStateChanged(): void {\n    // Assignment-based updates are observed by ArkUI consumers.\n  }\n}\n");
    output
}

fn generate_api_candidates(
    report: &MigrationReport,
    api: &SemanticApi,
) -> Vec<MigrationPatchCandidate> {
    let mut candidates = vec![text_candidate(
        api_target(report, api),
        Some(api.source_path.clone()),
        generate_api(api),
        &["MIG-015"],
    )];
    if !api.storage.is_empty() {
        candidates.push(text_candidate(
            PathBuf::from(format!(
                "entry/src/main/ets/storage/{}Storage.ets",
                api.target_name
            )),
            Some(api.source_path.clone()),
            generate_storage(&api.target_name, &api.storage),
            &["MIG-015"],
        ));
    }
    candidates
}

fn generate_api(api: &SemanticApi) -> String {
    let mut output = format!(
        "import {{ http }} from '@kit.NetworkKit';\n\nexport class {} {{\n  constructor(private readonly baseUrl: string) {{}}\n",
        api.target_name
    );
    for operation in &api.operations {
        let method = match operation.method.as_str() {
            "POST" => "http.RequestMethod.POST",
            "PUT" => "http.RequestMethod.PUT",
            "DELETE" => "http.RequestMethod.DELETE",
            _ => "http.RequestMethod.GET",
        };
        output.push_str(&format!(
            "\n  async {}(body: string = ''): Promise<string> {{\n    const client = http.createHttp();\n    try {{\n      const response = await client.request(`${{this.baseUrl}}{}`, {{\n        method: {},\n        header: {{ 'Content-Type': 'application/json' }},\n        extraData: body\n      }});\n      return String(response.result);\n    }} finally {{\n      client.destroy();\n    }}\n  }}\n",
            safe_method_name(&operation.name), escape_arkts(&operation.endpoint), method
        ));
    }
    if api.operations.is_empty() {
        output.push_str("\n  async request(path: string): Promise<string> {\n    const client = http.createHttp();\n    try {\n      const response = await client.request(`${this.baseUrl}${path}`, { method: http.RequestMethod.GET });\n      return String(response.result);\n    } finally {\n      client.destroy();\n    }\n  }\n");
    }
    output.push_str("}\n");
    output
}

fn generate_storage(
    target_name: &str,
    storage: &[crate::semantic::SemanticStorageOperation],
) -> String {
    let uses_preferences = storage
        .iter()
        .any(|item| item.kind == SemanticStorageKind::Preferences);
    let uses_rdb = storage
        .iter()
        .any(|item| item.kind == SemanticStorageKind::RelationalStore);
    let mut output = String::new();
    if uses_preferences {
        output.push_str("import { preferences } from '@kit.ArkData';\n");
    }
    if uses_rdb {
        output.push_str("import { relationalStore } from '@kit.ArkData';\n");
    }
    output.push_str("import { common } from '@kit.AbilityKit';\n\n");
    output.push_str(&format!("export class {target_name}Storage {{\n  constructor(private readonly context: common.UIAbilityContext) {{}}\n"));
    if uses_preferences {
        output.push_str("\n  async put(key: string, value: string): Promise<void> {\n    const store = await preferences.getPreferences(this.context, 'migrated_preferences');\n    await store.put(key, value);\n    await store.flush();\n  }\n\n  async get(key: string): Promise<string> {\n    const store = await preferences.getPreferences(this.context, 'migrated_preferences');\n    return String(await store.get(key, ''));\n  }\n");
    }
    if uses_rdb {
        output.push_str("\n  async database(): Promise<relationalStore.RdbStore> {\n    return relationalStore.getRdbStore(this.context, { name: 'migrated.db', securityLevel: relationalStore.SecurityLevel.S1 });\n  }\n");
    }
    if storage
        .iter()
        .any(|item| item.kind == SemanticStorageKind::File)
    {
        output.push_str("\n  filesDirectory(): string {\n    return this.context.filesDir;\n  }\n");
    }
    output.push_str("}\n");
    output
}

fn generate_platform_capabilities(model: &MigrationSemanticModel) -> String {
    let mut imports = Vec::new();
    let mut methods = Vec::new();
    for capability in &model.capabilities {
        match capability.capability {
            PlatformCapability::Camera => {
                imports.push("import { camera } from '@kit.CameraKit';");
                methods.push("  cameraManager(context: Context): camera.CameraManager {\n    return camera.getCameraManager(context);\n  }");
            }
            PlatformCapability::Location => {
                imports.push("import { geoLocationManager } from '@kit.LocationKit';");
                methods.push("  async currentLocation(): Promise<geoLocationManager.Location> {\n    return geoLocationManager.getCurrentLocation();\n  }");
            }
            PlatformCapability::Notification => {
                imports.push("import { notificationManager } from '@kit.NotificationKit';");
                methods.push("  async publishNotification(id: number, title: string, text: string): Promise<void> {\n    await notificationManager.publish({ id, content: { notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT, normal: { title, text } } });\n  }");
            }
            PlatformCapability::Media => {
                imports.push("import { media } from '@kit.MediaKit';");
                methods.push("  async createPlayer(): Promise<media.AVPlayer> {\n    return media.createAVPlayer();\n  }");
            }
            PlatformCapability::Clipboard => {
                imports.push("import { pasteboard } from '@kit.BasicServicesKit';");
                methods.push("  async copyText(value: string): Promise<void> {\n    await pasteboard.getSystemPasteboard().setData(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, value));\n  }");
            }
            PlatformCapability::Share => {
                imports.push("import { common, Want } from '@kit.AbilityKit';");
                methods.push("  async share(context: common.UIAbilityContext, value: string): Promise<void> {\n    const want: Want = { action: 'ohos.want.action.sendData', type: 'text/plain', parameters: { 'ohos.extra.param.key.content': value } };\n    await context.startAbility(want);\n  }");
            }
            PlatformCapability::Network => {
                imports.push("import { connection } from '@kit.NetworkKit';");
                methods.push("  networkAvailable(): boolean {\n    return connection.hasDefaultNetSync();\n  }");
            }
            PlatformCapability::Payment => {
                imports.push("import { common } from '@kit.AbilityKit';");
                imports.push("import { paymentService } from '@kit.PaymentKit';");
                methods.push("  requestPayment(context: common.UIAbilityContext, order: string): Promise<void> {\n    return new Promise((resolve, reject) => {\n      paymentService.requestPayment(context, order, (error) => {\n        if (error) {\n          reject(error);\n          return;\n        }\n        resolve();\n      });\n    });\n  }");
            }
        }
    }
    imports.sort();
    imports.dedup();
    methods.sort();
    methods.dedup();
    format!(
        "{}\n\nexport class MigratedPlatformCapabilities {{\n{}\n}}\n",
        imports.join("\n"),
        methods.join("\n\n")
    )
}

fn generate_module_profile(model: &MigrationSemanticModel) -> String {
    let mut permissions = model
        .capabilities
        .iter()
        .filter_map(|capability| capability.permission.as_deref())
        .collect::<Vec<_>>();
    permissions.sort();
    permissions.dedup();
    let request_permissions = permissions
        .iter()
        .map(|permission| format!("    {{ \"name\": \"{permission}\" }}"))
        .collect::<Vec<_>>()
        .join(",\n");
    format!(
        "{{\n  \"module\": {{\n    \"name\": \"entry\",\n    \"type\": \"entry\",\n    \"description\": \"$string:module_desc\",\n    \"mainElement\": \"EntryAbility\",\n    \"deviceTypes\": [\"phone\", \"tablet\"],\n    \"deliveryWithInstall\": true,\n    \"installationFree\": false,\n    \"pages\": \"$profile:main_pages\",\n    \"requestPermissions\": [\n{request_permissions}\n    ],\n    \"abilities\": [{{\n      \"name\": \"EntryAbility\",\n      \"srcEntry\": \"./ets/entryability/EntryAbility.ets\",\n      \"description\": \"$string:EntryAbility_desc\",\n      \"label\": \"$string:EntryAbility_label\",\n      \"exported\": true\n    }}]\n  }}\n}}\n"
    )
}

fn generate_text_resource_candidates(
    resources: &[crate::semantic::SemanticResource],
) -> io::Result<Vec<MigrationPatchCandidate>> {
    let mut localization_source = String::new();
    let mut theme_source = String::new();
    for resource in resources {
        match resource.kind {
            SemanticResourceKind::Localization => {
                localization_source.push_str(&fs::read_to_string(&resource.source_path)?);
                localization_source.push('\n');
            }
            SemanticResourceKind::Theme | SemanticResourceKind::Style => {
                theme_source.push_str(&fs::read_to_string(&resource.source_path)?);
                theme_source.push('\n');
            }
            SemanticResourceKind::Image | SemanticResourceKind::Font => {}
        }
    }
    Ok(vec![
        text_candidate(
            PathBuf::from("entry/src/main/resources/base/element/string.json"),
            None,
            normalize_localization(&localization_source),
            &["MIG-017", "MIG-018"],
        ),
        text_candidate(
            PathBuf::from("entry/src/main/resources/base/element/color.json"),
            None,
            normalize_theme(&theme_source),
            &["MIG-017", "MIG-018"],
        ),
    ])
}

fn normalize_localization(source: &str) -> String {
    let mut values = vec![
        (
            "module_desc".to_owned(),
            "HCode migrated application".to_owned(),
        ),
        ("EntryAbility_desc".to_owned(), "Main ability".to_owned()),
        (
            "EntryAbility_label".to_owned(),
            "HCode Migrated App".to_owned(),
        ),
    ];
    for value in extract_key_values(source) {
        if !values.iter().any(|(name, _)| name == &value.0) {
            values.push(value);
        }
    }
    let entries = values
        .iter()
        .map(|(name, value)| {
            format!(
                "    {{ \"name\": \"{}\", \"value\": \"{}\" }}",
                safe_identifier(name),
                escape_json(value)
            )
        })
        .collect::<Vec<_>>()
        .join(",\n");
    format!("{{\n  \"string\": [\n{entries}\n  ]\n}}\n")
}

fn normalize_theme(source: &str) -> String {
    let mut colors = extract_colors(source);
    if colors.is_empty() {
        colors.push(("text_primary".to_owned(), "#FF182431".to_owned()));
        colors.push(("background_primary".to_owned(), "#FFF7F8FA".to_owned()));
    }
    let entries = colors
        .iter()
        .map(|(name, value)| {
            format!(
                "    {{ \"name\": \"{}\", \"value\": \"{}\" }}",
                safe_identifier(name),
                value
            )
        })
        .collect::<Vec<_>>()
        .join(",\n");
    format!("{{\n  \"color\": [\n{entries}\n  ]\n}}\n")
}

fn visual_comparisons(
    report: &MigrationReport,
    model: &MigrationSemanticModel,
) -> Vec<VisualInteractionComparison> {
    model
        .pages
        .iter()
        .map(|page| VisualInteractionComparison {
            source_path: page.source_path.clone(),
            target_path: page_target(report, page),
            source_semantics: page
                .nodes
                .iter()
                .map(|node| semantic_node_label(node.kind).to_owned())
                .collect(),
            target_semantics: page
                .nodes
                .iter()
                .map(|node| arkui_node_label(node.kind).to_owned())
                .collect(),
            interaction_semantics: page
                .interactions
                .iter()
                .map(|interaction| {
                    format!(
                        "{} -> {}",
                        interaction.event,
                        safe_method_name(&interaction.handler)
                    )
                })
                .collect(),
            review_checklist: vec![
                "layoutHierarchy".to_owned(),
                "textAndLocalization".to_owned(),
                "colorTypographySpacing".to_owned(),
                "navigationAndBack".to_owned(),
                "inputAndGestureBehavior".to_owned(),
                "loadingEmptyAndErrorStates".to_owned(),
            ],
            status: VisualReviewStatus::Pending,
            reviewer_note: None,
        })
        .collect()
}

fn build_commands(target_project: &Path) -> Vec<MigrationBuildCommand> {
    vec![
        MigrationBuildCommand {
            stage: MigrationBuildStage::InstallDependencies,
            program: "ohpm".to_owned(),
            args: vec!["install".to_owned()],
            cwd: target_project.to_path_buf(),
            requires_approval: true,
        },
        MigrationBuildCommand {
            stage: MigrationBuildStage::Clean,
            program: "hvigorw".to_owned(),
            args: vec!["clean".to_owned()],
            cwd: target_project.to_path_buf(),
            requires_approval: true,
        },
        MigrationBuildCommand {
            stage: MigrationBuildStage::Compile,
            program: "hvigorw".to_owned(),
            args: vec![
                "assembleHap".to_owned(),
                "--mode".to_owned(),
                "module".to_owned(),
            ],
            cwd: target_project.to_path_buf(),
            requires_approval: true,
        },
    ]
}

fn coverage(
    report: &MigrationReport,
    model: &MigrationSemanticModel,
    candidates: &[MigrationPatchCandidate],
    commands: &[MigrationBuildCommand],
    comparisons: &[VisualInteractionComparison],
) -> Vec<RequirementCoverage> {
    (1..=20)
        .map(|number| {
            let id = format!("MIG-{number:03}");
            let generated_file_count = candidates
                .iter()
                .filter(|candidate| candidate.requirement_ids.contains(&id))
                .count();
            let mut evidence = candidates
                .iter()
                .filter(|candidate| candidate.requirement_ids.contains(&id))
                .map(|candidate| candidate.target_path.to_string_lossy().replace('\\', "/"))
                .collect::<Vec<_>>();
            let stack_requirement = match model.source_stack {
                crate::SourceStack::Android => "MIG-001",
                crate::SourceStack::ReactNative => "MIG-002",
                crate::SourceStack::Flutter => "MIG-003",
                crate::SourceStack::MiniProgram => "MIG-004",
                crate::SourceStack::WebH5 => "MIG-005",
                crate::SourceStack::Unknown => "",
            };
            if id == stack_requirement {
                evidence.push(format!(
                    "sourceStack={:?}; detectedFeatures={}",
                    model.source_stack,
                    report.source_project.detected_features.len()
                ));
            }
            if id == "MIG-006" {
                evidence.push(format!(
                    "semanticIR pages={} components={} routes={} states={} apis={} resources={} capabilities={}",
                    model.pages.len(),
                    model.components.len(),
                    model.routes.len(),
                    model.states.len(),
                    model.apis.len(),
                    model.resources.len(),
                    model.capabilities.len()
                ));
            }
            if id == "MIG-007" {
                evidence.push(format!("riskLevel={:?}; risks={}", report.risk_level, report.risks.len()));
            }
            if id == "MIG-008" {
                evidence.extend(candidates.iter().map(|candidate| {
                    candidate.target_path.to_string_lossy().replace('\\', "/")
                }));
            }
            if id == "MIG-009" {
                evidence.push(format!("orderedTasks={}", report.task_plan.len()));
            }
            if id == "MIG-010" {
                evidence.extend(candidates.iter().filter(|candidate| {
                    candidate.target_path == Path::new("oh-package.json5")
                        || candidate.target_path == Path::new("build-profile.json5")
                        || candidate.target_path == Path::new("entry/src/main/module.json5")
                }).map(|candidate| candidate.target_path.to_string_lossy().replace('\\', "/")));
            }
            if id == "MIG-018" {
                evidence.extend(
                    commands
                        .iter()
                        .map(|command| format!("{} {}", command.program, command.args.join(" "))),
                );
            }
            if id == "MIG-019" {
                evidence.extend(
                    comparisons.iter().map(|comparison| {
                        comparison.target_path.to_string_lossy().replace('\\', "/")
                    }),
                );
            }
            if id == "MIG-020" {
                evidence.push(format!("acceptanceContract={:?}-taskboard", model.source_stack));
            }
            RequirementCoverage {
                requirement_id: id,
                generated_file_count,
                evidence,
            }
        })
        .collect()
}

fn text_candidate(
    target_path: PathBuf,
    source_path: Option<PathBuf>,
    content: String,
    requirement_ids: &[&str],
) -> MigrationPatchCandidate {
    MigrationPatchCandidate {
        target_path,
        source_path,
        kind: MigrationPatchKind::CreateText,
        encoding: MigrationContentEncoding::Utf8,
        content,
        requirement_ids: requirement_ids.iter().map(|id| (*id).to_owned()).collect(),
    }
}

fn page_target(report: &MigrationReport, page: &SemanticPage) -> PathBuf {
    mapping_target(report, &page.source_path, &report.page_mapping).unwrap_or_else(|| {
        PathBuf::from(format!("entry/src/main/ets/pages/{}.ets", page.target_name))
    })
}

fn component_target(report: &MigrationReport, component: &SemanticComponent) -> PathBuf {
    mapping_target(report, &component.source_path, &report.component_mapping).unwrap_or_else(|| {
        PathBuf::from(format!(
            "entry/src/main/ets/components/{}.ets",
            component.target_name
        ))
    })
}

fn state_target(report: &MigrationReport, state: &SemanticState) -> PathBuf {
    mapping_target(report, &state.source_path, &report.state_mapping).unwrap_or_else(|| {
        PathBuf::from(format!(
            "entry/src/main/ets/state/{}.ets",
            state.target_name
        ))
    })
}

fn api_target(report: &MigrationReport, api: &SemanticApi) -> PathBuf {
    mapping_target(report, &api.source_path, &report.api_mapping)
        .unwrap_or_else(|| PathBuf::from(format!("entry/src/main/ets/api/{}.ets", api.target_name)))
}

fn mapping_target(
    report: &MigrationReport,
    source: &Path,
    mappings: &[crate::MigrationMapping],
) -> Option<PathBuf> {
    mappings
        .iter()
        .find(|mapping| mapping.source == source)
        .map(|mapping| relative_target(report, &mapping.target))
}

fn relative_target(report: &MigrationReport, target: &Path) -> PathBuf {
    target
        .strip_prefix(&report.target_project)
        .map(Path::to_path_buf)
        .unwrap_or_else(|_| target.to_path_buf())
}

fn arkts_type(value_type: SemanticValueType) -> &'static str {
    match value_type {
        SemanticValueType::String => "string",
        SemanticValueType::Number => "number",
        SemanticValueType::Boolean => "boolean",
        SemanticValueType::Object => "Record<string, Object>",
    }
}

fn arkts_default(value_type: SemanticValueType) -> &'static str {
    match value_type {
        SemanticValueType::String => "''",
        SemanticValueType::Number => "0",
        SemanticValueType::Boolean => "false",
        SemanticValueType::Object => "{}",
    }
}

fn safe_identifier(value: &str) -> String {
    let cleaned = value
        .chars()
        .filter(|character| character.is_ascii_alphanumeric() || *character == '_')
        .collect::<String>();
    let mut result = if cleaned.is_empty() {
        "value".to_owned()
    } else {
        cleaned
    };
    if result.starts_with(|character: char| character.is_ascii_digit()) {
        result.insert_str(0, "value");
    }
    result
}

fn safe_method_name(value: &str) -> String {
    let mut name = safe_identifier(value);
    if !name.starts_with(|character: char| character.is_ascii_lowercase()) {
        name = format!("handle{}", capitalize(&name));
    }
    name
}

fn capitalize(value: &str) -> String {
    let mut characters = value.chars();
    characters
        .next()
        .map(|first| first.to_ascii_uppercase().to_string() + characters.as_str())
        .unwrap_or_default()
}

fn escape_arkts(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('\'', "\\'")
        .replace('\n', "\\n")
}

fn escape_json(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', "\\n")
}

fn semantic_node_label(kind: SemanticNodeKind) -> &'static str {
    match kind {
        SemanticNodeKind::Column => "verticalContainer",
        SemanticNodeKind::Row => "horizontalContainer",
        SemanticNodeKind::Stack => "overlayContainer",
        SemanticNodeKind::List => "scrollingList",
        SemanticNodeKind::Text => "text",
        SemanticNodeKind::Button => "button",
        SemanticNodeKind::Input => "input",
        SemanticNodeKind::Image => "image",
        SemanticNodeKind::Toggle => "toggle",
        SemanticNodeKind::CustomComponent => "customComponent",
    }
}

fn arkui_node_label(kind: SemanticNodeKind) -> &'static str {
    match kind {
        SemanticNodeKind::Column => "Column",
        SemanticNodeKind::Row => "Row",
        SemanticNodeKind::Stack => "Stack",
        SemanticNodeKind::List => "List",
        SemanticNodeKind::Text => "Text",
        SemanticNodeKind::Button => "Button",
        SemanticNodeKind::Input => "TextInput",
        SemanticNodeKind::Image => "Image",
        SemanticNodeKind::Toggle => "Toggle",
        SemanticNodeKind::CustomComponent => "@Component",
    }
}

fn extract_key_values(source: &str) -> Vec<(String, String)> {
    source
        .lines()
        .filter_map(|line| {
            let (key, value) = line.split_once([':', '='])?;
            let key = key.trim_matches(|character: char| {
                character.is_whitespace() || matches!(character, '"' | '\'' | '<' | '>' | '/')
            });
            let value = value.trim_matches(|character: char| {
                character.is_whitespace() || matches!(character, '"' | '\'' | ',' | '<' | '>' | '/')
            });
            (!key.is_empty() && !value.is_empty() && key.len() < 80 && value.len() < 300)
                .then(|| (key.to_owned(), value.to_owned()))
        })
        .take(200)
        .collect()
}

fn extract_colors(source: &str) -> Vec<(String, String)> {
    let mut colors = Vec::new();
    for (index, token) in source
        .split(|character: char| {
            character.is_whitespace() || matches!(character, ';' | ',' | '"' | '\'')
        })
        .enumerate()
    {
        let value = token.trim_matches(|character: char| matches!(character, ':' | ')' | '('));
        if value.starts_with('#') && matches!(value.len(), 4 | 7 | 9) {
            colors.push((format!("migrated_color_{index}"), normalize_color(value)));
        }
    }
    colors.sort();
    colors.dedup();
    colors.truncate(100);
    colors
}

fn normalize_color(value: &str) -> String {
    match value.len() {
        4 => {
            let chars = value.chars().collect::<Vec<_>>();
            format!(
                "#FF{}{}{}{}{}{}",
                chars[1], chars[1], chars[2], chars[2], chars[3], chars[3]
            )
            .to_ascii_uppercase()
        }
        7 => format!("#FF{}", &value[1..]).to_ascii_uppercase(),
        _ => value.to_ascii_uppercase(),
    }
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut output = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let first = chunk[0];
        let second = chunk.get(1).copied().unwrap_or(0);
        let third = chunk.get(2).copied().unwrap_or(0);
        output.push(TABLE[(first >> 2) as usize] as char);
        output.push(TABLE[(((first & 0x03) << 4) | (second >> 4)) as usize] as char);
        output.push(if chunk.len() > 1 {
            TABLE[(((second & 0x0f) << 2) | (third >> 6)) as usize] as char
        } else {
            '='
        });
        output.push(if chunk.len() > 2 {
            TABLE[(third & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    output
}
