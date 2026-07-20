use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

use pulldown_cmark::Event;
use pulldown_cmark::Options;
use pulldown_cmark::Parser;
use pulldown_cmark::Tag;
use pulldown_cmark::TagEnd;
use serde::Deserialize;
use serde::Serialize;
use walkdir::WalkDir;

pub const LOCAL_DOCS_INDEX_FILE: &str = "hcode-local-docs-index.json";
pub const MAX_DOCUMENT_BYTES: u64 = 1_048_576;
pub const MAX_INDEXED_BYTES: u64 = 64 * 1_048_576;
pub const MAX_DOCUMENTS: usize = 20_000;
const MAX_SEARCH_RESULTS: usize = 100;
const MAX_STORED_TEXT_CHARS: usize = 100_000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocsSource {
    pub id: String,
    pub root: PathBuf,
    pub label: String,
    pub license: LicenseMetadata,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LicenseMetadata {
    pub identifier: String,
    pub notice: Option<String>,
    pub source_url: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DocsUnavailableReason {
    SourceMissing,
    SourceNotDirectory,
    EmptyQuery,
    IndexMissing,
    SourceNotRegistered,
    CapacityExceeded,
    RemoteAccessUnsupported,
    InvalidDocument,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DocsIndexOutcome {
    Available(DocsIndexReport),
    Unavailable(DocsUnavailableReason),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocsIndexReport {
    pub source_id: String,
    pub indexed: usize,
    pub reused: usize,
    pub removed: usize,
    pub skipped_oversized: usize,
    pub document_count: usize,
    pub indexed_bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalDocsIndex {
    pub version: u32,
    pub sources: Vec<DocsSource>,
    pub documents: Vec<LocalDocsDocument>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalDocsDocument {
    pub source_id: String,
    pub relative_path: String,
    pub title: String,
    pub headings: Vec<String>,
    pub text: String,
    pub fingerprint: String,
    pub byte_len: u64,
    pub license: LicenseMetadata,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalDocsSearchRequest {
    pub index_dir: PathBuf,
    pub query: String,
    pub project_context: Vec<String>,
    pub source_ids: Vec<String>,
    pub limit: usize,
}

impl LocalDocsSearchRequest {
    pub fn new(index_dir: impl AsRef<Path>, query: impl Into<String>) -> Self {
        Self {
            index_dir: index_dir.as_ref().to_path_buf(),
            query: query.into(),
            project_context: Vec::new(),
            source_ids: Vec::new(),
            limit: 20,
        }
    }

    pub fn project_context(mut self, project_context: Vec<String>) -> Self {
        self.project_context = project_context;
        self
    }

    pub fn source_ids(mut self, source_ids: Vec<String>) -> Self {
        self.source_ids = source_ids;
        self
    }

    pub fn limit(mut self, limit: usize) -> Self {
        self.limit = limit;
        self
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LocalDocsSearchOutcome {
    Available(Vec<LocalDocsSearchResult>),
    Unavailable(DocsUnavailableReason),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalDocsSearchResult {
    pub source_id: String,
    pub relative_path: String,
    pub title: String,
    pub summary: String,
    pub score: usize,
    pub line: usize,
    pub column: usize,
    pub source_url: Option<String>,
    pub license: LicenseMetadata,
}

pub fn register_docs_source(
    index_dir: impl AsRef<Path>,
    source: DocsSource,
) -> io::Result<DocsIndexOutcome> {
    validate_source(&source)?;
    if let Some(reason) = unavailable_source(&source) {
        return Ok(DocsIndexOutcome::Unavailable(reason));
    }
    let index_dir = index_dir.as_ref();
    let mut index = load_or_default(index_dir)?;
    index.sources.retain(|current| current.id != source.id);
    index.sources.push(source.clone());
    index.sources.sort_by(|left, right| left.id.cmp(&right.id));
    index_source(&mut index, &source, index_dir)
}

pub fn update_docs_source(
    index_dir: impl AsRef<Path>,
    source_id: &str,
) -> io::Result<DocsIndexOutcome> {
    let index_dir = index_dir.as_ref();
    let path = index_dir.join(LOCAL_DOCS_INDEX_FILE);
    if !path.exists() {
        return Ok(DocsIndexOutcome::Unavailable(
            DocsUnavailableReason::IndexMissing,
        ));
    }
    let mut index = read_index(&path)?;
    let Some(source) = index
        .sources
        .iter()
        .find(|source| source.id == source_id)
        .cloned()
    else {
        return Ok(DocsIndexOutcome::Unavailable(
            DocsUnavailableReason::SourceNotRegistered,
        ));
    };
    if let Some(reason) = unavailable_source(&source) {
        return Ok(DocsIndexOutcome::Unavailable(reason));
    }
    index_source(&mut index, &source, index_dir)
}

pub fn load_local_docs_index(index_dir: impl AsRef<Path>) -> io::Result<Option<LocalDocsIndex>> {
    let path = index_dir.as_ref().join(LOCAL_DOCS_INDEX_FILE);
    if !path.exists() {
        return Ok(None);
    }
    read_index(&path).map(Some)
}

pub fn search_local_docs(request: &LocalDocsSearchRequest) -> io::Result<LocalDocsSearchOutcome> {
    let terms = query_terms(&request.query);
    if terms.is_empty() {
        return Ok(LocalDocsSearchOutcome::Unavailable(
            DocsUnavailableReason::EmptyQuery,
        ));
    }
    let Some(index) = load_local_docs_index(&request.index_dir)? else {
        return Ok(LocalDocsSearchOutcome::Unavailable(
            DocsUnavailableReason::IndexMissing,
        ));
    };
    let mut results = index
        .documents
        .iter()
        .filter(|document| {
            request.source_ids.is_empty() || request.source_ids.contains(&document.source_id)
        })
        .filter_map(|document| search_document(document, &terms, &request.project_context))
        .collect::<Vec<_>>();
    results.sort_by(|left, right| {
        right
            .score
            .cmp(&left.score)
            .then_with(|| left.source_id.cmp(&right.source_id))
            .then_with(|| left.relative_path.cmp(&right.relative_path))
    });
    results.truncate(request.limit.clamp(1, MAX_SEARCH_RESULTS));
    Ok(LocalDocsSearchOutcome::Available(results))
}

fn validate_source(source: &DocsSource) -> io::Result<()> {
    if source.id.trim().is_empty()
        || source.label.trim().is_empty()
        || source.license.identifier.trim().is_empty()
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "source id, label, and license identifier are required",
        ));
    }
    Ok(())
}

fn unavailable_source(source: &DocsSource) -> Option<DocsUnavailableReason> {
    if is_remote_path(&source.root) {
        Some(DocsUnavailableReason::RemoteAccessUnsupported)
    } else if !source.root.exists() {
        Some(DocsUnavailableReason::SourceMissing)
    } else if !source.root.is_dir() {
        Some(DocsUnavailableReason::SourceNotDirectory)
    } else {
        None
    }
}

fn index_source(
    index: &mut LocalDocsIndex,
    source: &DocsSource,
    index_dir: &Path,
) -> io::Result<DocsIndexOutcome> {
    let previous = index
        .documents
        .iter()
        .filter(|document| document.source_id == source.id)
        .map(|document| (document.relative_path.clone(), document.clone()))
        .collect::<BTreeMap<_, _>>();
    let mut documents = index
        .documents
        .iter()
        .filter(|document| document.source_id != source.id)
        .cloned()
        .collect::<Vec<_>>();
    let mut indexed = 0;
    let mut reused = 0;
    let mut skipped_oversized = 0;
    let mut indexed_bytes = documents
        .iter()
        .map(|document| document.byte_len)
        .sum::<u64>();

    for entry in WalkDir::new(&source.root)
        .follow_links(false)
        .into_iter()
        .filter_entry(|entry| entry.file_name() != ".git")
    {
        let entry = entry.map_err(io::Error::other)?;
        if !entry.file_type().is_file() || !supported_document(entry.path()) {
            continue;
        }
        if documents.len() >= MAX_DOCUMENTS {
            return Ok(DocsIndexOutcome::Unavailable(
                DocsUnavailableReason::CapacityExceeded,
            ));
        }
        let byte_len = entry.metadata().map_err(io::Error::other)?.len();
        if byte_len > MAX_DOCUMENT_BYTES {
            skipped_oversized += 1;
            continue;
        }
        if indexed_bytes.saturating_add(byte_len) > MAX_INDEXED_BYTES {
            return Ok(DocsIndexOutcome::Unavailable(
                DocsUnavailableReason::CapacityExceeded,
            ));
        }
        let raw = fs::read_to_string(entry.path())?;
        let relative_path = relative_path(&source.root, entry.path());
        let fingerprint = fingerprint(&raw);
        if let Some(existing) = previous.get(&relative_path).filter(|existing| {
            existing.fingerprint == fingerprint && existing.license == source.license
        }) {
            indexed_bytes += existing.byte_len;
            documents.push(existing.clone());
            reused += 1;
            continue;
        }
        let (title, headings, text) = parse_document(entry.path(), &raw)?;
        documents.push(LocalDocsDocument {
            source_id: source.id.clone(),
            relative_path,
            title,
            headings,
            text,
            fingerprint,
            byte_len,
            license: source.license.clone(),
        });
        indexed_bytes += byte_len;
        indexed += 1;
    }
    let current_count = documents
        .iter()
        .filter(|document| document.source_id == source.id)
        .count();
    let removed = previous.len().saturating_sub(current_count);
    documents.sort_by(|left, right| {
        left.source_id
            .cmp(&right.source_id)
            .then_with(|| left.relative_path.cmp(&right.relative_path))
    });
    index.documents = documents;
    save_index(index_dir, index)?;
    Ok(DocsIndexOutcome::Available(DocsIndexReport {
        source_id: source.id.clone(),
        indexed,
        reused,
        removed,
        skipped_oversized,
        document_count: current_count,
        indexed_bytes,
    }))
}

fn load_or_default(index_dir: &Path) -> io::Result<LocalDocsIndex> {
    load_local_docs_index(index_dir).map(|index| {
        index.unwrap_or(LocalDocsIndex {
            version: 1,
            sources: Vec::new(),
            documents: Vec::new(),
        })
    })
}

fn read_index(path: &Path) -> io::Result<LocalDocsIndex> {
    serde_json::from_slice(&fs::read(path)?).map_err(invalid_data)
}

fn save_index(index_dir: &Path, index: &LocalDocsIndex) -> io::Result<()> {
    fs::create_dir_all(index_dir)?;
    let path = index_dir.join(LOCAL_DOCS_INDEX_FILE);
    let temporary = path.with_extension("json.tmp");
    fs::write(
        &temporary,
        serde_json::to_vec_pretty(index).map_err(invalid_data)?,
    )?;
    if path.exists() {
        fs::remove_file(&path)?;
    }
    fs::rename(temporary, path)
}

fn parse_document(path: &Path, raw: &str) -> io::Result<(String, Vec<String>, String)> {
    match path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
        .as_str()
    {
        "md" | "markdown" => Ok(parse_markdown(raw)),
        "html" | "htm" => Ok(parse_html(path, raw)),
        "json" => parse_json(path, raw),
        _ => Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "unsupported document type",
        )),
    }
}

fn parse_markdown(raw: &str) -> (String, Vec<String>, String) {
    let mut text = String::new();
    let mut headings = Vec::new();
    let mut heading = String::new();
    let mut in_heading = false;
    for event in Parser::new_ext(raw, Options::all()) {
        match event {
            Event::Start(Tag::Heading { .. }) => {
                in_heading = true;
                heading.clear();
            }
            Event::End(TagEnd::Heading(_)) => {
                let value = normalize(&heading);
                if !value.is_empty() {
                    headings.push(value);
                }
                in_heading = false;
                text.push('\n');
            }
            Event::Text(value) | Event::Code(value) => {
                if in_heading {
                    heading.push_str(&value);
                    heading.push(' ');
                }
                text.push_str(&value);
                text.push(' ');
            }
            Event::SoftBreak | Event::HardBreak | Event::End(TagEnd::Paragraph) => text.push('\n'),
            _ => {}
        }
    }
    let title = headings
        .first()
        .cloned()
        .unwrap_or_else(|| "Untitled".to_owned());
    (
        title,
        headings,
        truncate(&normalize(&text), MAX_STORED_TEXT_CHARS),
    )
}

fn parse_html(path: &Path, raw: &str) -> (String, Vec<String>, String) {
    let text = html_text(raw);
    let title = html_element(raw, "title").unwrap_or_else(|| fallback_title(path));
    let headings = ["h1", "h2", "h3"]
        .into_iter()
        .flat_map(|tag| html_elements(raw, tag))
        .collect();
    (
        title,
        headings,
        truncate(&normalize(&text), MAX_STORED_TEXT_CHARS),
    )
}

fn parse_json(path: &Path, raw: &str) -> io::Result<(String, Vec<String>, String)> {
    let value: serde_json::Value = serde_json::from_str(raw).map_err(invalid_data)?;
    let title = value
        .get("title")
        .and_then(serde_json::Value::as_str)
        .map(ToOwned::to_owned)
        .unwrap_or_else(|| fallback_title(path));
    let mut fragments = Vec::new();
    flatten_json(&value, &mut fragments);
    Ok((
        title,
        Vec::new(),
        truncate(&normalize(&fragments.join(" ")), MAX_STORED_TEXT_CHARS),
    ))
}

fn flatten_json(value: &serde_json::Value, output: &mut Vec<String>) {
    match value {
        serde_json::Value::Object(values) => {
            for (key, value) in values {
                output.push(key.clone());
                flatten_json(value, output);
            }
        }
        serde_json::Value::Array(values) => {
            for value in values {
                flatten_json(value, output);
            }
        }
        serde_json::Value::String(value) => output.push(value.clone()),
        serde_json::Value::Number(value) => output.push(value.to_string()),
        serde_json::Value::Bool(value) => output.push(value.to_string()),
        serde_json::Value::Null => {}
    }
}

fn search_document(
    document: &LocalDocsDocument,
    terms: &[String],
    context: &[String],
) -> Option<LocalDocsSearchResult> {
    let title = document.title.to_lowercase();
    let headings = document.headings.join(" ").to_lowercase();
    let text = document.text.to_lowercase();
    let path = document.relative_path.to_lowercase();
    let mut score = 0;
    for term in terms {
        let mut hit = 0;
        if title.contains(term) {
            hit += 10;
        }
        if headings.contains(term) {
            hit += 6;
        }
        if path.contains(term) {
            hit += 4;
        }
        if text.contains(term) {
            hit += 2;
        }
        if hit == 0 {
            return None;
        }
        score += hit;
    }
    score += context
        .iter()
        .map(|term| term.to_lowercase())
        .filter(|term| path.contains(term) || text.contains(term))
        .count()
        * 3;
    let offset = text.find(&terms[0]).unwrap_or(0);
    let (line, column) = line_column(&document.text, offset);
    Some(LocalDocsSearchResult {
        source_id: document.source_id.clone(),
        relative_path: document.relative_path.clone(),
        title: document.title.clone(),
        summary: contextual_summary(&document.text, offset),
        score,
        line,
        column,
        source_url: document.license.source_url.clone(),
        license: document.license.clone(),
    })
}

fn line_column(text: &str, byte_offset: usize) -> (usize, usize) {
    let before = &text[..byte_offset.min(text.len())];
    (
        before.bytes().filter(|byte| *byte == b'\n').count() + 1,
        before
            .rsplit('\n')
            .next()
            .map(|line| line.chars().count() + 1)
            .unwrap_or(1),
    )
}
fn contextual_summary(text: &str, offset: usize) -> String {
    let start = text[..offset.min(text.len())]
        .char_indices()
        .rev()
        .nth(80)
        .map(|(index, _)| index)
        .unwrap_or(0);
    truncate(&text[start..], 320)
}
fn query_terms(query: &str) -> Vec<String> {
    query
        .split_whitespace()
        .map(str::trim)
        .filter(|term| !term.is_empty())
        .map(str::to_lowercase)
        .collect()
}
fn normalize(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}
fn truncate(value: &str, maximum: usize) -> String {
    if value.chars().count() <= maximum {
        value.to_owned()
    } else {
        value.chars().take(maximum).collect()
    }
}
fn fingerprint(value: &str) -> String {
    let mut hash = 1_469_598_103_934_665_603_u64;
    for byte in value.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(1_099_511_628_211);
    }
    format!("{hash:016x}")
}
fn supported_document(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            matches!(
                extension.to_ascii_lowercase().as_str(),
                "md" | "markdown" | "html" | "htm" | "json"
            )
        })
}
fn relative_path(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .components()
        .filter_map(|part| part.as_os_str().to_str())
        .collect::<Vec<_>>()
        .join("/")
}
fn fallback_title(path: &Path) -> String {
    path.file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("Untitled")
        .replace(['-', '_'], " ")
}
fn is_remote_path(path: &Path) -> bool {
    let value = path.to_string_lossy();
    value.contains("://") || value.starts_with("git@")
}
fn html_text(raw: &str) -> String {
    let mut output = String::new();
    let mut in_tag = false;
    for character in raw.chars() {
        match character {
            '<' => {
                in_tag = true;
                output.push(' ');
            }
            '>' => in_tag = false,
            _ if !in_tag => output.push(character),
            _ => {}
        }
    }
    decode_html(&output)
}
fn html_element(raw: &str, tag: &str) -> Option<String> {
    html_elements(raw, tag).into_iter().next()
}
fn html_elements(raw: &str, tag: &str) -> Vec<String> {
    let lower = raw.to_lowercase();
    let open = format!("<{tag}");
    let close = format!("</{tag}>");
    let mut cursor = 0;
    let mut output = Vec::new();
    while let Some(start) = lower[cursor..].find(&open).map(|offset| cursor + offset) {
        let Some(content_start) = lower[start..].find('>').map(|offset| start + offset + 1) else {
            break;
        };
        let Some(end) = lower[content_start..]
            .find(&close)
            .map(|offset| content_start + offset)
        else {
            break;
        };
        output.push(normalize(&html_text(&raw[content_start..end])));
        cursor = end + close.len();
    }
    output
}
fn decode_html(value: &str) -> String {
    value
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}
fn invalid_data(error: serde_json::Error) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, error)
}
