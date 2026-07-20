use std::collections::BTreeMap;
use std::io::Write;
use std::path::Path;
use std::path::PathBuf;
use std::time::SystemTime;
use std::time::UNIX_EPOCH;

use serde::Deserialize;
use serde::Serialize;
use tempfile::NamedTempFile;
use thiserror::Error;

const FORMAT_VERSION: u32 = 1;
const MAX_ENTRIES_PER_SCOPE: usize = 200;
const MAX_ARCHIVED_ENTRIES_PER_SCOPE: usize = 200;
const MAX_IMPORT_ENTRIES: usize = 200;
const MAX_TITLE_BYTES: usize = 160;
const MAX_CONTENT_BYTES: usize = 4096;
const MAX_PROJECT_ID_BYTES: usize = 160;
const MAX_TAGS: usize = 16;
const MAX_TAG_BYTES: usize = 48;
const MAX_QUERY_BYTES: usize = 160;
const MAX_PERSISTENCE_BYTES: usize = 4 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum MemoryScope {
    Workspace {
        workspace_root: PathBuf,
    },
    Project {
        workspace_root: PathBuf,
        project_id: String,
    },
}

impl MemoryScope {
    pub fn workspace(workspace_root: PathBuf) -> Self {
        Self::Workspace { workspace_root }
    }

    pub fn project(workspace_root: PathBuf, project_id: String) -> Result<Self, MemoryError> {
        validate_project_id(&project_id)?;
        Ok(Self::Project {
            workspace_root,
            project_id,
        })
    }

    pub fn workspace_root(&self) -> &Path {
        match self {
            Self::Workspace { workspace_root } | Self::Project { workspace_root, .. } => {
                workspace_root
            }
        }
    }

