use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

use serde::Deserialize;
use serde::Serialize;

const AUTOMATION_STATE_VERSION: u32 = 1;
const MAX_EVENT_RECORDS: usize = 10_000;

/// The recurrence used to calculate the next eligible automation run.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AutomationCadence {
    Once,
    Hourly,
    Daily,
    Weekly,
}

/// Explicitly controls how an overdue job is handled after the scheduler restarts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AutomationMissedRunPolicy {
    /// Run one catch-up turn, then advance to the first future occurrence.
    CatchUpOnce,
    /// Never create a delayed turn; advance directly to the first future occurrence.
    Skip,
}

/// Determines whether the persisted scheduler is allowed to stay active without a UI client.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AutomationBackgroundPolicy {
    /// Stop accepting due work when the owning client disconnects.
    StopWhenClientDisconnects,
    /// Continue while the single app-server process remains alive.
    ContinueWhileAppServerRuns,
}

/// The lifecycle state of a persisted automation job.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AutomationRunState {
    Idle,
    PendingRecovery,
    Running,
    Succeeded,
    Failed,
    Skipped,
}

/// A scheduled Codex turn. `prompt` is persisted because it is task input, never a credential.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationJob {
    pub id: String,
    pub name: String,
    pub workspace: String,
    pub prompt: String,
    pub cadence: AutomationCadence,
    pub enabled: bool,
    pub missed_run_policy: AutomationMissedRunPolicy,
    pub next_run_at: i64,
    pub last_run_at: Option<i64>,
    pub last_thread_id: Option<String>,
    pub last_error: Option<String>,
    pub state: AutomationRunState,
    pub created_at: i64,
    pub updated_at: i64,
}

/// Immutable audit record for automation lifecycle and delivery decisions.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationEvent {
    pub event_id: String,
    pub job_id: String,
    pub kind: AutomationEventKind,
    pub occurred_at: i64,
    pub thread_id: Option<String>,
    pub detail: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AutomationEventKind {
    RecoveryQueued,
    MissedRunSkipped,
    RunStarted,
    RunSucceeded,
    RunFailed,
    BackgroundStopped,
    NotificationQueued,
    NotificationDelivered,
    NotificationFailed,
}

/// Delivery state for a notification bridge. Payloads deliberately exclude secrets.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationNotification {
    pub notification_id: String,
    pub job_id: String,
    pub event_id: String,
    pub title: String,
    pub body: String,
    pub created_at: i64,
    pub delivered_at: Option<i64>,
    pub failed_at: Option<i64>,
    pub last_error: Option<String>,
}

/// A recovery decision is returned to the existing app-server/Core dispatcher; it never executes work itself.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AutomationRecoveryAction {
    RunCatchUp { job_id: String },
    SkipMissed { job_id: String },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationPersistentState {
    pub version: u32,
    pub updated_at: i64,
    pub background_policy: AutomationBackgroundPolicy,
    pub client_connected: bool,
    #[serde(default)]
    pub jobs: BTreeMap<String, AutomationJob>,
    #[serde(default)]
    pub events: Vec<AutomationEvent>,
    #[serde(default)]
    pub notifications: BTreeMap<String, AutomationNotification>,
}

impl Default for AutomationPersistentState {
    fn default() -> Self {
        Self {
            version: AUTOMATION_STATE_VERSION,
            updated_at: 0,
            background_policy: AutomationBackgroundPolicy::StopWhenClientDisconnects,
            client_connected: false,
            jobs: BTreeMap::new(),
            events: Vec::new(),
            notifications: BTreeMap::new(),
        }
    }
}

