use std::path::PathBuf;

use pretty_assertions::assert_eq;
use tempfile::tempdir;

use crate::MemoryError;
use crate::MemoryExport;
use crate::MemoryScope;
use crate::MemorySource;
use crate::MemoryStore;
use crate::NewMemory;

fn workspace_scope() -> MemoryScope {
    MemoryScope::workspace(PathBuf::from("/workspace"))
}

fn project_scope(project_id: &str) -> MemoryScope {
    MemoryScope::project(PathBuf::from("/workspace"), project_id.to_owned()).unwrap()
}

#[test]
fn rejects_high_risk_secrets_and_redacts_password_assignments() {
    let mut store = MemoryStore::new(2);
    let scope = project_scope("project-a");

    let error = store
        .save(
            scope.clone(),
            NewMemory::new("credential", "api_key=secret", MemorySource::ExplicitUser),
        )
        .unwrap_err();
    assert!(matches!(error, MemoryError::SensitiveContent));

    let entry = store
        .save(
            scope,
            NewMemory::new(
                "local login",
                "username=demo password=hunter2",
                MemorySource::ExplicitUser,
            ),
        )
        .unwrap();
    assert_eq!(entry.content, "username=demo password=[REDACTED]");

    let spaced = store
        .save(
            project_scope("project-b"),
            NewMemory::new(
                "quoted login",
                "password = \"two words\"; mode=local",
                MemorySource::ExplicitUser,
            ),
        )
        .unwrap();
    assert_eq!(spaced.content, "password = [REDACTED]; mode=local");
}

#[test]
fn enforces_scope_on_read_delete_archive_and_import() {
    let mut store = MemoryStore::new(10);
    let project_a = project_scope("project-a");
    let project_b = project_scope("project-b");
    let entry = store
        .save(
            project_a.clone(),
            NewMemory::new(
                "decision",
                "Use the Stage model.",
                MemorySource::ExplicitUser,
            ),
        )
        .unwrap();

    assert!(store.retrieve(&project_b, &entry.id).is_none());
    assert!(matches!(
        store.archive(&project_b, &entry.id),
        Err(MemoryError::NotFound)
    ));
    assert!(matches!(
        store.delete(&project_b, &entry.id),
        Err(MemoryError::NotFound)
    ));

    let exported = store.export_scope(&project_a, true).unwrap();
    assert!(matches!(
        store.import_scope(&project_b, exported),
        Err(MemoryError::ScopeMismatch)
    ));
    assert!(store.retrieve(&project_a, &entry.id).is_some());
}

#[test]
fn applies_capacity_per_scope_and_keeps_archived_entries() {
    let mut store = MemoryStore::new(1);
    let workspace = workspace_scope();
    let project = project_scope("project-a");

    let archived = store
        .save(
            workspace.clone(),
            NewMemory::new("old", "Archived decision", MemorySource::ExplicitUser),
        )
        .unwrap();
    store.archive(&workspace, &archived.id).unwrap();
    store
        .save(
            workspace.clone(),
            NewMemory::new("current", "Current decision", MemorySource::ExplicitUser),
        )
        .unwrap();
    store
        .save(
            project.clone(),
            NewMemory::new("project", "Project decision", MemorySource::ExplicitUser),
        )
        .unwrap();

    assert_eq!(store.search(&workspace, "", 10, false).unwrap().len(), 1);
    assert_eq!(store.search(&workspace, "", 10, true).unwrap().len(), 2);
    assert_eq!(store.search(&project, "", 10, false).unwrap().len(), 1);
}

#[test]
fn persists_and_loads_a_sanitized_store() {
    let directory = tempdir().unwrap();
    let path = directory.path().join("memory.json");
    let scope = workspace_scope();
    let mut store = MemoryStore::new(10);
    store
        .save(
            scope.clone(),
            NewMemory::new(
                "login note",
                "password=plaintext",
                MemorySource::ExplicitUser,
            ),
        )
        .unwrap();

    store.persist(&path).unwrap();
    let serialized = std::fs::read_to_string(&path).unwrap();
    assert!(!serialized.contains("plaintext"));

    let loaded = MemoryStore::load_or_new(&path, 10).unwrap();
    assert_eq!(loaded.search(&scope, "login", 10, false).unwrap().len(), 1);
}

#[test]
fn export_never_emits_plaintext_sensitive_values() {
    let scope = workspace_scope();
    let mut store = MemoryStore::new(10);
    store
        .save(
            scope.clone(),
            NewMemory::new(
                "account",
                "password=do-not-export",
                MemorySource::ExplicitUser,
            ),
        )
        .unwrap();

    let export = store.export_scope(&scope, true).unwrap();
    let json = serde_json::to_string(&export).unwrap();
    assert!(!json.contains("do-not-export"));
    assert!(json.contains("[REDACTED]"));
}

#[test]
fn rejects_unbounded_imports_before_mutating_state() {
    let scope = workspace_scope();
    let mut source = MemoryStore::new(200);
    for index in 0..201 {
        source
            .save(
                MemoryScope::project(PathBuf::from("/workspace"), format!("project-{index}"))
                    .unwrap(),
                NewMemory::new(
                    format!("title-{index}"),
                    "content",
                    MemorySource::ExplicitUser,
                ),
            )
            .unwrap();
    }
    let entries = (0..201)
        .map(|index| {
            source
                .search(
                    &MemoryScope::project(PathBuf::from("/workspace"), format!("project-{index}"))
                        .unwrap(),
                    "",
                    1,
                    true,
                )
                .unwrap()[0]
                .clone()
        })
        .collect();

    let error = source
        .import_scope(
            &scope,
            MemoryExport {
                format_version: 1,
                entries,
            },
        )
        .unwrap_err();
    assert!(matches!(
        error,
        MemoryError::LimitExceeded("import entries")
    ));
    assert!(source.search(&scope, "", 10, true).unwrap().is_empty());
}