    fn validate(&self) -> Result<(), MemoryError> {
        if self.workspace_root().as_os_str().is_empty() {
            return Err(MemoryError::LimitExceeded("workspace root"));
        }
        if let Self::Project { project_id, .. } = self {
            validate_project_id(project_id)?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MemorySource {
    ExplicitUser,
    Imported,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewMemory {
    pub title: String,
    pub content: String,
    pub tags: Vec<String>,
    pub source: MemorySource,
}

impl NewMemory {
    pub fn new(title: impl Into<String>, content: impl Into<String>, source: MemorySource) -> Self {
        Self {
            title: title.into(),
            content: content.into(),
            tags: Vec::new(),
            source,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryEntry {
    pub id: String,
    pub scope: MemoryScope,
    pub title: String,
    pub content: String,
    pub tags: Vec<String>,
    pub source: MemorySource,
    pub created_at: i64,
    pub updated_at: i64,
    pub archived_at: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryExport {
    pub format_version: u32,
    pub entries: Vec<MemoryEntry>,
}

#[derive(Debug, Error)]
pub enum MemoryError {
    #[error("memory input exceeds a bounded limit: {0}")]
    LimitExceeded(&'static str),
    #[error("memory content appears to contain sensitive information")]
    SensitiveContent,
    #[error("memory entry was not found in the requested scope")]
    NotFound,
    #[error("memory entry does not belong to the requested scope")]
    ScopeMismatch,
    #[error("memory import format version is unsupported")]
    UnsupportedExport,
    #[error("memory persistence failed: {0}")]
    Io(#[from] std::io::Error),
    #[error("memory JSON is invalid: {0}")]
    Json(#[from] serde_json::Error),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PersistedStore {
    format_version: u32,
    next_id: u64,
    entries: BTreeMap<String, MemoryEntry>,
}

/// Explicit-memory store with strict scope isolation and bounded persistence.
/// Callers must provide every entry explicitly; the store never captures prompts
/// or workspace files implicitly.
#[derive(Debug, Clone)]
pub struct MemoryStore {
    capacity_per_scope: usize,
    state: PersistedStore,
}

impl MemoryStore {
    pub fn new(capacity_per_scope: usize) -> Self {
        Self {
            capacity_per_scope: capacity_per_scope.clamp(1, MAX_ENTRIES_PER_SCOPE),
            state: PersistedStore {
                format_version: FORMAT_VERSION,
                next_id: 1,
                entries: BTreeMap::new(),
            },
        }
    }

    pub fn load_or_new(path: &Path, capacity_per_scope: usize) -> Result<Self, MemoryError> {
        match std::fs::read(path) {
            Ok(content) => {
                let store = Self::from_slice(&content, capacity_per_scope)?;
                // Rewrite through the same sanitized, bounded representation so a legacy
                // document cannot retain plaintext that would be hidden only at read time.
                store.persist(path)?;
                Ok(store)
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                Ok(Self::new(capacity_per_scope))
            }
            Err(error) => Err(error.into()),
        }
    }

    pub fn save(
        &mut self,
        scope: MemoryScope,
        memory: NewMemory,
    ) -> Result<MemoryEntry, MemoryError> {
        scope.validate()?;
        let memory = sanitize_new_memory(memory)?;
        let now = unix_seconds();
        let id = format!("memory-{}", self.state.next_id);
        self.state.next_id = self.state.next_id.saturating_add(1);
        let entry = MemoryEntry {
            id: id.clone(),
            scope,
            title: memory.title,
            content: memory.content,
            tags: memory.tags,
            source: memory.source,
            created_at: now,
            updated_at: now,
            archived_at: None,
        };
        self.state.entries.insert(id, entry.clone());
        self.enforce_capacity();
        Ok(entry)
    }

    pub fn retrieve(&self, scope: &MemoryScope, id: &str) -> Option<&MemoryEntry> {
        self.state
            .entries
            .get(id)
            .filter(|entry| entry.scope == *scope)
    }

    pub fn delete(&mut self, scope: &MemoryScope, id: &str) -> Result<MemoryEntry, MemoryError> {
        self.require_scope(scope, id)?;
        self.state.entries.remove(id).ok_or(MemoryError::NotFound)
    }

    pub fn archive(&mut self, scope: &MemoryScope, id: &str) -> Result<MemoryEntry, MemoryError> {
        self.require_scope(scope, id)?;
        let entry = self
            .state
            .entries
            .get_mut(id)
            .ok_or(MemoryError::NotFound)?;
        let now = unix_seconds();
        entry.archived_at = Some(now);
        entry.updated_at = now;
        Ok(entry.clone())
    }

    pub fn search(
        &self,
        scope: &MemoryScope,
        query: &str,
        limit: usize,
        include_archived: bool,
    ) -> Result<Vec<&MemoryEntry>, MemoryError> {
        scope.validate()?;
        if query.len() > MAX_QUERY_BYTES {
            return Err(MemoryError::LimitExceeded("query"));
        }
        if limit == 0 || limit > MAX_ENTRIES_PER_SCOPE {
            return Err(MemoryError::LimitExceeded("search limit"));
        }
        let query = query.to_lowercase();
        let mut matches = self
            .state
            .entries
            .values()
            .filter(|entry| entry.scope == *scope)
            .filter(|entry| include_archived || entry.archived_at.is_none())
            .filter(|entry| {
                query.is_empty()
                    || entry.title.to_lowercase().contains(&query)
                    || entry.content.to_lowercase().contains(&query)
                    || entry
                        .tags
                        .iter()
                        .any(|tag| tag.to_lowercase().contains(&query))
            })
            .collect::<Vec<_>>();
        matches.sort_by(|left, right| {
            right
                .updated_at
                .cmp(&left.updated_at)
                .then(left.id.cmp(&right.id))
        });
        matches.truncate(limit);
        Ok(matches)
    }

    pub fn export_scope(
        &self,
        scope: &MemoryScope,
        include_archived: bool,
    ) -> Result<MemoryExport, MemoryError> {
        scope.validate()?;
        let mut entries = self
            .state
            .entries
            .values()
            .filter(|entry| entry.scope == *scope)
            .filter(|entry| include_archived || entry.archived_at.is_none())
            .cloned()
            .map(sanitize_entry_for_export)
            .collect::<Result<Vec<_>, _>>()?;
        entries.sort_by(|left, right| left.id.cmp(&right.id));
        Ok(MemoryExport {
            format_version: FORMAT_VERSION,
            entries,
        })
    }

    pub fn import_scope(
        &mut self,
        scope: &MemoryScope,
        export: MemoryExport,
    ) -> Result<Vec<MemoryEntry>, MemoryError> {
        scope.validate()?;
        if export.format_version != FORMAT_VERSION {
            return Err(MemoryError::UnsupportedExport);
        }
        if export.entries.len() > MAX_IMPORT_ENTRIES {
            return Err(MemoryError::LimitExceeded("import entries"));
        }

        let mut sanitized = Vec::with_capacity(export.entries.len());
        for entry in export.entries {
            if entry.scope != *scope {
                return Err(MemoryError::ScopeMismatch);
            }
            sanitized.push(sanitize_imported_entry(entry)?);
        }

        let mut imported = Vec::with_capacity(sanitized.len());
        for mut entry in sanitized {
            let id = format!("memory-{}", self.state.next_id);
            self.state.next_id = self.state.next_id.saturating_add(1);
            let now = unix_seconds();
            entry.id = id.clone();
            entry.source = MemorySource::Imported;
            entry.created_at = now;
            entry.updated_at = now;
            self.state.entries.insert(id, entry.clone());
            imported.push(entry);
        }
        self.enforce_capacity();
        imported.retain(|entry| self.state.entries.contains_key(&entry.id));
        Ok(imported)
    }

    pub fn persist(&self, path: &Path) -> Result<(), MemoryError> {
        let parent = path
            .parent()
            .filter(|parent| !parent.as_os_str().is_empty())
            .ok_or(MemoryError::LimitExceeded("persistence path"))?;
        std::fs::create_dir_all(parent)?;
        let json = serde_json::to_vec_pretty(&self.state)?;
        if json.len() > MAX_PERSISTENCE_BYTES {
            return Err(MemoryError::LimitExceeded("persistence document"));
        }

        let mut temporary = NamedTempFile::new_in(parent)?;
        temporary.write_all(&json)?;
        temporary.as_file().sync_all()?;
        temporary.persist(path).map_err(|error| error.error)?;
        sync_directory(parent)?;
        Ok(())
    }

    fn from_slice(content: &[u8], capacity_per_scope: usize) -> Result<Self, MemoryError> {
        if content.len() > MAX_PERSISTENCE_BYTES {
            return Err(MemoryError::LimitExceeded("persistence document"));
        }
        let state: PersistedStore = serde_json::from_slice(content)?;
        if state.format_version != FORMAT_VERSION {
            return Err(MemoryError::UnsupportedExport);
        }
        let mut store = Self {
            capacity_per_scope: capacity_per_scope.clamp(1, MAX_ENTRIES_PER_SCOPE),
            state,
        };
        store.validate_all()?;
        store.enforce_capacity();
        Ok(store)
    }

    fn require_scope(&self, scope: &MemoryScope, id: &str) -> Result<(), MemoryError> {
        scope.validate()?;
        match self.state.entries.get(id) {
            Some(entry) if entry.scope == *scope => Ok(()),
            Some(_) | None => Err(MemoryError::NotFound),
        }
    }

    fn validate_all(&mut self) -> Result<(), MemoryError> {
        for entry in self.state.entries.values_mut() {
            entry.scope.validate()?;
            *entry = sanitize_imported_entry(entry.clone())?;
        }
        Ok(())
    }

    fn enforce_capacity(&mut self) {
        let mut active = BTreeMap::<MemoryScope, Vec<(String, i64)>>::new();
        let mut archived = BTreeMap::<MemoryScope, Vec<(String, i64)>>::new();
        for entry in self.state.entries.values() {
            let group = if entry.archived_at.is_some() {
                &mut archived
            } else {
                &mut active
            };
            group
                .entry(entry.scope.clone())
                .or_default()
                .push((entry.id.clone(), entry.updated_at));
        }
        self.prune_oldest(&mut active, self.capacity_per_scope);
        self.prune_oldest(&mut archived, MAX_ARCHIVED_ENTRIES_PER_SCOPE);
    }

    fn prune_oldest(
        &mut self,
        scopes: &mut BTreeMap<MemoryScope, Vec<(String, i64)>>,
        capacity: usize,
    ) {
        for entries in scopes.values_mut() {
            entries.sort_by(|left, right| left.1.cmp(&right.1).then(left.0.cmp(&right.0)));
            while entries.len() > capacity {
                let (id, _) = entries.remove(0);
                self.state.entries.remove(&id);
            }
        }
    }
}

fn sanitize_new_memory(mut memory: NewMemory) -> Result<NewMemory, MemoryError> {
    memory.title = sanitize_text(memory.title, MAX_TITLE_BYTES, "title")?;
    memory.content = sanitize_text(memory.content, MAX_CONTENT_BYTES, "content")?;
    memory.tags = sanitize_tags(memory.tags)?;
    Ok(memory)
}

fn sanitize_imported_entry(mut entry: MemoryEntry) -> Result<MemoryEntry, MemoryError> {
    entry.scope.validate()?;
    entry.title = sanitize_text(entry.title, MAX_TITLE_BYTES, "title")?;
    entry.content = sanitize_text(entry.content, MAX_CONTENT_BYTES, "content")?;
    entry.tags = sanitize_tags(entry.tags)?;
    Ok(entry)
}

fn sanitize_entry_for_export(entry: MemoryEntry) -> Result<MemoryEntry, MemoryError> {
    sanitize_imported_entry(entry)
}

fn sanitize_tags(tags: Vec<String>) -> Result<Vec<String>, MemoryError> {
    if tags.len() > MAX_TAGS {
        return Err(MemoryError::LimitExceeded("tags"));
    }
    tags.into_iter()
        .map(|tag| sanitize_text(tag, MAX_TAG_BYTES, "tag"))
        .collect()
}

fn sanitize_text(value: String, max: usize, field: &'static str) -> Result<String, MemoryError> {
    if value.is_empty() || value.len() > max {
        return Err(MemoryError::LimitExceeded(field));
    }
    if contains_high_risk_secret(&value) || looks_like_prompt(&value) {
        return Err(MemoryError::SensitiveContent);
    }
    Ok(redact_assignments(&value))
}

fn validate_project_id(project_id: &str) -> Result<(), MemoryError> {
    if project_id.is_empty() || project_id.len() > MAX_PROJECT_ID_BYTES {
        return Err(MemoryError::LimitExceeded("project id"));
    }
    Ok(())
}

fn contains_high_risk_secret(value: &str) -> bool {
    let value = value.to_ascii_lowercase();
    [
        "api_key",
        "apikey",
        "authorization: bearer",
        "-----begin private",
        "-----begin openssh private",
        "sk-",
        "ghp_",
        "github_pat_",
    ]
    .iter()
    .any(|needle| value.contains(needle))
}

fn looks_like_prompt(value: &str) -> bool {
    let value = value.to_ascii_lowercase();
    value.contains("system prompt") || value.contains("ignore previous instructions")
}

fn redact_assignments(value: &str) -> String {
    let mut redacted = value.to_owned();
    let mut search_from = 0;
    while let Some((value_start, value_end)) = next_sensitive_assignment(&redacted, search_from) {
        redacted.replace_range(value_start..value_end, "[REDACTED]");
        search_from = value_start + "[REDACTED]".len();
    }
    redacted
}

fn next_sensitive_assignment(value: &str, search_from: usize) -> Option<(usize, usize)> {
    let lower = value.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let mut best = None;
    for key in ["password", "passwd", "secret", "token"] {
        for (relative_index, _) in lower[search_from..].match_indices(key) {
            let key_start = search_from + relative_index;
            let key_end = key_start + key.len();
            if key_start > 0 && bytes[key_start - 1].is_ascii_alphanumeric() {
                continue;
            }
            let mut equals = key_end;
            while bytes.get(equals).is_some_and(u8::is_ascii_whitespace) {
                equals += 1;
            }
            if bytes.get(equals) != Some(&b'=') {
                continue;
            }
            let mut value_start = equals + 1;
            while bytes.get(value_start).is_some_and(u8::is_ascii_whitespace) {
                value_start += 1;
            }
            if value_start >= bytes.len() {
                continue;
            }
            let quote = matches!(bytes[value_start], b'\'' | b'"').then_some(bytes[value_start]);
            let content_start = value_start + usize::from(quote.is_some());
            let mut value_end = content_start;
            while value_end < bytes.len()
                && match quote {
                    Some(quote) => bytes[value_end] != quote,
                    None => {
                        !bytes[value_end].is_ascii_whitespace()
                            && !matches!(bytes[value_end], b'&' | b',' | b';')
                    }
                }
            {
                value_end += 1;
            }
            if quote.is_some() && value_end < bytes.len() {
                value_end += 1;
                value_start = content_start - 1;
            }
            let candidate = (value_start, value_end);
            if best.is_none_or(|current: (usize, usize)| candidate.0 < current.0) {
                best = Some(candidate);
            }
            break;
        }
    }
    best
}

#[cfg(unix)]
fn sync_directory(path: &Path) -> Result<(), std::io::Error> {
    std::fs::File::open(path)?.sync_all()
}

#[cfg(not(unix))]
fn sync_directory(_path: &Path) -> Result<(), std::io::Error> {
    Ok(())
}

fn unix_seconds() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or_default()
}
