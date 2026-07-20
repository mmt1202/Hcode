use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeDocsIndexOperationResponse;
use codex_app_server_protocol::HcodeDocsIndexStatusParams;
use codex_app_server_protocol::HcodeDocsIndexStatusResponse;
use codex_app_server_protocol::HcodeDocsIndexSummaryParams;
use codex_app_server_protocol::HcodeDocsIndexSummaryResponse;
use codex_app_server_protocol::HcodeDocsIndexUpdateParams;
use codex_app_server_protocol::HcodeDocsLicense;
use codex_app_server_protocol::HcodeDocsLocalSearchParams;
use codex_app_server_protocol::HcodeDocsLocalSearchResponse;
use codex_app_server_protocol::HcodeDocsLocalSearchResult;
use codex_app_server_protocol::HcodeDocsSearchParams;
use codex_app_server_protocol::HcodeDocsSearchResponse;
use codex_app_server_protocol::HcodeDocsSearchResult as ApiDocsSearchResult;
use codex_app_server_protocol::HcodeDocsSource;
use codex_app_server_protocol::HcodeDocsSourceListParams;
use codex_app_server_protocol::HcodeDocsSourceListResponse;
use codex_app_server_protocol::HcodeDocsSourceRegisterParams;
use codex_app_server_protocol::HcodeDocsUnavailableReason;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_docs::DocsIndexOutcome;
use codex_hcode_docs::DocsSource;
use codex_hcode_docs::DocsUnavailableReason;
use codex_hcode_docs::LicenseMetadata;
use codex_hcode_docs::LocalDocsSearchOutcome;
use codex_hcode_docs::LocalDocsSearchRequest;
use codex_hcode_docs::OpenHarmonyDocsIndex;
use codex_hcode_docs::OpenHarmonyDocsSearchResult;
use codex_hcode_docs::load_local_docs_index;
use codex_hcode_docs::register_docs_source;
use codex_hcode_docs::search_local_docs;
use codex_hcode_docs::search_openharmony_docs_index;
use codex_hcode_docs::update_docs_source;
use std::path::PathBuf;

const DEFAULT_SEARCH_LIMIT: usize = 10;
const MAX_SEARCH_LIMIT: usize = 50;

#[derive(Clone)]
pub(crate) struct HcodeDocsRequestProcessor {
    index_dir: PathBuf,
}

impl HcodeDocsRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        Self {
            index_dir: codex_home.join("hcode").join("docs"),
        }
    }

    pub(crate) async fn index_summary(
        &self,
        params: HcodeDocsIndexSummaryParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let index = parse_index_json(&params.index_json)?;
        Ok(Some(
            HcodeDocsIndexSummaryResponse {
                source_repository: index.source_repository,
                source_commit: index.source_commit,
                document_count: index.documents.len(),
            }
            .into(),
        ))
    }

    pub(crate) async fn search(
        &self,
        params: HcodeDocsSearchParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let HcodeDocsSearchParams {
            index_json,
            query,
            limit,
        } = params;
        let query = query.trim().to_owned();
        if query.is_empty() {
            return Err(invalid_request("HCode docs search query cannot be empty"));
        }

        let index = parse_index_json(&index_json)?;
        let limit = limit
            .map(|limit| limit.max(1) as usize)
            .unwrap_or(DEFAULT_SEARCH_LIMIT)
            .min(MAX_SEARCH_LIMIT);
        let report = search_openharmony_docs_index(index, query, limit);

        Ok(Some(
            HcodeDocsSearchResponse {
                query: report.query,
                results: report
                    .results
                    .into_iter()
                    .map(api_search_result_from_hcode)
                    .collect(),
            }
            .into(),
        ))
    }

    pub(crate) async fn source_register(
        &self,
        params: HcodeDocsSourceRegisterParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let source = source_from_api(params.source);
        let response = match register_docs_source(&self.index_dir, source) {
            Ok(outcome) => operation_response(outcome),
            Err(_) => unavailable_operation(HcodeDocsUnavailableReason::IoError),
        };
        Ok(Some(response.into()))
    }

    pub(crate) async fn source_list(
        &self,
        _params: HcodeDocsSourceListParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = match load_local_docs_index(&self.index_dir) {
            Ok(Some(index)) => HcodeDocsSourceListResponse {
                available: true,
                unavailable_reason: None,
                sources: index.sources.into_iter().map(source_to_api).collect(),
            },
            Ok(None) => HcodeDocsSourceListResponse {
                available: false,
                unavailable_reason: Some(HcodeDocsUnavailableReason::IndexMissing),
                sources: Vec::new(),
            },
            Err(_) => HcodeDocsSourceListResponse {
                available: false,
                unavailable_reason: Some(HcodeDocsUnavailableReason::IoError),
                sources: Vec::new(),
            },
        };
        Ok(Some(response.into()))
    }

    pub(crate) async fn index_update(
        &self,
        params: HcodeDocsIndexUpdateParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = match update_docs_source(&self.index_dir, &params.source_id) {
            Ok(outcome) => operation_response(outcome),
            Err(_) => unavailable_operation(HcodeDocsUnavailableReason::IoError),
        };
        Ok(Some(response.into()))
    }

    pub(crate) async fn index_status(
        &self,
        _params: HcodeDocsIndexStatusParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = match load_local_docs_index(&self.index_dir) {
            Ok(Some(index)) => HcodeDocsIndexStatusResponse {
                available: true,
                unavailable_reason: None,
                version: Some(index.version),
                source_count: index.sources.len(),
                document_count: index.documents.len(),
                indexed_bytes: index
                    .documents
                    .iter()
                    .map(|document| document.byte_len)
                    .sum(),
            },
            Ok(None) => HcodeDocsIndexStatusResponse {
                available: false,
                unavailable_reason: Some(HcodeDocsUnavailableReason::IndexMissing),
                version: None,
                source_count: 0,
                document_count: 0,
                indexed_bytes: 0,
            },
            Err(_) => HcodeDocsIndexStatusResponse {
                available: false,
                unavailable_reason: Some(HcodeDocsUnavailableReason::IoError),
                version: None,
                source_count: 0,
                document_count: 0,
                indexed_bytes: 0,
            },
        };
        Ok(Some(response.into()))
    }

    pub(crate) async fn local_search(
        &self,
        params: HcodeDocsLocalSearchParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let query = params.query;
        let request = LocalDocsSearchRequest::new(&self.index_dir, &query)
            .source_ids(params.source_ids.unwrap_or_default())
            .project_context(params.project_context.unwrap_or_default())
            .limit(params.limit.unwrap_or(DEFAULT_SEARCH_LIMIT as u32) as usize);
        let response = match search_local_docs(&request) {
            Ok(LocalDocsSearchOutcome::Available(results)) => HcodeDocsLocalSearchResponse {
                available: true,
                unavailable_reason: None,
                query,
                results: results.into_iter().map(local_result_to_api).collect(),
            },
            Ok(LocalDocsSearchOutcome::Unavailable(reason)) => HcodeDocsLocalSearchResponse {
                available: false,
                unavailable_reason: Some(reason_to_api(reason)),
                query,
                results: Vec::new(),
            },
            Err(_) => HcodeDocsLocalSearchResponse {
                available: false,
                unavailable_reason: Some(HcodeDocsUnavailableReason::IoError),
                query,
                results: Vec::new(),
            },
        };
        Ok(Some(response.into()))
    }
}