impl AutomationPersistentState {
    /// Applies the restart policy once per overdue job and returns work for the existing Core dispatcher.
    pub fn recover_overdue(&mut self, now: i64) -> Vec<AutomationRecoveryAction> {
        if !self.may_run_in_background() {
            return Vec::new();
        }

        let overdue_ids = self
            .jobs
            .values()
            .filter(|job| {
                job.enabled
                    && job.next_run_at <= now
                    && matches!(
                        job.state,
                        AutomationRunState::Idle
                            | AutomationRunState::Succeeded
                            | AutomationRunState::Failed
                            | AutomationRunState::Skipped
                    )
            })
            .map(|job| job.id.clone())
            .collect::<Vec<_>>();
        let mut actions = Vec::with_capacity(overdue_ids.len());

        for job_id in overdue_ids {
            let Some(job) = self.jobs.get_mut(&job_id) else {
                continue;
            };
            let (kind, detail, action) = match job.missed_run_policy {
                AutomationMissedRunPolicy::CatchUpOnce => {
                    job.state = AutomationRunState::PendingRecovery;
                    (
                        AutomationEventKind::RecoveryQueued,
                        "调度器重启后已排队补跑一次".to_owned(),
                        AutomationRecoveryAction::RunCatchUp {
                            job_id: job_id.clone(),
                        },
                    )
                }
                AutomationMissedRunPolicy::Skip => {
                    job.state = AutomationRunState::Skipped;
                    job.next_run_at = next_run_after(job.cadence, job.next_run_at, now);
                    (
                        AutomationEventKind::MissedRunSkipped,
                        "调度器重启后按策略跳过错过的运行".to_owned(),
                        AutomationRecoveryAction::SkipMissed {
                            job_id: job_id.clone(),
                        },
                    )
                }
            };
            job.updated_at = now;
            self.record_event(AutomationEvent {
                event_id: format!("{job_id}:{now}:{:?}", kind),
                job_id,
                kind,
                occurred_at: now,
                thread_id: None,
                detail,
            });
            actions.push(action);
        }
        self.updated_at = now;
        actions
    }

    /// Records a client lifecycle transition without inventing another scheduler process.
    pub fn set_client_connected(&mut self, connected: bool, now: i64) {
        self.client_connected = connected;
        self.updated_at = now;
        if !connected
            && self.background_policy == AutomationBackgroundPolicy::StopWhenClientDisconnects
        {
            let mut events = Vec::new();
            for job in self
                .jobs
                .values_mut()
                .filter(|job| job.state == AutomationRunState::PendingRecovery)
            {
                job.state = AutomationRunState::Idle;
                job.updated_at = now;
                events.push(AutomationEvent {
                    event_id: format!("{}:{now}:backgroundStopped", job.id),
                    job_id: job.id.clone(),
                    kind: AutomationEventKind::BackgroundStopped,
                    occurred_at: now,
                    thread_id: None,
                    detail: "客户端断开，后台策略禁止继续调度".to_owned(),
                });
            }
            for event in events {
                self.record_event(event);
            }
        }
    }

    pub fn may_run_in_background(&self) -> bool {
        self.client_connected
            || self.background_policy == AutomationBackgroundPolicy::ContinueWhileAppServerRuns
    }

    pub fn export_events(&self, from_at: Option<i64>, to_at: Option<i64>) -> Vec<AutomationEvent> {
        self.events
            .iter()
            .filter(|event| from_at.is_none_or(|from_at| event.occurred_at >= from_at))
            .filter(|event| to_at.is_none_or(|to_at| event.occurred_at <= to_at))
            .cloned()
            .collect()
    }

    /// Marks a task as started by the existing Core dispatcher and records its thread identity.
    pub fn record_run_started(&mut self, job_id: &str, thread_id: String, now: i64) -> bool {
        let Some(job) = self.jobs.get_mut(job_id) else {
            return false;
        };
        job.state = AutomationRunState::Running;
        job.last_run_at = Some(now);
        job.last_thread_id = Some(thread_id.clone());
        job.last_error = None;
        job.updated_at = now;
        let job_id = job.id.clone();
        self.updated_at = now;
        self.record_event(AutomationEvent {
            event_id: format!("{job_id}:{now}:runStarted"),
            job_id,
            kind: AutomationEventKind::RunStarted,
            occurred_at: now,
            thread_id: Some(thread_id),
            detail: "已通过现有 Core 调度自动化任务".to_owned(),
        });
        true
    }

    /// Persists a terminal Core result and queues a secret-free notification bridge payload.
    pub fn record_run_finished(
        &mut self,
        job_id: &str,
        succeeded: bool,
        error: Option<String>,
        now: i64,
        notification_id: String,
    ) -> bool {
        let Some(job) = self.jobs.get_mut(job_id) else {
            return false;
        };
        job.state = if succeeded {
            AutomationRunState::Succeeded
        } else {
            AutomationRunState::Failed
        };
        job.last_error = error.clone();
        job.next_run_at = next_run_after(job.cadence, job.next_run_at, now);
        job.updated_at = now;
        let event_kind = if succeeded {
            AutomationEventKind::RunSucceeded
        } else {
            AutomationEventKind::RunFailed
        };
        let detail = error.unwrap_or_else(|| "自动化任务已完成".to_owned());
        let event_id = format!("{job_id}:{now}:{:?}", event_kind);
        let thread_id = job.last_thread_id.clone();
        let job_name = job.name.clone();
        self.record_event(AutomationEvent {
            event_id: event_id.clone(),
            job_id: job_id.to_owned(),
            kind: event_kind,
            occurred_at: now,
            thread_id: thread_id.clone(),
            detail: detail.clone(),
        });
        self.notifications.insert(
            notification_id.clone(),
            AutomationNotification {
                notification_id,
                job_id: job_id.to_owned(),
                event_id,
                title: job_name,
                body: detail,
                created_at: now,
                delivered_at: None,
                failed_at: None,
                last_error: None,
            },
        );
        self.record_event(AutomationEvent {
            event_id: format!("{job_id}:{now}:notificationQueued"),
            job_id: job_id.to_owned(),
            kind: AutomationEventKind::NotificationQueued,
            occurred_at: now,
            thread_id,
            detail: "通知桥接待投递".to_owned(),
        });
        self.updated_at = now;
        true
    }

