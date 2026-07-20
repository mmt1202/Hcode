use std::path::PathBuf;
use std::sync::Arc;

use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeMemoryArchiveParams;
use codex_app_server_protocol::HcodeMemoryArchiveResponse;
use codex_app_server_protocol::HcodeMemoryDeleteParams;
use codex_app_server_protocol::HcodeMemoryDeleteResponse;
use codex_app_server_protocol::HcodeMemoryEntry;
use codex_app_server_protocol::HcodeMemoryExport;
use codex_app_server_protocol::HcodeMemoryExportParams;
use codex_app_server_protocol::HcodeMemoryExportResponse;
use codex_app_server_protocol::HcodeMemoryGetParams;
use codex_app_server_protocol::HcodeMemoryGetResponse;
use codex_app_server_protocol::HcodeMemoryImportParams;
use codex_app_server_protocol::HcodeMemoryImportResponse;
use codex_app_server_protocol::HcodeMemorySaveParams;
use codex_app_server_protocol::HcodeMemorySaveResponse;
use codex_app_server_protocol::HcodeMemoryScope;
use codex_app_server_protocol::HcodeMemorySearchParams;
use codex_app_server_protocol::HcodeMemorySearchResponse;
use codex_app_server_protocol::HcodeMemorySource;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_memory::MemoryEntry;
use codex_hcode_memory::MemoryError;
use codex_hcode_memory::MemoryExport;
use codex_hcode_memory::MemoryScope;
use codex_hcode_memory::MemorySource;
use codex_hcode_memory::MemoryStore;
use codex_hcode_memory::NewMemory;
use tokio::sync::Mutex;

use crate::error_code::internal_error;
use crate::error_code::invalid_request;

const DEFAULT_CAPACITY_PER_SCOPE: usize = 200;
const DEFAULT_SEARCH_LIMIT: usize = 50;

#[derive(Clone)]
pub(crate) struct HcodeMemoryRequestProcessor {
    state_path: PathBuf,
    mutation_lock: Arc<Mutex<()>>,
}

impl HcodeMemoryRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        Self {
            state_path: codex_home.join("hcode").join("memory-state.json"),
            mutation_lock: Arc::new(Mutex::new(())),
        }
    }

    pub(crate) async fn save(
        &self,
        params: HcodeMemorySaveParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let mut store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let mut memory = NewMemory::new(params.title, params.content, MemorySource::ExplicitUser);
        memory.tags = params.tags.unwrap_or_default();
        let entry = store.save(scope, memory).map_err(map_input_error)?;
        store
            .persist(&self.state_path)
            .map_err(map_persistence_error)?;
        Ok(Some(
            HcodeMemorySaveResponse {
                entry: entry_to_api(entry),
            }
            .into(),
        ))
    }

    pub(crate) async fn get(
        &self,
        params: HcodeMemoryGetParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let entry = store
            .retrieve(&scope, &params.id)
            .cloned()
            .ok_or_else(|| invalid_request("memory entry was not found in the requested scope"))?;
        Ok(Some(
            HcodeMemoryGetResponse {
                entry: entry_to_api(entry),
            }
            .into(),
        ))
    }

    pub(crate) async fn search(
        &self,
        params: HcodeMemorySearchParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let limit = params
            .limit
            .map(|limit| limit as usize)
            .unwrap_or(DEFAULT_SEARCH_LIMIT);
        let data = store
            .search(&scope, &params.query, limit, params.include_archived)
            .map_err(map_input_error)?
            .into_iter()
            .cloned()
            .map(entry_to_api)
            .collect();
        Ok(Some(HcodeMemorySearchResponse { data }.into()))
    }

    pub(crate) async fn delete(
        &self,
        params: HcodeMemoryDeleteParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let mut store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let deleted = store.delete(&scope, &params.id).map_err(map_input_error)?;
        store
            .persist(&self.state_path)
            .map_err(map_persistence_error)?;
        Ok(Some(
            HcodeMemoryDeleteResponse {
                deleted: entry_to_api(deleted),
            }
            .into(),
        ))
    }

    pub(crate) async fn archive(
        &self,
        params: HcodeMemoryArchiveParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let mut store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let entry = store.archive(&scope, &params.id).map_err(map_input_error)?;
        store
            .persist(&self.state_path)
            .map_err(map_persistence_error)?;
        Ok(Some(
            HcodeMemoryArchiveResponse {
                entry: entry_to_api(entry),
            }
            .into(),
        ))
    }

    pub(crate) async fn export(
        &self,
        params: HcodeMemoryExportParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let export = store
            .export_scope(&scope, params.include_archived)
            .map_err(map_input_error)?;
        Ok(Some(
            HcodeMemoryExportResponse {
                export: export_to_api(export),
            }
            .into(),
        ))
    }

    pub(crate) async fn import(
        &self,
        params: HcodeMemoryImportParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let _guard = self.mutation_lock.lock().await;
        let mut store = self.load_store()?;
        let scope = scope_from_api(params.scope)?;
        let export = export_from_api(params.export)?;
        let imported = store
            .import_scope(&scope, export)
            .map_err(map_input_error)?
            .into_iter()
            .map(entry_to_api)
            .collect();
        store
            .persist(&self.state_path)
            .map_err(map_persistence_error)?;
        Ok(Some(HcodeMemoryImportResponse { imported }.into()))
    }

    fn load_store(&self) -> Result<MemoryStore, JSONRPCErrorError> {
        MemoryStore::load_or_new(&self.state_path, DEFAULT_CAPACITY_PER_SCOPE)
            .map_err(map_persistence_error)
    }
}

