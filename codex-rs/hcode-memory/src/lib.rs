//! Bounded, explicit, project-scoped memory persistence for HCode.

mod storage;

pub use storage::MemoryEntry;
pub use storage::MemoryError;
pub use storage::MemoryExport;
pub use storage::MemoryScope;
pub use storage::MemorySource;
pub use storage::MemoryStore;
pub use storage::NewMemory;

#[cfg(test)]
#[path = "memory_tests.rs"]
mod memory_tests;
