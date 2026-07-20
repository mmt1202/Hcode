use std::io;
use std::path::Path;
use std::path::PathBuf;

/// Static AppGallery preflight inspection for a Harmony project.
///
/// The inspector reads project metadata only. It deliberately leaves signing,
/// package verification, device installation, and runtime validation to the
/// existing approval-bound tool execution flow.
#[derive(Debug, Clone)]
pub struct AppGalleryPreflight {
    root: PathBuf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppGalleryPreflightReport {
    pub release_ready: bool,
    pub checks: Vec<AppGalleryCheck>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppGalleryCheck {
    pub id: &'static str,
    pub status: AppGalleryCheckStatus,
    pub location: Option<PathBuf>,
    pub message: String,
    pub remediation: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AppGalleryCheckStatus {
    Passed,
    Warning,
    NeedsExecution,
    NeedsManualReview,
}

/// A plan for translating project metadata into existing approval-bound HCode
/// tool actions. It does not discover tools or execute any command itself.
#[derive(Debug, Clone)]
pub struct DeviceWorkflowPlanner {
    root: PathBuf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DeviceWorkflowPlan {
    pub tool_status: &'static str,
    pub artifact_path: Option<PathBuf>,
    pub bundle_name: Option<String>,
    pub ability_name: Option<String>,
    pub actions: Vec<DeviceWorkflowAction>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DeviceWorkflowAction {
    DiscoverTargets,
    InstallHap {
        package_path: PathBuf,
    },
    LaunchAbility {
        bundle_name: String,
        ability_name: String,
    },
    StreamHilog,
}

impl AppGalleryPreflight {
    pub fn new(root: impl AsRef<Path>) -> Self {
        Self {
            root: root.as_ref().to_path_buf(),
        }
    }

    pub fn inspect(&self) -> io::Result<AppGalleryPreflightReport> {
        let app_scope = self.root.join("AppScope").join("app.json5");
        let app_scope_content = read_optional(&app_scope)?;
        let module_manifests = collect_named_files(&self.root, "module.json5")?;
        let build_profile = self.root.join("build-profile.json5");
        let artifact = find_hap_artifact(&self.root)?;
        let resources_found = module_manifests.iter().any(|manifest| {
            manifest
                .parent()
                .is_some_and(|main| main.join("resources").is_dir())
        });

        let mut checks = Vec::new();
        checks.push(identity_check(&app_scope, app_scope_content.as_deref()));
        checks.push(module_manifest_check(&module_manifests));
        checks.push(resources_check(resources_found));
        checks.push(signing_check(&build_profile)?);
        checks.push(permission_check(&module_manifests)?);
        checks.push(package_artifact_check(artifact.as_deref()));
        checks.push(AppGalleryCheck {
            id: "quality.build-and-device",
            status: AppGalleryCheckStatus::NeedsExecution,
            location: None,
            message: "尚未取得受控 hvigor 构建、HAP 安装和真机启动证据。".to_owned(),
            remediation:
                "通过既有 hcodeTools/buildCommand 生成构建、hdc 安装和启动命令，并在审批后执行。"
                    .to_owned(),
        });
        checks.push(AppGalleryCheck {
            id: "privacy.manual-review",
            status: AppGalleryCheckStatus::NeedsManualReview,
            location: None,
            message: "隐私声明、数据收集说明和 AppGallery 控制台材料不能从本地项目静态确认。"
                .to_owned(),
            remediation:
                "人工核对权限用途、隐私政策、应用分类、截图及 AppGallery Connect 填报内容。"
                    .to_owned(),
        });

        Ok(AppGalleryPreflightReport {
            release_ready: false,
            checks,
        })
    }
}

impl DeviceWorkflowPlanner {
    pub fn new(root: impl AsRef<Path>) -> Self {
        Self {
            root: root.as_ref().to_path_buf(),
        }
    }

    pub fn plan(&self) -> io::Result<DeviceWorkflowPlan> {
        let artifact_path = find_hap_artifact(&self.root)?;
        let bundle_name = read_optional(&self.root.join("AppScope").join("app.json5"))?
            .as_deref()
            .and_then(|content| json5_string_value(content, "bundleName"));
        let ability_name = collect_named_files(&self.root, "module.json5")?
            .into_iter()
            .find_map(|path| read_optional(&path).ok().flatten())
            .and_then(|content| first_ability_name(&content));

        let mut actions = vec![DeviceWorkflowAction::DiscoverTargets];
        if let Some(package_path) = &artifact_path {
            actions.push(DeviceWorkflowAction::InstallHap {
                package_path: package_path.clone(),
            });
            if let (Some(bundle_name), Some(ability_name)) = (&bundle_name, &ability_name) {
                actions.push(DeviceWorkflowAction::LaunchAbility {
                    bundle_name: bundle_name.clone(),
                    ability_name: ability_name.clone(),
                });
            }
        }
        actions.push(DeviceWorkflowAction::StreamHilog);

        Ok(DeviceWorkflowPlan {
            tool_status: "notChecked",
            artifact_path,
            bundle_name,
            ability_name,
            actions,
        })
    }
}

fn identity_check(path: &Path, content: Option<&str>) -> AppGalleryCheck {
    if content
        .and_then(|content| json5_string_value(content, "bundleName"))
        .is_some()
    {
        AppGalleryCheck {
            id: "app.identity",
            status: AppGalleryCheckStatus::Passed,
            location: Some(path.to_path_buf()),
            message: "已发现 app.bundleName。".to_owned(),
            remediation: "发布前确认 bundleName 与 AppGallery Connect 中登记的应用一致。"
                .to_owned(),
        }
    } else {
        AppGalleryCheck {
            id: "app.identity",
            status: AppGalleryCheckStatus::Warning,
            location: Some(path.to_path_buf()),
            message: "未发现可用的 app.bundleName。".to_owned(),
            remediation: "在 AppScope/app.json5 的 app.bundleName 中配置唯一应用标识。".to_owned(),
        }
    }
}

fn module_manifest_check(manifests: &[PathBuf]) -> AppGalleryCheck {
    let status = if manifests.is_empty() {
        AppGalleryCheckStatus::Warning
    } else {
        AppGalleryCheckStatus::Passed
    };
    AppGalleryCheck {
        id: "module.manifest",
        status,
        location: manifests.first().cloned(),
        message: if manifests.is_empty() {
            "未发现 module.json5。".to_owned()
        } else {
            format!("发现 {} 个 module.json5。", manifests.len())
        },
        remediation: "确认 entry 模块的 abilities、deviceTypes、权限和页面配置符合发布目标。"
            .to_owned(),
    }
}

fn resources_check(resources_found: bool) -> AppGalleryCheck {
    AppGalleryCheck {
        id: "resources",
        status: if resources_found {
            AppGalleryCheckStatus::Passed
        } else {
            AppGalleryCheckStatus::Warning
        },
        location: None,
        message: if resources_found {
            "已发现模块资源目录。".to_owned()
        } else {
            "未发现模块资源目录。".to_owned()
        },
        remediation: "核对应用图标、名称、多语言、启动页及商店素材是否完整。".to_owned(),
    }
}

fn signing_check(build_profile: &Path) -> io::Result<AppGalleryCheck> {
    let content = read_optional(build_profile)?;
    let configured = content.is_some_and(|content| content.contains("signingConfigs"));
    Ok(AppGalleryCheck {
        id: "signing",
        status: AppGalleryCheckStatus::NeedsExecution,
        location: configured.then(|| build_profile.to_path_buf()),
        message: "签名材料和证书有效性必须由真实构建/签名流程验证。".to_owned(),
        remediation: "在受控 hvigor 发布构建中验证签名配置、证书有效期和最终 HAP/App Pack。"
            .to_owned(),
    })
}

fn permission_check(manifests: &[PathBuf]) -> io::Result<AppGalleryCheck> {
    let permission_manifest = manifests.iter().find(|path| {
        read_optional(path)
            .is_ok_and(|content| content.is_some_and(|value| value.contains("requestPermissions")))
    });
    Ok(AppGalleryCheck {
        id: "permissions",
        status: AppGalleryCheckStatus::NeedsManualReview,
        location: permission_manifest.cloned(),
        message: if permission_manifest.is_some() {
            "检测到 requestPermissions，权限用途仍需人工核对。".to_owned()
        } else {
            "未在 module.json5 中检测到 requestPermissions，仍需人工确认运行时权限和 SDK 数据行为。"
                .to_owned()
        },
        remediation: "逐项核对权限最小化、用途说明、隐私政策与第三方 SDK 数据收集声明。".to_owned(),
    })
}

fn package_artifact_check(artifact: Option<&Path>) -> AppGalleryCheck {
    AppGalleryCheck {
        id: "package.artifact",
        status: AppGalleryCheckStatus::NeedsExecution,
        location: artifact.map(Path::to_path_buf),
        message: match artifact {
            Some(path) => format!("发现 HAP 候选产物 {}，尚未验证签名和安装。", path.display()),
            None => "未发现 HAP 产物；尚未执行真实构建。".to_owned(),
        },
        remediation: "通过既有受控 hvigor 构建生成产物，再用 hdc 安装和启动验证。".to_owned(),
    }
}

fn read_optional(path: &Path) -> io::Result<Option<String>> {
    match std::fs::read_to_string(path) {
        Ok(content) => Ok(Some(content)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

fn collect_named_files(root: &Path, expected_name: &str) -> io::Result<Vec<PathBuf>> {
    let mut files = Vec::new();
    let mut directories = vec![root.to_path_buf()];
    while let Some(directory) = directories.pop() {
        for entry in std::fs::read_dir(directory)? {
            let entry = entry?;
            let path = entry.path();
            if entry.file_type()?.is_dir() {
                let name = entry.file_name();
                if name != ".git" && name != "node_modules" && name != "build" {
                    directories.push(path);
                }
            } else if path.file_name().is_some_and(|name| name == expected_name) {
                files.push(path);
            }
        }
    }
    files.sort();
    Ok(files)
}

fn find_hap_artifact(root: &Path) -> io::Result<Option<PathBuf>> {
    let mut candidates = Vec::new();
    let mut directories = vec![root.to_path_buf()];
    while let Some(directory) = directories.pop() {
        for entry in std::fs::read_dir(directory)? {
            let entry = entry?;
            let path = entry.path();
            if entry.file_type()?.is_dir() {
                let name = entry.file_name();
                if name != ".git" && name != "node_modules" {
                    directories.push(path);
                }
            } else if path.extension().is_some_and(|extension| extension == "hap") {
                candidates.push(path);
            }
        }
    }
    candidates.sort();
    Ok(candidates.into_iter().next())
}

fn json5_string_value(content: &str, key: &str) -> Option<String> {
    let (_, remainder) = content.split_once(&format!("\"{key}\""))?;
    let (_, value) = remainder.split_once(':')?;
    let value = value.trim_start();
    let quote = value.chars().next()?;
    if quote != '\'' && quote != '\"' {
        return None;
    }
    let value = &value[quote.len_utf8()..];
    let end = value.find(quote)?;
    Some(value[..end].to_owned())
}

fn first_ability_name(content: &str) -> Option<String> {
    let (_, abilities) = content.split_once("\"abilities\"")?;
    json5_string_value(abilities, "name")
}
