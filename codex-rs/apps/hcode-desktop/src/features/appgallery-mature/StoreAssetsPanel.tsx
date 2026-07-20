import type { AppGalleryAssetRecord } from './types';

const ASSET_LABEL: Record<AppGalleryAssetRecord['kind'], string> = {
  icon: '应用图标',
  screenshot: '商店截图',
  featureGraphic: '推荐图',
  other: '其他资源',
};

function formatBytes(value?: number) {
  if (value == null) return '';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function StoreAssetsPanel({ assets }: { assets: AppGalleryAssetRecord[] }) {
  return (
    <aside className="ag-assets-panel">
      <div className="ag-assets-heading"><div><span className="ag-kicker">STORE ASSETS</span><h3>图标与截图</h3></div><span>{assets.length}</span></div>
      <div className="ag-assets-grid">
        {assets.map((asset) => (
          <article key={asset.id} className={asset.status}>
            <div className={`ag-asset-preview ${asset.kind}`}>
              {asset.previewUrl ? <img src={asset.previewUrl} alt={asset.name} /> : <span>{asset.kind === 'icon' ? 'APP' : 'IMG'}</span>}
              <i className={asset.status} />
            </div>
            <div><strong>{asset.name}</strong><p>{ASSET_LABEL[asset.kind]}</p><small>{asset.width && asset.height ? `${asset.width}×${asset.height}` : '尺寸未提供'}{asset.fileSizeBytes != null ? ` · ${formatBytes(asset.fileSizeBytes)}` : ''}</small>{asset.note && <em>{asset.note}</em>}</div>
          </article>
        ))}
        {assets.length === 0 && <div className="ag-inline-empty">报告没有返回商店素材。</div>}
      </div>
    </aside>
  );
}

