use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

use crate::MigrationReport;
use crate::SourceStack;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SemanticNodeKind {
    Column,
    Row,
    Stack,
    List,
    Text,
    Button,
    Input,
    Image,
    Toggle,
    CustomComponent,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticNode {
    pub kind: SemanticNodeKind,
    pub value: Option<String>,
    pub source_name: Option<String>,
    pub children: Vec<SemanticNode>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticPage {
    pub source_path: PathBuf,
    pub target_name: String,
    pub title: Option<String>,
    pub nodes: Vec<SemanticNode>,
    pub interactions: Vec<SemanticInteraction>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticComponent {
    pub source_path: PathBuf,
    pub target_name: String,
    pub properties: Vec<SemanticProperty>,
    pub events: Vec<String>,
    pub slots: Vec<String>,
    pub lifecycle: Vec<String>,
    pub nodes: Vec<SemanticNode>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticProperty {
    pub name: String,
    pub value_type: SemanticValueType,
    pub required: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SemanticValueType {
    String,
    Number,
    Boolean,
    Object,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticInteraction {
    pub event: String,
    pub handler: String,
    pub target: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticRoute {
    pub source_path: String,
    pub target_page: String,
    pub parameters: Vec<SemanticProperty>,
    pub supports_back: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticState {
    pub source_path: PathBuf,
    pub target_name: String,
    pub fields: Vec<SemanticProperty>,
    pub actions: Vec<String>,
    pub storage: Vec<SemanticStorageOperation>,
    pub source_pattern: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticApi {
    pub source_path: PathBuf,
    pub target_name: String,
    pub operations: Vec<SemanticApiOperation>,
    pub storage: Vec<SemanticStorageOperation>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticApiOperation {
    pub name: String,
    pub method: String,
    pub endpoint: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticStorageOperation {
    pub name: String,
    pub kind: SemanticStorageKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SemanticStorageKind {
    Preferences,
    RelationalStore,
    File,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PlatformCapability {
    Camera,
    Location,
    Notification,
    Payment,
    Media,
    Clipboard,
    Share,
    Network,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PlatformCapabilityUse {
    pub source_path: PathBuf,
    pub capability: PlatformCapability,
    pub source_api: String,
    pub harmony_api: String,
    pub permission: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SemanticResource {
    pub source_path: PathBuf,
    pub target_path: PathBuf,
    pub kind: SemanticResourceKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SemanticResourceKind {
    Image,
    Font,
    Localization,
    Theme,
    Style,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationSemanticModel {
    pub source_stack: SourceStack,
    pub pages: Vec<SemanticPage>,
    pub components: Vec<SemanticComponent>,
    pub routes: Vec<SemanticRoute>,
    pub states: Vec<SemanticState>,
    pub apis: Vec<SemanticApi>,
    pub capabilities: Vec<PlatformCapabilityUse>,
    pub resources: Vec<SemanticResource>,
}

pub fn analyze_semantics(report: &MigrationReport) -> io::Result<MigrationSemanticModel> {
    let pages = report
        .page_mapping
        .iter()
        .map(|mapping| {
            analyze_page(
                &mapping.source,
                &mapping.target,
                report.source_project.source_stack,
            )
        })
        .collect::<io::Result<Vec<_>>>()?;
    let components = report
        .component_mapping
        .iter()
        .map(|mapping| {
            analyze_component(
                &mapping.source,
                &mapping.target,
                report.source_project.source_stack,
            )
        })
        .collect::<io::Result<Vec<_>>>()?;
    let routes = analyze_routes(report, &pages)?;
    let states = report
        .state_mapping
        .iter()
        .map(|mapping| analyze_state(&mapping.source, &mapping.target))
        .collect::<io::Result<Vec<_>>>()?;
    let apis = report
        .api_mapping
        .iter()
        .map(|mapping| analyze_api(&mapping.source, &mapping.target))
        .collect::<io::Result<Vec<_>>>()?;
    let mut capabilities = Vec::new();
    let mut capability_sources = report
        .source_project
        .pages
        .iter()
        .chain(report.source_project.components.iter())
        .chain(report.source_project.api_files.iter())
        .chain(report.source_project.state_files.iter())
        .chain(report.source_project.route_files.iter())
        .cloned()
        .collect::<Vec<_>>();
    capability_sources.extend(
        crate::collect_source_files(&report.source_project.source_root)?
            .into_iter()
            .filter(|path| {
                path.extension()
                    .and_then(|extension| extension.to_str())
                    .is_some_and(|extension| {
                        matches!(
                            extension.to_ascii_lowercase().as_str(),
                            "java"
                                | "kt"
                                | "kts"
                                | "js"
                                | "jsx"
                                | "ts"
                                | "tsx"
                                | "dart"
                                | "json"
                                | "yaml"
                                | "yml"
                                | "xml"
                        )
                    })
            })
            .take(1_000),
    );
    for relative_path in [
        "package.json",
        "pubspec.yaml",
        "app.json",
        "AndroidManifest.xml",
        "app/src/main/AndroidManifest.xml",
    ] {
        let path = report.source_project.source_root.join(relative_path);
        if path.is_file() {
            capability_sources.push(path);
        }
    }
    capability_sources.sort();
    capability_sources.dedup();
    for source_path in &capability_sources {
        let source = read_source(source_path)?;
        detect_capabilities(source_path, &source, &mut capabilities);
    }
    let resources = report
        .resource_mapping
        .iter()
        .map(|mapping| SemanticResource {
            source_path: mapping.source.clone(),
            target_path: mapping.target.clone(),
            kind: resource_kind(&mapping.source),
        })
        .collect();

    Ok(MigrationSemanticModel {
        source_stack: report.source_project.source_stack,
        pages,
        components,
        routes,
        states,
        apis,
        capabilities,
        resources,
    })
}

fn analyze_page(
    source_path: &Path,
    target_path: &Path,
    stack: SourceStack,
) -> io::Result<SemanticPage> {
    let source = read_source(source_path)?;
    let target_name = target_type_name(target_path);
    let nodes = extract_nodes(&source, stack);
    let interactions = extract_interactions(&source);
    let title = extract_first_literal(&source, &["title", "navigationBarTitleText", "Text("]);
    Ok(SemanticPage {
        source_path: source_path.to_path_buf(),
        target_name,
        title,
        nodes: ensure_visible_nodes(nodes, &source),
        interactions,
    })
}

fn analyze_component(
    source_path: &Path,
    target_path: &Path,
    stack: SourceStack,
) -> io::Result<SemanticComponent> {
    let source = read_source(source_path)?;
    Ok(SemanticComponent {
        source_path: source_path.to_path_buf(),
        target_name: target_type_name(target_path),
        properties: extract_properties(&source),
        events: extract_handlers(&source),
        slots: extract_slots(&source),
        lifecycle: extract_lifecycle(&source),
        nodes: ensure_visible_nodes(extract_nodes(&source, stack), &source),
    })
}

fn analyze_routes(
    report: &MigrationReport,
    pages: &[SemanticPage],
) -> io::Result<Vec<SemanticRoute>> {
    let mut declared = String::new();
    for path in &report.source_project.route_files {
        declared.push_str(&read_source(path)?);
        declared.push('\n');
    }
    Ok(pages
        .iter()
        .map(|page| {
            let source_path =
                route_path_for_page(&page.source_path, &report.source_project.source_root);
            SemanticRoute {
                parameters: extract_route_parameters(&declared, &source_path),
                supports_back: declared.contains("back")
                    || declared.contains("pop(")
                    || declared.contains("navigateBack"),
                source_path,
                target_page: format!("pages/{}", page.target_name),
            }
        })
        .collect())
}

fn analyze_state(source_path: &Path, target_path: &Path) -> io::Result<SemanticState> {
    let source = read_source(source_path)?;
    let source_pattern = if source.contains("createSlice") || source.contains("redux") {
        "redux"
    } else if source.contains("Bloc") || source.contains("Cubit") {
        "bloc"
    } else if source.contains("ChangeNotifier") || source.contains("Provider") {
        "provider"
    } else if source.contains("zustand") || source.contains("create(") {
        "store"
    } else {
        "observableState"
    };
    Ok(SemanticState {
        source_path: source_path.to_path_buf(),
        target_name: target_type_name(target_path),
        fields: extract_state_fields(&source),
        actions: extract_action_names(&source),
        storage: extract_storage_operations(&source),
        source_pattern: source_pattern.to_owned(),
    })
}

fn analyze_api(source_path: &Path, target_path: &Path) -> io::Result<SemanticApi> {
    let source = read_source(source_path)?;
    Ok(SemanticApi {
        source_path: source_path.to_path_buf(),
        target_name: target_type_name(target_path),
        operations: extract_api_operations(&source),
        storage: extract_storage_operations(&source),
    })
}

fn read_source(path: &Path) -> io::Result<String> {
    fs::read_to_string(path).or_else(|error| {
        if is_binary_resource(path) {
            Ok(String::new())
        } else {
            Err(error)
        }
    })
}

fn extract_nodes(source: &str, stack: SourceStack) -> Vec<SemanticNode> {
    let mappings: &[(&[&str], SemanticNodeKind)] = &[
        (
            &["Column(", "<Column", "<view", "LinearLayout", "VStack"],
            SemanticNodeKind::Column,
        ),
        (&["Row(", "<Row", "HStack"], SemanticNodeKind::Row),
        (
            &["Stack(", "<Stack", "FrameLayout", "ZStack"],
            SemanticNodeKind::Stack,
        ),
        (
            &[
                "ListView",
                "FlatList",
                "RecyclerView",
                "<list",
                "<ul",
                "LazyColumn",
            ],
            SemanticNodeKind::List,
        ),
        (
            &[
                "Text(", "<Text", "<text", "TextView", "<span", "<p", "<h1", "<h2",
            ],
            SemanticNodeKind::Text,
        ),
        (
            &["Button(", "<Button", "<button", "ElevatedButton", "<button"],
            SemanticNodeKind::Button,
        ),
        (
            &["TextInput", "TextField", "EditText", "<input", "<textarea"],
            SemanticNodeKind::Input,
        ),
        (
            &["Image(", "<Image", "<image", "ImageView", "<img"],
            SemanticNodeKind::Image,
        ),
        (
            &["Switch(", "Checkbox", "<switch", "<checkbox"],
            SemanticNodeKind::Toggle,
        ),
    ];
    let mut nodes = Vec::new();
    for (needles, kind) in mappings {
        for needle in *needles {
            let count = source.matches(needle).count().min(12);
            for _ in 0..count {
                let value = match kind {
                    SemanticNodeKind::Text | SemanticNodeKind::Button => {
                        extract_literal_after(source, needle)
                    }
                    _ => None,
                };
                nodes.push(SemanticNode {
                    kind: *kind,
                    value,
                    source_name: Some((*needle).trim_matches(['<', '(']).to_owned()),
                    children: Vec::new(),
                });
            }
        }
    }
    if matches!(stack, SourceStack::MiniProgram | SourceStack::WebH5) {
        for text in extract_tag_text(source) {
            if !nodes
                .iter()
                .any(|node| node.value.as_deref() == Some(&text))
            {
                nodes.push(SemanticNode {
                    kind: SemanticNodeKind::Text,
                    value: Some(text),
                    source_name: None,
                    children: Vec::new(),
                });
            }
        }
    }
    nodes
}

fn ensure_visible_nodes(mut nodes: Vec<SemanticNode>, source: &str) -> Vec<SemanticNode> {
    if nodes.is_empty() {
        let label = extract_first_quoted(source).unwrap_or_else(|| "Migrated content".to_owned());
        nodes.push(SemanticNode {
            kind: SemanticNodeKind::Text,
            value: Some(label),
            source_name: None,
            children: Vec::new(),
        });
    }
    nodes
}

fn extract_properties(source: &str) -> Vec<SemanticProperty> {
    let mut properties = Vec::new();
    for line in source.lines().take(400) {
        let trimmed = line.trim();
        if let Some((name, tail)) = trimmed.split_once(':') {
            let name = clean_identifier(
                name.trim_start_matches(|c: char| !c.is_ascii_alphabetic() && c != '_'),
            );
            if !name.is_empty()
                && name.len() < 48
                && !matches!(
                    name.as_str(),
                    "return" | "const" | "let" | "final" | "class"
                )
            {
                push_property(
                    &mut properties,
                    SemanticProperty {
                        required: !trimmed.contains('?'),
                        value_type: infer_value_type(tail),
                        name,
                    },
                );
            }
        }
        if properties.len() >= 16 {
            break;
        }
    }
    properties
}

fn extract_state_fields(source: &str) -> Vec<SemanticProperty> {
    let mut fields = extract_properties(source);
    if fields.is_empty() {
        for candidate in ["loading", "items", "error", "selectedIndex", "query"] {
            if source.contains(candidate) {
                push_property(
                    &mut fields,
                    SemanticProperty {
                        name: candidate.to_owned(),
                        value_type: if candidate == "loading" {
                            SemanticValueType::Boolean
                        } else if candidate == "selectedIndex" {
                            SemanticValueType::Number
                        } else {
                            SemanticValueType::String
                        },
                        required: true,
                    },
                );
            }
        }
    }
    fields
}

fn push_property(properties: &mut Vec<SemanticProperty>, property: SemanticProperty) {
    if !properties
        .iter()
        .any(|existing| existing.name == property.name)
    {
        properties.push(property);
    }
}

fn extract_interactions(source: &str) -> Vec<SemanticInteraction> {
    let events = [
        ("onClick", "click"),
        ("onPress", "click"),
        ("bindtap", "click"),
        ("@click", "click"),
        ("onChange", "change"),
        ("bindinput", "change"),
        ("onSubmit", "submit"),
        ("bindsubmit", "submit"),
    ];
    let mut interactions: Vec<SemanticInteraction> = Vec::new();
    for (needle, event) in events {
        if source.contains(needle) {
            let interaction = SemanticInteraction {
                event: event.to_owned(),
                handler: extract_handler_after(source, needle)
                    .unwrap_or_else(|| format!("handle{}", capitalize(event))),
                target: None,
            };
            if !interactions.iter().any(|existing| {
                existing.event == interaction.event && existing.handler == interaction.handler
            }) {
                interactions.push(interaction);
            }
        }
    }
    interactions
}

fn extract_handlers(source: &str) -> Vec<String> {
    let mut handlers = extract_interactions(source)
        .into_iter()
        .map(|interaction| interaction.handler)
        .collect::<Vec<_>>();
    handlers.sort();
    handlers.dedup();
    handlers
}

fn extract_slots(source: &str) -> Vec<String> {
    let mut slots = Vec::new();
    if [
        "props.children",
        "children:",
        "Widget child",
        "child:",
        "<slot",
        "<Slot",
    ]
    .iter()
    .any(|needle| source.contains(needle))
    {
        slots.push("content".to_owned());
    }
    if ["children:", "List<Widget>", "Widget[]", "ReactNode[]"]
        .iter()
        .any(|needle| source.contains(needle))
    {
        slots.push("items".to_owned());
    }
    slots
}

#[cfg(test)]
mod tests {
    use super::extract_interactions;

    #[test]
    fn extracts_each_event_handler_pair_once() {
        let interactions =
            extract_interactions("<Button onClick={save} /><Button onClick={save} />");

        assert_eq!(interactions.len(), 1);
        assert_eq!(interactions[0].event, "click");
        assert_eq!(interactions[0].handler, "save");
    }
}

fn extract_lifecycle(source: &str) -> Vec<String> {
    [
        ("useEffect", "aboutToAppear"),
        ("componentDidMount", "aboutToAppear"),
        ("initState", "aboutToAppear"),
        ("onLoad", "aboutToAppear"),
        ("componentWillUnmount", "aboutToDisappear"),
        ("dispose", "aboutToDisappear"),
        ("onUnload", "aboutToDisappear"),
    ]
    .into_iter()
    .filter(|(needle, _)| source.contains(needle))
    .map(|(_, target)| target.to_owned())
    .collect()
}

fn extract_action_names(source: &str) -> Vec<String> {
    let mut actions = Vec::new();
    for line in source.lines().take(500) {
        let line = line.trim();
        for marker in ["function ", "void ", "Future<", "async "] {
            if let Some(index) = line.find(marker) {
                let tail = &line[index + marker.len()..];
                let name = clean_identifier(tail);
                if !name.is_empty() && line.contains('(') {
                    actions.push(name);
                }
            }
        }
    }
    actions.sort();
    actions.dedup();
    actions.truncate(20);
    actions
}

fn extract_api_operations(source: &str) -> Vec<SemanticApiOperation> {
    let mut operations = Vec::new();
    for (needle, method) in [
        (".get(", "GET"),
        ("fetch(", "GET"),
        (".post(", "POST"),
        (".put(", "PUT"),
        (".delete(", "DELETE"),
        ("request(", "GET"),
    ] {
        for (index, _) in source.match_indices(needle).take(12) {
            let endpoint = extract_first_quoted(&source[index + needle.len()..])
                .unwrap_or_else(|| "/".to_owned());
            let name = operation_name(method, &endpoint, operations.len());
            if !operations.iter().any(|operation: &SemanticApiOperation| {
                operation.method == method && operation.endpoint == endpoint
            }) {
                operations.push(SemanticApiOperation {
                    name,
                    method: method.to_owned(),
                    endpoint,
                });
            }
        }
    }
    operations
}

fn extract_storage_operations(source: &str) -> Vec<SemanticStorageOperation> {
    let mut operations = Vec::new();
    let candidates = [
        (
            [
                "AsyncStorage",
                "SharedPreferences",
                "localStorage",
                "wx.setStorage",
            ]
            .as_slice(),
            SemanticStorageKind::Preferences,
            "preferences",
        ),
        (
            ["SQLite", "RoomDatabase", "sqflite", "indexedDB"].as_slice(),
            SemanticStorageKind::RelationalStore,
            "database",
        ),
        (
            ["File(", "FileSystem", "RNFS", "path_provider"].as_slice(),
            SemanticStorageKind::File,
            "files",
        ),
    ];
    for (needles, kind, name) in candidates {
        if needles.iter().any(|needle| source.contains(needle)) {
            operations.push(SemanticStorageOperation {
                name: name.to_owned(),
                kind,
            });
        }
    }
    operations
}

fn detect_capabilities(path: &Path, source: &str, output: &mut Vec<PlatformCapabilityUse>) {
    let mappings = [
        (
            PlatformCapability::Camera,
            &["Camera", "camera", "chooseImage"] as &[&str],
            "@kit.CameraKit",
            Some("ohos.permission.CAMERA"),
        ),
        (
            PlatformCapability::Location,
            &["Location", "Geolocation", "getLocation"],
            "@kit.LocationKit",
            Some("ohos.permission.APPROXIMATELY_LOCATION"),
        ),
        (
            PlatformCapability::Notification,
            &["Notification", "notification", "Push"],
            "@kit.NotificationKit",
            None,
        ),
        (
            PlatformCapability::Payment,
            &["Payment", "pay(", "requestPayment"],
            "@kit.PaymentKit",
            None,
        ),
        (
            PlatformCapability::Media,
            &["MediaPlayer", "Video", "Audio", "AVPlayer"],
            "@kit.MediaKit",
            None,
        ),
        (
            PlatformCapability::Clipboard,
            &["Clipboard", "clipboard"],
            "@kit.BasicServicesKit",
            None,
        ),
        (
            PlatformCapability::Share,
            &["Share", "share("],
            "@kit.AbilityKit",
            None,
        ),
        (
            PlatformCapability::Network,
            &["fetch(", "axios", "http."],
            "@kit.NetworkKit",
            Some("ohos.permission.INTERNET"),
        ),
    ];
    for (capability, needles, harmony_api, permission) in mappings {
        if let Some(source_api) = needles.iter().find(|needle| source.contains(**needle)) {
            let candidate = PlatformCapabilityUse {
                source_path: path.to_path_buf(),
                capability,
                source_api: (*source_api).to_owned(),
                harmony_api: harmony_api.to_owned(),
                permission: permission.map(str::to_owned),
            };
            if !output.iter().any(|existing| {
                existing.source_path == candidate.source_path
                    && existing.capability == candidate.capability
            }) {
                output.push(candidate);
            }
        }
    }
}

fn extract_route_parameters(source: &str, route: &str) -> Vec<SemanticProperty> {
    if source.contains(route) && (source.contains("params") || source.contains("arguments")) {
        vec![SemanticProperty {
            name: "params".to_owned(),
            value_type: SemanticValueType::Object,
            required: false,
        }]
    } else {
        Vec::new()
    }
}

fn route_path_for_page(path: &Path, root: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .with_extension("")
        .to_string_lossy()
        .replace('\\', "/")
}

fn resource_kind(path: &Path) -> SemanticResourceKind {
    match path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
    {
        "ttf" | "otf" | "woff" | "woff2" => SemanticResourceKind::Font,
        "json" | "arb" | "strings" => SemanticResourceKind::Localization,
        "css" | "scss" | "less" => SemanticResourceKind::Style,
        "xml" if path.to_string_lossy().contains("values") => SemanticResourceKind::Theme,
        _ => SemanticResourceKind::Image,
    }
}

fn infer_value_type(value: &str) -> SemanticValueType {
    let lower = value.to_ascii_lowercase();
    if lower.contains("bool") || lower.contains("true") || lower.contains("false") {
        SemanticValueType::Boolean
    } else if lower.contains("int") || lower.contains("double") || lower.contains("number") {
        SemanticValueType::Number
    } else if lower.contains("string") || lower.contains("char") {
        SemanticValueType::String
    } else {
        SemanticValueType::Object
    }
}

fn target_type_name(path: &Path) -> String {
    let raw = path
        .file_stem()
        .and_then(|name| name.to_str())
        .unwrap_or("Migrated");
    let mut result = raw
        .split(|character: char| !character.is_ascii_alphanumeric())
        .filter(|part| !part.is_empty())
        .map(capitalize)
        .collect::<String>();
    if result.is_empty() {
        result.push_str("Migrated");
    }
    if result.starts_with(|character: char| character.is_ascii_digit()) {
        result.insert_str(0, "Migrated");
    }
    result
}

fn clean_identifier(value: &str) -> String {
    value
        .trim()
        .chars()
        .skip_while(|character| !character.is_ascii_alphabetic() && *character != '_')
        .take_while(|character| character.is_ascii_alphanumeric() || *character == '_')
        .collect()
}

fn capitalize(value: &str) -> String {
    let mut characters = value.chars();
    characters
        .next()
        .map(|first| first.to_ascii_uppercase().to_string() + characters.as_str())
        .unwrap_or_default()
}

fn extract_first_literal(source: &str, needles: &[&str]) -> Option<String> {
    needles.iter().find_map(|needle| {
        source
            .find(needle)
            .and_then(|index| extract_first_quoted(&source[index + needle.len()..]))
    })
}

fn extract_literal_after(source: &str, needle: &str) -> Option<String> {
    source
        .find(needle)
        .and_then(|index| extract_first_quoted(&source[index + needle.len()..]))
}

fn extract_first_quoted(source: &str) -> Option<String> {
    for quote in ['\'', '"', '`'] {
        if let Some(start) = source.find(quote) {
            let rest = &source[start + quote.len_utf8()..];
            if let Some(end) = rest.find(quote) {
                let value = rest[..end].trim();
                if !value.is_empty() && value.len() <= 160 {
                    return Some(value.to_owned());
                }
            }
        }
    }
    None
}

fn extract_handler_after(source: &str, needle: &str) -> Option<String> {
    let index = source.find(needle)?;
    let tail = &source[index + needle.len()..];
    let separator = tail.find(['=', ':'])?;
    let name = clean_identifier(&tail[separator + 1..]);
    (!name.is_empty()).then_some(name)
}

fn extract_tag_text(source: &str) -> Vec<String> {
    let mut values = Vec::new();
    let mut rest = source;
    while let Some(close) = rest.find('>') {
        rest = &rest[close + 1..];
        let Some(open) = rest.find('<') else { break };
        let value = rest[..open].trim();
        if !value.is_empty() && !value.contains(['{', '}']) && value.len() <= 160 {
            values.push(value.to_owned());
        }
        rest = &rest[open..];
    }
    values.sort();
    values.dedup();
    values.truncate(24);
    values
}

fn operation_name(method: &str, endpoint: &str, index: usize) -> String {
    let tail = endpoint
        .split(['/', '?', ':'])
        .filter(|part| !part.is_empty() && part.chars().any(char::is_alphabetic))
        .next_back()
        .unwrap_or("data");
    format!(
        "{}{}{}",
        method.to_ascii_lowercase(),
        capitalize(&clean_identifier(tail)),
        index
    )
}

fn is_binary_resource(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|extension| extension.to_str())
            .unwrap_or_default(),
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "svg" | "ttf" | "otf" | "woff" | "woff2"
    )
}
