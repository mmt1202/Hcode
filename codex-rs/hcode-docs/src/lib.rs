//! OpenHarmony official documentation indexing for HCode.

mod local_index;

pub use local_index::*;

use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::Component;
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

pub const DEFAULT_OPENHARMONY_DOCS_REPOSITORY: &str = "https://gitee.com/openharmony/docs";
pub const DEFAULT_OPENHARMONY_DOCS_BRANCH: &str = "master";
pub const OPENHARMONY_DOCS_INDEX_FILE: &str = "openharmony-docs-index.json";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsIndexRequest {
    pub source_root: PathBuf,
    pub output_dir: PathBuf,
    pub source_repository: String,
    pub source_commit: Option<String>,
}

impl OpenHarmonyDocsIndexRequest {
    pub fn new(source_root: impl AsRef<Path>, output_dir: impl AsRef<Path>) -> Self {
        Self {
            source_root: source_root.as_ref().to_path_buf(),
            output_dir: output_dir.as_ref().to_path_buf(),
            source_repository: DEFAULT_OPENHARMONY_DOCS_REPOSITORY.to_owned(),
            source_commit: None,
        }
    }

    pub fn source_repository(mut self, source_repository: impl Into<String>) -> Self {
        self.source_repository = source_repository.into();
        self
    }