    /// Persists delivery acknowledgement without retaining connector credentials or endpoint tokens.
    pub fn record_notification_delivery(
        &mut self,
        notification_id: &str,
        delivered: bool,
        error: Option<String>,
        now: i64,
    ) -> bool {
        let Some(notification) = self.notifications.get_mut(notification_id) else {
            return false;
        };
        notification.delivered_at = delivered.then_some(now);
        notification.failed_at = (!delivered).then_some(now);
        notification.last_error = error.clone();
        let job_id = notification.job_id.clone();
        let kind = if delivered {
            AutomationEventKind::NotificationDelivered
        } else {
            AutomationEventKind::NotificationFailed
        };
        self.record_event(AutomationEvent {
            event_id: format!("{job_id}:{now}:{:?}", kind),
            job_id,
            kind,
            occurred_at: now,
            thread_id: None,
            detail: error.unwrap_or_else(|| "通知桥接已投递".to_owned()),
        });
        self.updated_at = now;
        true
    }

    fn record_event(&mut self, event: AutomationEvent) {
        self.events.push(event);
        if self.events.len() > MAX_EVENT_RECORDS {
            self.events.drain(..self.events.len() - MAX_EVENT_RECORDS);
        }
    }
}

fn next_run_after(cadence: AutomationCadence, scheduled_at: i64, now: i64) -> i64 {
    let interval = match cadence {
        AutomationCadence::Once => return i64::MAX,
        AutomationCadence::Hourly => 60 * 60,
        AutomationCadence::Daily => 24 * 60 * 60,
        AutomationCadence::Weekly => 7 * 24 * 60 * 60,
    };
    let overdue_intervals = (now.saturating_sub(scheduled_at) / interval) + 1;
    scheduled_at.saturating_add(interval.saturating_mul(overdue_intervals))
}

/// Durable JSON state storage shared by the app-server and its single Core-backed scheduler.
#[derive(Debug, Clone)]
pub struct AutomationStateStore {
    path: PathBuf,
}

impl AutomationStateStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn load(&self) -> io::Result<AutomationPersistentState> {
        match self.read_state(&self.path) {
            Ok(state) => Ok(state),
            Err(error) if error.kind() == io::ErrorKind::NotFound => self
                .read_state(&self.path.with_extension("json.bak"))
                .or_else(|backup_error| {
                    if backup_error.kind() == io::ErrorKind::NotFound {
                        Ok(AutomationPersistentState::default())
                    } else {
                        Err(backup_error)
                    }
                }),
            Err(error) => Err(error),
        }
    }

    fn read_state(&self, path: &Path) -> io::Result<AutomationPersistentState> {
        match fs::read(path) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error)),
            Err(error) => Err(error),
        }
    }

    pub fn save(&self, state: &AutomationPersistentState) -> io::Result<()> {
        let parent = self.path.parent().ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                "automation state path has no parent",
            )
        })?;
        fs::create_dir_all(parent)?;
        let temporary = self.path.with_extension("json.tmp");
        let backup = self.path.with_extension("json.bak");
        let bytes = serde_json::to_vec_pretty(state).map_err(io::Error::other)?;
        fs::write(&temporary, bytes)?;
        fs::File::open(&temporary)?.sync_all()?;
        if self.path.exists() {
            if backup.exists() {
                fs::remove_file(&backup)?;
            }
            fs::rename(&self.path, &backup)?;
        }
        if let Err(error) = fs::rename(&temporary, &self.path) {
            if backup.exists() {
                let _ = fs::rename(&backup, &self.path);
            }
            return Err(error);
        }
        if backup.exists() {
            fs::remove_file(backup)?;
        }
        Ok(())
    }

    pub fn path(&self) -> &Path {
        &self.path
    }
}
