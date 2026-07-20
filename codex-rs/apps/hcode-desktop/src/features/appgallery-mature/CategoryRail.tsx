import type {
  AppGalleryCategoryResult,
  AppGalleryCheckCategory,
  AppGalleryIssueRecord,
} from './types';

export const CATEGORY_META: Record<AppGalleryCheckCategory, { label: string; index: string; description: string }> = {
  packageSigning: { label: '包体与签名', index: '01', description: 'HAP/App Pack、证书与签名状态' },
  permissionPrivacy: { label: '权限与隐私', index: '02', description: '权限声明、用途说明与隐私边界' },
  storeAssets: { label: '图标与截图', index: '03', description: '商店素材、尺寸与资源完整性' },
  versionMetadata: { label: '版本信息', index: '04', description: '版本号、Bundle 与发布元数据' },
  compatibility: { label: '兼容性', index: '05', description: 'SDK、设备类型与平台适配' },
  compliance: { label: '合规检查', index: '06', description: '内容、网络、数据与审核规则' },
};

interface CategoryRailProps {
  categories: AppGalleryCategoryResult[];
  issues: AppGalleryIssueRecord[];
  selected?: AppGalleryCheckCategory;
  onSelect(category: AppGalleryCheckCategory): void;
}

export function CategoryRail({ categories, issues, selected, onSelect }: CategoryRailProps) {
  return (
    <aside className="ag-category-rail">
      <div className="ag-rail-heading"><span className="ag-kicker">INSPECTION SCOPE</span><h3>发布检查</h3></div>
      <nav>
        {categories.map((result) => {
          const meta = CATEGORY_META[result.category];
          const count = issues.filter((issue) => issue.category === result.category && issue.severity !== 'info').length;
          return (
            <button type="button" key={result.category} data-active={selected === result.category || undefined} onClick={() => onSelect(result.category)}>
              <small>{meta.index}</small>
              <span><strong>{meta.label}</strong><em>{result.summary ?? meta.description}</em></span>
              <i className={result.status} title={result.status}>{count || '✓'}</i>
            </button>
          );
        })}
      </nav>
      {categories.length === 0 && <div className="ag-inline-empty">报告没有返回检查分类。</div>}
    </aside>
  );
}

