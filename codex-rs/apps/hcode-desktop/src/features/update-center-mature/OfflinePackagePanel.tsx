import { formatBytes } from './formatters';
import type { UpdateCapabilityAvailability, UpdatePackage } from './types';

interface OfflinePackagePanelProps {
  updatePackage?: UpdatePackage;
  chooseCapability: UpdateCapabilityAvailability;
  verifyCapability: UpdateCapabilityAvailability;
  installCapability: UpdateCapabilityAvailability;
  revealCapability: UpdateCapabilityAvailability;
  busyAction?: string;
  onChoose: () => void;
  onVerify: (packageId: string) => void;
  onInstall: (packageId: string) => void;
  onReveal: (packageId: string) => void;
}

const verificationText: Record<UpdatePackage['verification'], string> = {
  notStarted: '尚未校验',
  verifying: '正在校验',
  verified: '签名有效',
  failed: '校验失败',
  unsupported: '无法校验',
};

export function OfflinePackagePanel({
  updatePackage,
  chooseCapability,
  verifyCapability,
  installCapability,
  revealCapability,
  busyAction,
  onChoose,
  onVerify,
  onInstall,
  onReveal,
}: OfflinePackagePanelProps) {
  return (
    <section className="hcode-update-section hcode-update-offline">
      <header>
        <div>
          <span className="hcode-update-kicker">OFFLINE RECOVERY</span>
          <h2>离线安装包</h2>
          <p>从本地选择可信安装包，由桌面 Runtime 校验后安装。</p>
        </div>
        <button
          className="hcode-update-button quiet"
          disabled={!chooseCapability.available || busyAction === 'chooseOffline'}
          title={chooseCapability.reason}
          onClick={onChoose}
        >
          {busyAction === 'chooseOffline' ? '选择中…' : updatePackage ? '更换安装包' : '选择安装包'}
        </button>
      </header>

      {!chooseCapability.available && !updatePackage && (
        <div className="hcode-update-unavailable">
          <strong>当前 Runtime 不支持离线安装</strong>
          <span>{chooseCapability.reason ?? '桌面端尚未提供本地安装包选择能力。'}</span>
        </div>
      )}

      {updatePackage && (
        <article className="hcode-update-package">
          <div className="hcode-update-package-mark" aria-hidden="true">PKG</div>
          <div className="hcode-update-package-copy">
            <strong>{updatePackage.name}</strong>
            <span title={updatePackage.path}>{updatePackage.path ?? 'Runtime 未返回文件路径'}</span>
            <div>
              {updatePackage.version && <em>v{updatePackage.version}</em>}
              {updatePackage.platform && <em>{updatePackage.platform}</em>}
              {updatePackage.architecture && <em>{updatePackage.architecture}</em>}
              {updatePackage.format && <em>{updatePackage.format.toUpperCase()}</em>}
              {formatBytes(updatePackage.sizeBytes) && <em>{formatBytes(updatePackage.sizeBytes)}</em>}
            </div>
          </div>
          <div className={`hcode-update-verification ${updatePackage.verification}`}>
            <i />
            <span>{verificationText[updatePackage.verification]}</span>
          </div>
          <div className="hcode-update-package-actions">
            <button
              className="hcode-update-button ghost"
              disabled={!revealCapability.available || busyAction === 'revealOffline'}
              title={revealCapability.reason}
              onClick={() => onReveal(updatePackage.id)}
            >
              显示文件
            </button>
            {updatePackage.verification !== 'verified' && (
              <button
                className="hcode-update-button quiet"
                disabled={!verifyCapability.available || busyAction === 'verifyOffline' || updatePackage.verification === 'verifying'}
                title={verifyCapability.reason}
                onClick={() => onVerify(updatePackage.id)}
              >
                {updatePackage.verification === 'verifying' || busyAction === 'verifyOffline' ? '校验中…' : '校验安装包'}
              </button>
            )}
            <button
              className="hcode-update-button primary"
              disabled={!installCapability.available || !updatePackage.installable || busyAction === 'installOffline'}
              title={updatePackage.installBlockedReason ?? installCapability.reason}
              onClick={() => onInstall(updatePackage.id)}
            >
              {busyAction === 'installOffline' ? '正在启动安装…' : '安装此版本'}
            </button>
          </div>
          {(updatePackage.verificationMessage || updatePackage.installBlockedReason) && (
            <p className="hcode-update-package-message">
              {updatePackage.verificationMessage ?? updatePackage.installBlockedReason}
            </p>
          )}
        </article>
      )}
    </section>
  );
}

