use crate::HcodeModelCapability;
use crate::HcodeProviderConfig;
use crate::HcodeProviderKind;
use crate::HcodeProviderProfile;
use crate::HcodeProviderTask;
use crate::capability_label;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeProviderRecommendation {
    pub provider_id: String,
    pub name: String,
    pub kind: HcodeProviderKind,
    pub default_model: Option<String>,
    pub score: u32,
    pub reasons: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeProviderRecommendationReport {
    pub task: HcodeProviderTask,
    pub recommendations: Vec<HcodeProviderRecommendation>,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct HcodeProviderRecommender;

impl HcodeProviderRecommender {
    pub fn recommend(
        task: HcodeProviderTask,
        config: &HcodeProviderConfig,
    ) -> HcodeProviderRecommendationReport {
        let explicit = recommendations_from_task_strategy(task, config);
        if !explicit.is_empty() {
            return HcodeProviderRecommendationReport {
                task,
                recommendations: explicit,
            };
        }

        let mut scored = config
            .providers
            .iter()
            .filter_map(|profile| score_profile(task, profile).map(|score| (profile, score)))
            .collect::<Vec<_>>();
        scored.sort_by(|(left_profile, left_score), (right_profile, right_score)| {
            right_score
                .cmp(left_score)
                .then_with(|| {
                    left_profile
                        .priority
                        .unwrap_or(u32::MAX)
                        .cmp(&right_profile.priority.unwrap_or(u32::MAX))
                })
                .then_with(|| left_profile.id.cmp(&right_profile.id))
        });

        HcodeProviderRecommendationReport {
            task,
            recommendations: scored
                .into_iter()
                .map(|(profile, score)| scored_recommendation(task, profile, score))
                .collect(),
        }
    }
}

fn recommendations_from_task_strategy(
    task: HcodeProviderTask,
    config: &HcodeProviderConfig,
) -> Vec<HcodeProviderRecommendation> {
    config
        .task_strategy
        .provider_ids_for_task(task)
        .iter()
        .enumerate()
        .filter_map(|(index, provider_id)| {
            config
                .providers
                .iter()
                .find(|profile| profile.id == *provider_id)
                .map(|profile| HcodeProviderRecommendation {
                    provider_id: profile.id.clone(),
                    name: profile.name.clone(),
                    kind: profile.kind,
                    default_model: profile.default_model.clone(),
                    score: 10_000_u32.saturating_sub(index as u32),
                    reasons: vec![
                        "命中配置文件中的 task_strategy 显式顺序".to_owned(),
                        format!("供应商排序位置: {}", index + 1),
                    ],
                })
        })
        .collect()
}

fn score_profile(task: HcodeProviderTask, profile: &HcodeProviderProfile) -> Option<u32> {
    let score = required_capabilities(task)
        .iter()
        .filter(|capability| profile.capabilities.contains(capability))
        .count() as u32
        * 10;

    if score == 0 { None } else { Some(score) }
}

fn scored_recommendation(
    task: HcodeProviderTask,
    profile: &HcodeProviderProfile,
    score: u32,
) -> HcodeProviderRecommendation {
    let mut reasons = required_capabilities(task)
        .iter()
        .filter(|capability| profile.capabilities.contains(capability))
        .map(|capability| format!("匹配 {} 能力", capability_label(*capability)))
        .collect::<Vec<_>>();

    if profile.default_model.is_some() {
        reasons.push("已配置默认模型".to_owned());
    }
    if profile.kind == HcodeProviderKind::Local {
        reasons.push("本地模型不会触发 Codex/OpenAI 登录流程".to_owned());
    }

    HcodeProviderRecommendation {
        provider_id: profile.id.clone(),
        name: profile.name.clone(),
        kind: profile.kind,
        default_model: profile.default_model.clone(),
        score,
        reasons,
    }
}

fn required_capabilities(task: HcodeProviderTask) -> &'static [HcodeModelCapability] {
    match task {
        HcodeProviderTask::SourceAnalysis => &[
            HcodeModelCapability::Reasoning,
            HcodeModelCapability::LongContext,
        ],
        HcodeProviderTask::ArkTsFix => {
            &[HcodeModelCapability::Code, HcodeModelCapability::Reasoning]
        }
        HcodeProviderTask::Documentation => &[
            HcodeModelCapability::LowCost,
            HcodeModelCapability::LongContext,
        ],
        HcodeProviderTask::Migration => &[
            HcodeModelCapability::LongContext,
            HcodeModelCapability::Reasoning,
            HcodeModelCapability::Code,
        ],
        HcodeProviderTask::LogDiagnosis => &[
            HcodeModelCapability::Reasoning,
            HcodeModelCapability::ToolCalling,
        ],
        HcodeProviderTask::UiDesign => {
            &[HcodeModelCapability::Vision, HcodeModelCapability::Design]
        }
    }
}