    pub fn source_commit(mut self, source_commit: impl Into<String>) -> Self {
        self.source_commit = Some(source_commit.into());
        self
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsIndexReport {
    pub source_root: PathBuf,
    pub output_dir: PathBuf,
    pub index_file: PathBuf,
    pub documents_indexed: usize,
    pub image_references_removed: usize,
}

impl OpenHarmonyDocsIndexReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = vec![
            "# HCode OpenHarmony 文档索引报告".to_owned(),
            String::new(),
            format!("- 文档源: {}", render_path(&self.source_root)),
            format!("- 索引目录: {}", render_path(&self.output_dir)),
            format!("- 索引文件: {}", render_path(&self.index_file)),
            format!("- 文档数: {}", self.documents_indexed),
            format!("- 移除图片引用: {}", self.image_references_removed),
        ];
        lines.push(String::new());
        lines.join("\n")
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenHarmonyDocsIndex {
    pub source_repository: String,
    pub source_commit: Option<String>,
    pub documents: Vec<OpenHarmonyDocEntry>,
}

impl OpenHarmonyDocsIndex {
    pub fn from_json_str(raw: &str) -> io::Result<Self> {
        serde_json::from_str(raw).map_err(invalid_data)
    }

    pub fn load(index_dir: impl AsRef<Path>) -> io::Result<Self> {
        let index_file = index_dir.as_ref().join(OPENHARMONY_DOCS_INDEX_FILE);
        let raw = fs::read_to_string(&index_file)?;
        Self::from_json_str(&raw)
    }

    fn save(&self, output_dir: &Path) -> io::Result<PathBuf> {
        fs::create_dir_all(output_dir)?;
        let index_file = output_dir.join(OPENHARMONY_DOCS_INDEX_FILE);
        let raw = serde_json::to_string_pretty(self).map_err(invalid_data)?;
        fs::write(&index_file, raw)?;
        Ok(index_file)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenHarmonyDocEntry {
    pub relative_path: String,
    pub title: String,
    pub headings: Vec<String>,
    pub keywords: Vec<String>,
    pub snippet: String,
    pub source_repository: String,
    pub source_commit: Option<String>,
    pub source_url: String,
}

pub fn index_openharmony_docs(
    request: &OpenHarmonyDocsIndexRequest,
) -> io::Result<OpenHarmonyDocsIndexReport> {
    let mut documents = Vec::new();
    let mut image_references_removed = 0;
    let mut markdown_files = markdown_files(&request.source_root)?;
    markdown_files.sort_by(|left, right| {
        relative_path(&request.source_root, left).cmp(&relative_path(&request.source_root, right))
    });

    for path in markdown_files {
        let raw = fs::read_to_string(&path)?;
        let parsed = parse_markdown(&raw);
        image_references_removed += parsed.image_references_removed;
        let relative_path = relative_path(&request.source_root, &path);
        documents.push(OpenHarmonyDocEntry {
            source_url: source_url(
                &request.source_repository,
                request.source_commit.as_deref(),
                &relative_path,
            ),
            source_repository: request.source_repository.clone(),
            source_commit: request.source_commit.clone(),
            title: parsed.title.unwrap_or_else(|| fallback_title(&path)),
            headings: parsed.headings,
            keywords: parsed.keywords,
            snippet: parsed.snippet,
            relative_path,
        });
    }

    let index = OpenHarmonyDocsIndex {
        source_repository: request.source_repository.clone(),
        source_commit: request.source_commit.clone(),
        documents,
    };
    let index_file = index.save(&request.output_dir)?;

    Ok(OpenHarmonyDocsIndexReport {
        source_root: request.source_root.clone(),
        output_dir: request.output_dir.clone(),
        documents_indexed: index.documents.len(),
        image_references_removed,
        index_file,
    })
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsSearchRequest {
    pub index_dir: PathBuf,
    pub query: String,
    pub limit: usize,
}

impl OpenHarmonyDocsSearchRequest {
    pub fn new(index_dir: impl AsRef<Path>, query: impl Into<String>) -> Self {
        Self {
            index_dir: index_dir.as_ref().to_path_buf(),
            query: query.into(),
            limit: 10,
        }
    }

    pub fn limit(mut self, limit: usize) -> Self {
        self.limit = limit;
        self
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsSearchReport {
    pub query: String,
    pub results: Vec<OpenHarmonyDocsSearchResult>,
}

impl OpenHarmonyDocsSearchReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = vec![
            "# HCode OpenHarmony 文档搜索结果".to_owned(),
            String::new(),
            format!("- 查询: {}", self.query),
            format!("- 命中数: {}", self.results.len()),
        ];

        if !self.results.is_empty() {
            lines.push(String::new());
            lines.push("## Results".to_owned());
            for (index, result) in self.results.iter().enumerate() {
                lines.push(format!(
                    "{}. {} ({})",
                    index + 1,
                    result.entry.title,
                    result.entry.relative_path
                ));
                lines.push(format!("   - 分数: {}", result.score));
                lines.push(format!("   - 来源: {}", result.entry.source_url));
                lines.push(format!("   - 命中词: {}", result.matched_terms.join(", ")));
            }
        }

        lines.push(String::new());
        lines.join("\n")
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsSearchResult {
    pub entry: OpenHarmonyDocEntry,
    pub score: usize,
    pub matched_terms: Vec<String>,
}

pub fn search_openharmony_docs(
    request: &OpenHarmonyDocsSearchRequest,
) -> io::Result<OpenHarmonyDocsSearchReport> {
    let index = OpenHarmonyDocsIndex::load(&request.index_dir)?;
    Ok(search_openharmony_docs_index(
        index,
        request.query.clone(),
        request.limit,
    ))
}

pub fn search_openharmony_docs_index(
    index: OpenHarmonyDocsIndex,
    query: String,
    limit: usize,
) -> OpenHarmonyDocsSearchReport {
    let terms = query_terms(&query);
    let mut results = index
        .documents
        .into_iter()
        .filter_map(|entry| score_entry(entry, &terms))
        .collect::<Vec<_>>();

    results.sort_by(|left, right| {
        right
            .score
            .cmp(&left.score)
            .then_with(|| left.entry.relative_path.cmp(&right.entry.relative_path))
    });
    results.truncate(limit);

    OpenHarmonyDocsSearchReport { query, results }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsSyncRequest {
    pub target_dir: PathBuf,
    pub repository: String,
    pub branch: String,
}

impl OpenHarmonyDocsSyncRequest {
    pub fn new(target_dir: impl AsRef<Path>) -> Self {
        Self {
            target_dir: target_dir.as_ref().to_path_buf(),
            repository: DEFAULT_OPENHARMONY_DOCS_REPOSITORY.to_owned(),
            branch: DEFAULT_OPENHARMONY_DOCS_BRANCH.to_owned(),
        }
    }

    pub fn repository(mut self, repository: impl Into<String>) -> Self {
        self.repository = repository.into();
        self
    }

    pub fn branch(mut self, branch: impl Into<String>) -> Self {
        self.branch = branch.into();
        self
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OpenHarmonyDocsSyncAction {
    Clone,
    Pull,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenHarmonyDocsSyncPlan {
    pub target_dir: PathBuf,
    pub repository: String,
    pub branch: String,
    pub action: OpenHarmonyDocsSyncAction,
    pub command: Vec<String>,
}

impl OpenHarmonyDocsSyncPlan {
    pub fn to_chinese_summary(&self) -> String {
        let action = match self.action {
            OpenHarmonyDocsSyncAction::Clone => "clone",
            OpenHarmonyDocsSyncAction::Pull => "pull",
        };
        let lines = [
            "# HCode OpenHarmony 文档同步计划".to_owned(),
            String::new(),
            format!("- 动作: {action}"),
            format!("- 仓库: {}", self.repository),
            format!("- 分支: {}", self.branch),
            format!("- 目标目录: {}", render_path(&self.target_dir)),
            format!("- 命令: {}", self.command.join(" ")),
            String::new(),
        ];
        lines.join("\n")
    }
}

pub fn plan_openharmony_docs_sync(request: &OpenHarmonyDocsSyncRequest) -> OpenHarmonyDocsSyncPlan {
    let action = if request.target_dir.join(".git").is_dir() {
        OpenHarmonyDocsSyncAction::Pull
    } else {
        OpenHarmonyDocsSyncAction::Clone
    };

    let command = match action {
        OpenHarmonyDocsSyncAction::Clone => vec![
            "git".to_owned(),
            "clone".to_owned(),
            "--depth".to_owned(),
            "1".to_owned(),
            "--branch".to_owned(),
            request.branch.clone(),
            request.repository.clone(),
            request.target_dir.display().to_string(),
        ],
        OpenHarmonyDocsSyncAction::Pull => vec![
            "git".to_owned(),
            "-C".to_owned(),
            request.target_dir.display().to_string(),
            "pull".to_owned(),
            "--ff-only".to_owned(),
            "origin".to_owned(),
            request.branch.clone(),
        ],
    };

    OpenHarmonyDocsSyncPlan {
        target_dir: request.target_dir.clone(),
        repository: request.repository.clone(),
        branch: request.branch.clone(),
        action,
        command,
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct ParsedMarkdown {
    title: Option<String>,
    headings: Vec<String>,
    keywords: Vec<String>,
    snippet: String,
    image_references_removed: usize,
}

fn parse_markdown(raw: &str) -> ParsedMarkdown {
    let mut options = Options::empty();
    options.insert(Options::ENABLE_TABLES);
    options.insert(Options::ENABLE_FOOTNOTES);
    options.insert(Options::ENABLE_STRIKETHROUGH);
    options.insert(Options::ENABLE_TASKLISTS);
    options.insert(Options::ENABLE_HEADING_ATTRIBUTES);

    let mut headings = Vec::new();
    let mut current_heading = None::<String>;
    let mut body_parts = Vec::new();
    let mut skip_image_depth = 0_usize;
    let mut image_references_removed = 0;

    for event in Parser::new_ext(raw, options) {
        match event {
            Event::Start(Tag::Image { .. }) => {
                skip_image_depth += 1;
                image_references_removed += 1;
            }
            Event::End(TagEnd::Image) => {
                skip_image_depth = skip_image_depth.saturating_sub(1);
            }
            Event::Start(Tag::Heading { .. }) if skip_image_depth == 0 => {
                current_heading = Some(String::new());
            }
            Event::End(TagEnd::Heading(_)) if skip_image_depth == 0 => {
                if let Some(heading) = current_heading.take() {
                    let heading = normalize_space(&heading);
                    if !heading.is_empty() {
                        headings.push(heading);
                    }
                }
            }
            Event::Text(text) | Event::Code(text) if skip_image_depth == 0 => {
                if let Some(heading) = current_heading.as_mut() {
                    append_text_part(heading, &text);
                } else {
                    body_parts.push(text.to_string());
                }
            }
            Event::SoftBreak | Event::HardBreak if skip_image_depth == 0 => {
                if let Some(heading) = current_heading.as_mut() {
                    heading.push(' ');
                } else {
                    body_parts.push(" ".to_owned());
                }
            }
            _ => {}
        }
    }

    let title = headings.first().cloned();
    let snippet = truncate_chars(&normalize_space(&body_parts.join(" ")), 320);
    let keywords = keywords(&[headings.join(" "), snippet.clone()].join(" "));

    ParsedMarkdown {
        title,
        headings,
        keywords,
        snippet,
        image_references_removed,
    }
}

fn markdown_files(source_root: &Path) -> io::Result<Vec<PathBuf>> {
    let mut files = Vec::new();
    for entry in WalkDir::new(source_root)
        .into_iter()
        .filter_entry(|entry| entry.file_name() != ".git")
    {
        let entry = entry.map_err(io::Error::other)?;
        if entry.file_type().is_file() && is_markdown_file(entry.path()) {
            files.push(entry.path().to_path_buf());
        }
    }
    Ok(files)
}

fn is_markdown_file(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            extension.eq_ignore_ascii_case("md") || extension.eq_ignore_ascii_case("markdown")
        })
}

fn score_entry(
    entry: OpenHarmonyDocEntry,
    terms: &[String],
) -> Option<OpenHarmonyDocsSearchResult> {
    if terms.is_empty() {
        return None;
    }

    let title = entry.title.to_lowercase();
    let headings = entry.headings.join(" ").to_lowercase();
    let keywords = entry.keywords.join(" ").to_lowercase();
    let snippet = entry.snippet.to_lowercase();
    let relative_path = entry.relative_path.to_lowercase();
    let mut score = 0;
    let mut matched_terms = Vec::new();

    for term in terms {
        let term_lower = term.to_lowercase();
        let mut term_score = 0;
        if title.contains(&term_lower) {
            term_score += 8;
        }
        if headings.contains(&term_lower) {
            term_score += 5;
        }
        if keywords.contains(&term_lower) {
            term_score += 3;
        }
        if snippet.contains(&term_lower) {
            term_score += 2;
        }
        if relative_path.contains(&term_lower) {
            term_score += 1;
        }
        if term_score == 0 {
            return None;
        }

        score += term_score;
        matched_terms.push(term.clone());
    }

    Some(OpenHarmonyDocsSearchResult {
        entry,
        score,
        matched_terms,
    })
}

fn query_terms(query: &str) -> Vec<String> {
    query
        .split_whitespace()
        .map(str::trim)
        .filter(|term| !term.is_empty())
        .map(ToOwned::to_owned)
        .collect()
}

fn keywords(text: &str) -> Vec<String> {
    let mut current = String::new();
    let mut keywords = BTreeSet::new();

    for character in text.chars() {
        if character.is_alphanumeric() || character == '_' || character == '-' {
            current.push(character);
        } else {
            push_keyword(&mut keywords, &mut current);
        }
    }
    push_keyword(&mut keywords, &mut current);

    keywords.into_iter().take(80).collect()
}

fn push_keyword(keywords: &mut BTreeSet<String>, current: &mut String) {
    let keyword = current.trim();
    if keyword.chars().count() >= 2 {
        keywords.insert(keyword.to_owned());
    }
    current.clear();
}

fn append_text_part(output: &mut String, text: &str) {
    if !output.is_empty() {
        output.push(' ');
    }
    output.push_str(text);
}

fn normalize_space(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn truncate_chars(text: &str, max_chars: usize) -> String {
    if text.chars().count() <= max_chars {
        return text.to_owned();
    }

    text.chars().take(max_chars).collect()
}

fn relative_path(root: &Path, path: &Path) -> String {
    let relative = path.strip_prefix(root).unwrap_or(path);
    relative
        .components()
        .filter_map(|component| match component {
            Component::Normal(segment) => segment.to_str().map(ToOwned::to_owned),
            _ => None,
        })
        .collect::<Vec<_>>()
        .join("/")
}

fn fallback_title(path: &Path) -> String {
    path.file_stem()
        .and_then(|file_stem| file_stem.to_str())
        .map(|file_stem| file_stem.replace(['-', '_'], " "))
        .unwrap_or_else(|| "Untitled".to_owned())
}

fn source_url(repository: &str, commit: Option<&str>, relative_path: &str) -> String {
    let revision = commit.unwrap_or(DEFAULT_OPENHARMONY_DOCS_BRANCH);
    format!(
        "{}/blob/{}/{}",
        repository.trim_end_matches('/'),
        revision,
        relative_path
    )
}

fn render_path(path: &Path) -> String {
    path.display().to_string().replace('\\', "/")
}

fn invalid_data(error: serde_json::Error) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, error)
}