fn operation_response(outcome: DocsIndexOutcome) -> HcodeDocsIndexOperationResponse {
    match outcome {
        DocsIndexOutcome::Available(report) => HcodeDocsIndexOperationResponse {
            available: true,
            unavailable_reason: None,
            source_id: Some(report.source_id),
            indexed: report.indexed,
            reused: report.reused,
            removed: report.removed,
            skipped_oversized: report.skipped_oversized,
            document_count: report.document_count,
            indexed_bytes: report.indexed_bytes,
        },
        DocsIndexOutcome::Unavailable(reason) => unavailable_operation(reason_to_api(reason)),
    }
}
fn unavailable_operation(reason: HcodeDocsUnavailableReason) -> HcodeDocsIndexOperationResponse {
    HcodeDocsIndexOperationResponse {
        available: false,
        unavailable_reason: Some(reason),
        source_id: None,
        indexed: 0,
        reused: 0,
        removed: 0,
        skipped_oversized: 0,
        document_count: 0,
        indexed_bytes: 0,
    }
}
fn source_from_api(source: HcodeDocsSource) -> DocsSource {
    DocsSource {
        id: source.id,
        root: source.root,
        label: source.label,
        license: LicenseMetadata {
            identifier: source.license.identifier,
            notice: source.license.notice,
            source_url: source.license.source_url,
        },
    }
}
fn source_to_api(source: DocsSource) -> HcodeDocsSource {
    HcodeDocsSource {
        id: source.id,
        root: source.root,
        label: source.label,
        license: license_to_api(source.license),
    }
}
fn license_to_api(license: LicenseMetadata) -> HcodeDocsLicense {
    HcodeDocsLicense {
        identifier: license.identifier,
        notice: license.notice,
        source_url: license.source_url,
    }
}
fn local_result_to_api(
    result: codex_hcode_docs::LocalDocsSearchResult,
) -> HcodeDocsLocalSearchResult {
    HcodeDocsLocalSearchResult {
        source_id: result.source_id,
        relative_path: result.relative_path,
        title: result.title,
        summary: result.summary,
        score: result.score,
        line: result.line,
        column: result.column,
        source_url: result.source_url,
        license: license_to_api(result.license),
    }
}
fn reason_to_api(reason: DocsUnavailableReason) -> HcodeDocsUnavailableReason {
    match reason {
        DocsUnavailableReason::SourceMissing => HcodeDocsUnavailableReason::SourceMissing,
        DocsUnavailableReason::SourceNotDirectory => HcodeDocsUnavailableReason::SourceNotDirectory,
        DocsUnavailableReason::EmptyQuery => HcodeDocsUnavailableReason::EmptyQuery,
        DocsUnavailableReason::IndexMissing => HcodeDocsUnavailableReason::IndexMissing,
        DocsUnavailableReason::SourceNotRegistered => {
            HcodeDocsUnavailableReason::SourceNotRegistered
        }
        DocsUnavailableReason::CapacityExceeded => HcodeDocsUnavailableReason::CapacityExceeded,
        DocsUnavailableReason::RemoteAccessUnsupported => {
            HcodeDocsUnavailableReason::RemoteAccessUnsupported
        }
        DocsUnavailableReason::InvalidDocument => HcodeDocsUnavailableReason::InvalidDocument,
    }
}

fn parse_index_json(raw: &str) -> Result<OpenHarmonyDocsIndex, JSONRPCErrorError> {
    OpenHarmonyDocsIndex::from_json_str(raw)
        .map_err(|err| invalid_request(format!("invalid HCode docs index JSON: {err}")))
}

fn api_search_result_from_hcode(result: OpenHarmonyDocsSearchResult) -> ApiDocsSearchResult {
    ApiDocsSearchResult {
        relative_path: result.entry.relative_path,
        title: result.entry.title,
        headings: result.entry.headings,
        snippet: result.entry.snippet,
        source_url: result.entry.source_url,
        score: result.score,
        matched_terms: result.matched_terms,
    }
}
