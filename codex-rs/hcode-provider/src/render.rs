use crate::HcodeProviderCatalog;
use crate::HcodeProviderProfile;
use crate::HcodeProviderRecommendationReport;
use crate::HcodeProviderValidationReport;
use crate::capability_label;
use crate::provider_kind_label;
use crate::task_label;

impl HcodeProviderCatalog {
    pub fn to_chinese_summary(&self) -> String {
        render_provider_catalog(&self.providers)
    }
}

impl HcodeProviderValidationReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();
        lines.push("# HCode 模型供应商配置校验".to_owned());
        lines.push(String::new());
        lines.push(format!("- Provider 数: {}", self.provider_count));
        lines.push(format!(
            "- 结果: {}",
            if self.is_valid() { "通过" } else { "失败" }
        ));

        if self.issues.is_empty() {
            lines.push("- 明文密钥: 未发现".to_owned());
        } else {
            lines.push(String::new());
            lines.push("## 问题".to_owned());
            for issue in &self.issues {
                let provider = issue.provider_id.as_deref().unwrap_or("unknown");
                lines.push(format!(
                    "- provider={} field={}: {}",
                    provider, issue.field, issue.message
                ));
            }
        }

        finish(lines)
    }
}

impl HcodeProviderRecommendationReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();
        lines.push("# HCode 模型任务推荐".to_owned());
        lines.push(String::new());
        lines.push(format!("- 任务: {}", task_label(self.task)));
        lines.push(format!("- 推荐数量: {}", self.recommendations.len()));

        if self.recommendations.is_empty() {
            lines.push("- 暂无匹配供应商，请补充 capabilities 或 task_strategy".to_owned());
        } else {
            lines.push(String::new());
            lines.push("## 推荐".to_owned());
            for recommendation in &self.recommendations {
                lines.push(format!(
                    "- {} ({})",
                    recommendation.name, recommendation.provider_id
                ));
                lines.push(format!(
                    "  - 类型: {}",
                    provider_kind_label(recommendation.kind)
                ));
                lines.push(format!("  - 分数: {}", recommendation.score));
                lines.push(format!(
                    "  - 默认模型: {}",
                    recommendation.default_model.as_deref().unwrap_or("未配置")
                ));
                lines.push(format!("  - 原因: {}", recommendation.reasons.join("；")));
            }
        }

        finish(lines)
    }
}

pub fn render_provider_catalog(providers: &[HcodeProviderProfile]) -> String {
    let mut lines = Vec::new();
    lines.push("# HCode 模型供应商默认模板".to_owned());
    lines.push(String::new());
    lines.push(format!("- 模板数量: {}", providers.len()));
    lines.push("- 密钥策略: 仅引用 env_key / secret_ref，不保存明文 key".to_owned());

    if !providers.is_empty() {
        lines.push(String::new());
        lines.push("## 模板".to_owned());
        for provider in providers {
            render_provider(&mut lines, provider);
        }
    }

    finish(lines)
}

fn render_provider(lines: &mut Vec<String>, provider: &HcodeProviderProfile) {
    lines.push(format!("- {} ({})", provider.name, provider.id));
    lines.push(format!("  - 类型: {}", provider_kind_label(provider.kind)));
    lines.push(format!(
        "  - Base URL: {}",
        provider.base_url.as_deref().unwrap_or("用户配置")
    ));
    lines.push(format!(
        "  - Env Key: {}",
        provider
            .env_key
            .as_deref()
            .unwrap_or("不需要或使用 secret_ref")
    ));
    lines.push(format!(
        "  - 默认模型: {}",
        provider.default_model.as_deref().unwrap_or("用户配置")
    ));
    lines.push(format!(
        "  - 能力: {}",
        provider
            .capabilities
            .iter()
            .map(|capability| capability_label(*capability))
            .collect::<Vec<_>>()
            .join("、")
    ));
    if !provider.usage_notes.is_empty() {
        lines.push(format!("  - 说明: {}", provider.usage_notes.join("；")));
    }
}

fn finish(lines: Vec<String>) -> String {
    let mut output = lines.join("\n");
    output.push('\n');
    output
}