fn scope_from_api(scope: HcodeMemoryScope) -> Result<MemoryScope, JSONRPCErrorError> {
    match scope {
        HcodeMemoryScope::Workspace { workspace_root } => {
            if workspace_root.is_empty() {
                return Err(invalid_request("workspaceRoot must not be empty"));
            }
            Ok(MemoryScope::workspace(PathBuf::from(workspace_root)))
        }
        HcodeMemoryScope::Project {
            workspace_root,
            project_id,
        } => {
            if workspace_root.is_empty() {
                return Err(invalid_request("workspaceRoot must not be empty"));
            }
            MemoryScope::project(PathBuf::from(workspace_root), project_id).map_err(map_input_error)
        }
    }
}

fn scope_to_api(scope: MemoryScope) -> HcodeMemoryScope {
    match scope {
        MemoryScope::Workspace { workspace_root } => HcodeMemoryScope::Workspace {
            workspace_root: workspace_root.to_string_lossy().into_owned(),
        },
        MemoryScope::Project {
            workspace_root,
            project_id,
        } => HcodeMemoryScope::Project {
            workspace_root: workspace_root.to_string_lossy().into_owned(),
            project_id,
        },
    }
}

fn entry_to_api(entry: MemoryEntry) -> HcodeMemoryEntry {
    HcodeMemoryEntry {
        id: entry.id,
        scope: scope_to_api(entry.scope),
        title: entry.title,
        content: entry.content,
        tags: entry.tags,
        source: match entry.source {
            MemorySource::ExplicitUser => HcodeMemorySource::ExplicitUser,
            MemorySource::Imported => HcodeMemorySource::Imported,
        },
        created_at: entry.created_at,
        updated_at: entry.updated_at,
        archived_at: entry.archived_at,
    }
}

fn entry_from_api(entry: HcodeMemoryEntry) -> Result<MemoryEntry, JSONRPCErrorError> {
    Ok(MemoryEntry {
        id: entry.id,
        scope: scope_from_api(entry.scope)?,
        title: entry.title,
        content: entry.content,
        tags: entry.tags,
        source: match entry.source {
            HcodeMemorySource::ExplicitUser => MemorySource::ExplicitUser,
            HcodeMemorySource::Imported => MemorySource::Imported,
        },
        created_at: entry.created_at,
        updated_at: entry.updated_at,
        archived_at: entry.archived_at,
    })
}

fn export_to_api(export: MemoryExport) -> HcodeMemoryExport {
    HcodeMemoryExport {
        format_version: export.format_version,
        entries: export.entries.into_iter().map(entry_to_api).collect(),
    }
}

fn export_from_api(export: HcodeMemoryExport) -> Result<MemoryExport, JSONRPCErrorError> {
    Ok(MemoryExport {
        format_version: export.format_version,
        entries: export
            .entries
            .into_iter()
            .map(entry_from_api)
            .collect::<Result<Vec<_>, _>>()?,
    })
}

fn map_input_error(error: MemoryError) -> JSONRPCErrorError {
    invalid_request(error.to_string())
}

fn map_persistence_error(error: MemoryError) -> JSONRPCErrorError {
    internal_error(format!("memory persistence failed: {error}"))
}
