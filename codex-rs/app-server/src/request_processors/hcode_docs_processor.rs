use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeDocsIndexSummaryParams;
use codex_app_server_protocol::HcodeDocsIndexSummaryResponse;
use codex_app_server_protocol::HcodeDocsSearchParams;
use codex_app_server_protocol::HcodeDocsSearchResponse;
use codex_app_server_protocol::HcodeDocsSearchResult as ApiDocsSearchResult;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_docs::OpenHarmonyDocsIndex;
use codex_hcode_docs::OpenHarmonyDocsSearchResult;
use codex_hcode_docs::search_openharmony_docs_index;

const DEFAULT_SEARCH_LIMIT: usize = 10;
const MAX_SEARCH_LIMIT: usize = 50;

#[derive(Clone, Default)]
pub(crate) struct HcodeDocsRequestProcessor;

impl HcodeDocsRequestProcessor {
    pub(crate) fn new() -> Self {
        Self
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
