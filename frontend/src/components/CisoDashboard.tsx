import { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Database,
  KeyRound,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { formatKeyUsage, type Asset } from '../types';
import { formatPolicyUsages, getLatestPolicies, summarizePolicySpec, type PolicyOption } from '../policyHelpers';
import { assetStatus } from './AssetDrawer';
import { OverviewInsights } from './OverviewInsights';
import { SortHeader, nextSortState, sortAssets, type AssetSortKey, type AssetSortState } from './SortableHeader';
import { StatusPill } from './StatusPill';

function scrollToElement(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

type CisoAssetFilter = 'ALL' | 'ACTIVE' | 'WATCHED' | 'REVOKED' | 'ENDED';

export function CisoDashboard({
  view,
  onChangeView,
  dashboard,
  assets,
  policies,
  audits,
  searchQuery,
  onSelectAsset,
  onOpenPolicyModal,
  onTogglePolicyStatus,
}: {
  view: 'OVERVIEW' | 'ASSETS';
  onChangeView: (view: 'OVERVIEW' | 'ASSETS') => void;
  dashboard: any;
  assets: Asset[];
  policies: PolicyOption[];
  audits: any[];
  searchQuery: string;
  onSelectAsset: (asset: Asset) => void;
  onOpenPolicyModal?: (policyId?: string) => void;
  onTogglePolicyStatus?: (policyId: string, isActive: boolean) => Promise<void>;
}) {
  const [assetFilter, setAssetFilter] = useState<CisoAssetFilter>('ALL');
  const [assetQuery, setAssetQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'KEY' | 'CERTIFICATE'>('ALL');
  const [auditQuery, setAuditQuery] = useState('');
  const [showInactivePolicies, setShowInactivePolicies] = useState(false);
  const [togglingPolicyId, setTogglingPolicyId] = useState('');
  const [assetSort, setAssetSort] = useState<AssetSortState>({ key: 'expiresAt', dir: 'asc' });

  const toggleAssetSort = (key: AssetSortKey) => setAssetSort((current) => nextSortState(current, key));

  const activeAssetsCount = assets.filter((asset) => asset.status === 'ACTIVE').length;
  const watchedCount = assets.filter((asset) => asset.status === 'EXPIRING_SOON' || asset.status === 'EXPIRED').length;
  const revokedCount = assets.filter((asset) => asset.status === 'REVOKED').length;
  const endedCount = assets.filter((asset) => ['EXPIRED', 'REVOKED', 'SUPERSEDED'].includes(asset.status)).length;
  const uniquePolicies = getLatestPolicies(policies);
  const activePoliciesCount = uniquePolicies.filter((policy) => policy.isActive !== false).length;
  const visiblePolicies = showInactivePolicies
    ? uniquePolicies
    : uniquePolicies.filter((policy) => policy.isActive !== false);

  const departments = Array.from(
    new Set(assets.map((asset) => asset.departmentName).filter((name): name is string => Boolean(name))),
  ).sort((a, b) => a.localeCompare(b, 'vi'));

  const effectiveAssetNeedle = (assetQuery || searchQuery).trim().toLocaleLowerCase('vi');
  const visibleAssets = sortAssets(
    assets.filter((asset) => {
      const matchesTab =
        assetFilter === 'ALL'
          ? true
          : assetFilter === 'ACTIVE'
            ? asset.status === 'ACTIVE'
            : assetFilter === 'WATCHED'
              ? asset.status === 'EXPIRING_SOON' || asset.status === 'EXPIRED'
              : assetFilter === 'REVOKED'
                ? asset.status === 'REVOKED'
                : ['EXPIRED', 'REVOKED', 'SUPERSEDED'].includes(asset.status);
      const matchesDepartment = departmentFilter === 'ALL' || asset.departmentName === departmentFilter;
      const matchesType = typeFilter === 'ALL' || asset.type === typeFilter;
      const matchesSearch =
        !effectiveAssetNeedle ||
        [
          asset.code,
          asset.name,
          asset.purpose,
          asset.ownerName,
          asset.departmentName,
          asset.algorithm,
          asset.policyCode,
          asset.usage,
          asset.usage ? formatKeyUsage(asset.usage) : '',
        ].some((value) => String(value ?? '').toLocaleLowerCase('vi').includes(effectiveAssetNeedle));
      return matchesTab && matchesDepartment && matchesType && matchesSearch;
    }),
    assetSort,
  );

  const effectiveAuditNeedle = (auditQuery || searchQuery).trim().toLocaleLowerCase('vi');
  const visibleAudits = audits.filter(
    (item) =>
      !effectiveAuditNeedle ||
      [item.action, item.actorName, item.entityId, item.outcome].some((value) =>
        String(value ?? '').toLocaleLowerCase('vi').includes(effectiveAuditNeedle),
      ),
  );

  const openAssetsWithFilter = (nextFilter: CisoAssetFilter) => {
    setAssetFilter(nextFilter);
    onChangeView('ASSETS');
  };

  const resetAssetFilters = () => {
    setAssetFilter('ALL');
    setAssetQuery('');
    setDepartmentFilter('ALL');
    setTypeFilter('ALL');
  };

  const hasActiveAssetFilters =
    assetFilter !== 'ALL' || assetQuery.trim() !== '' || departmentFilter !== 'ALL' || typeFilter !== 'ALL';

  if (view === 'ASSETS') {
    return (
      <>
        <section id="ciso-assets" className="hero-section" aria-labelledby="ciso-assets-page-title">
          <div>
            <p className="eyebrow">Giám sát tài sản mật mã</p>
            <h1 id="ciso-assets-page-title">Tài sản toàn hệ thống</h1>
            <p className="page-subtitle">
              Tra cứu theo mã khóa, chủ sở hữu, phòng ban, thuật toán hoặc thu hồi khẩn cấp khi phát hiện sự cố.
            </p>
          </div>
          <button className="quiet-button" onClick={() => onChangeView('OVERVIEW')}>
            <ArrowLeft size={17} /> Về Tổng quan
          </button>
        </section>

        <section className="metric-row" aria-label="Thống kê tài sản toàn công ty">
          <article className="metric metric-featured" style={{ cursor: 'pointer' }} onClick={() => setAssetFilter('ALL')}>
            <div className="metric-icon"><Database size={20} /></div>
            <div><span>Tổng tài sản</span><strong>{assets.length}</strong></div>
            <span className="metric-caption">{departments.length} phòng ban</span>
          </article>
          <article className="metric" style={{ cursor: 'pointer' }} onClick={() => setAssetFilter('ACTIVE')}>
            <div className="metric-icon metric-icon-green"><KeyRound size={20} /></div>
            <div><span>Đang hoạt động</span><strong>{activeAssetsCount}</strong></div>
            <span className="metric-caption">Hợp lệ sử dụng</span>
          </article>
          <article className="metric" style={{ cursor: 'pointer' }} onClick={() => setAssetFilter('WATCHED')}>
            <div className="metric-icon metric-icon-amber"><CalendarClock size={20} /></div>
            <div><span>Cần chú ý</span><strong>{watchedCount}</strong></div>
            <span className="metric-caption">Sắp hoặc đã hết hạn</span>
          </article>
          <article className="metric" style={{ cursor: 'pointer' }} onClick={() => setAssetFilter('REVOKED')}>
            <div className="metric-icon"><ShieldAlert size={20} /></div>
            <div><span>Đã thu hồi</span><strong>{revokedCount}</strong></div>
            <span className="metric-caption">Đã vô hiệu hóa</span>
          </article>
        </section>

        <section className="content-section" aria-labelledby="ciso-assets-table-title">
          <div className="section-heading">
            <div>
              <h2 id="ciso-assets-table-title">Danh sách tài sản ({visibleAssets.length}/{assets.length})</h2>
              <p>Bấm vào từng dòng để xem chi tiết, fingerprint hoặc thực hiện thu hồi khẩn cấp.</p>
            </div>
            <span className="filter-button"><SlidersHorizontal size={16} />{visibleAssets.length} mục</span>
          </div>

          <div className="table-shell">
            <div className="table-toolbar" style={{ flexWrap: 'wrap' }}>
              <div className="filter-tabs" role="group" aria-label="Lọc trạng thái tài sản">
                <button className={assetFilter === 'ALL' ? 'filter-active' : ''} onClick={() => setAssetFilter('ALL')}>
                  Tất cả<span>{assets.length}</span>
                </button>
                <button className={assetFilter === 'ACTIVE' ? 'filter-active' : ''} onClick={() => setAssetFilter('ACTIVE')}>
                  Hoạt động<span>{activeAssetsCount}</span>
                </button>
                <button className={assetFilter === 'WATCHED' ? 'filter-active' : ''} onClick={() => setAssetFilter('WATCHED')}>
                  Cần chú ý<span>{watchedCount}</span>
                </button>
                <button className={assetFilter === 'REVOKED' ? 'filter-active' : ''} onClick={() => setAssetFilter('REVOKED')}>
                  Đã thu hồi<span>{revokedCount}</span>
                </button>
                <button className={assetFilter === 'ENDED' ? 'filter-active' : ''} onClick={() => setAssetFilter('ENDED')}>
                  Đã kết thúc<span>{endedCount}</span>
                </button>
              </div>

              <div className="toolbar-controls">
                <select
                  className="filter-select"
                  aria-label="Lọc theo phòng ban"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                >
                  <option value="ALL">Tất cả phòng ban</option>
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
                <select
                  className="filter-select"
                  aria-label="Lọc theo loại tài sản"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'KEY' | 'CERTIFICATE')}
                >
                  <option value="ALL">Tất cả loại</option>
                  <option value="KEY">Khóa mã hóa</option>
                  <option value="CERTIFICATE">Chứng thư số</option>
                </select>
                <label className="inline-search" style={{ width: '250px' }}>
                  <Search size={16} />
                  <span className="sr-only">Tìm tài sản toàn hệ thống</span>
                  <input
                    value={assetQuery}
                    onChange={(e) => setAssetQuery(e.target.value)}
                    placeholder="Tìm mã, tên, chủ sở hữu, chuẩn…"
                  />
                  {assetQuery && (
                    <button type="button" aria-label="Xóa từ khóa tìm kiếm" onClick={() => setAssetQuery('')}>
                      <X size={14} />
                    </button>
                  )}
                </label>
                {hasActiveAssetFilters && (
                  <button type="button" className="text-button" onClick={resetAssetFilters}>
                    Xóa bộ lọc
                  </button>
                )}
              </div>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <SortHeader label="Tài sản" sortKey="name" activeSort={assetSort} onSort={toggleAssetSort} />
                    <SortHeader label="Chủ sở hữu" sortKey="owner" activeSort={assetSort} onSort={toggleAssetSort} />
                    <SortHeader label="Phòng ban" sortKey="department" activeSort={assetSort} onSort={toggleAssetSort} />
                    <SortHeader label="Loại" sortKey="algorithm" activeSort={assetSort} onSort={toggleAssetSort} />
                    <SortHeader label="Trạng thái" sortKey="status" activeSort={assetSort} onSort={toggleAssetSort} />
                    <SortHeader label="Ngày cấp" sortKey="validFrom" activeSort={assetSort} onSort={toggleAssetSort} />
                    <SortHeader label="Hết hạn" sortKey="expiresAt" activeSort={assetSort} onSort={toggleAssetSort} />
                    <th><span className="sr-only">Thao tác</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAssets.map((asset) => (
                    <tr key={asset.id}>
                      <td style={{ whiteSpace: 'normal', maxWidth: '190px' }}>
                        <button className="asset-cell" style={{ textAlign: 'left' }} onClick={() => onSelectAsset(asset)}>
                          <span>
                            <strong>{asset.name}</strong>
                            <small className="cell-subtitle">{asset.code}{asset.policyCode ? ` · ${asset.policyCode}` : ''}</small>
                          </span>
                        </button>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>{asset.ownerName ?? '—'}</td>
                      <td style={{ whiteSpace: 'normal' }}>{asset.departmentName ?? '—'}</td>
                      <td style={{ whiteSpace: 'normal' }}>
                        <strong>{asset.type === 'KEY' ? 'Khóa' : 'Chứng thư'}</strong>
                        <small className="cell-subtitle">{asset.algorithm}</small>
                      </td>
                      <td><StatusPill {...assetStatus[asset.status]} /></td>
                      <td>{asset.validFrom ?? '—'}</td>
                      <td>{asset.expiresAt}</td>
                      <td>
                        <button className="row-action" aria-label={`Mở ${asset.code}`} onClick={() => onSelectAsset(asset)}>
                          <ChevronRight size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!visibleAssets.length && (
                <div className="empty-state">
                  <Search size={22} />
                  <strong>Không tìm thấy tài sản phù hợp</strong>
                  <p>Thử đổi phòng ban, trạng thái hoặc từ khóa khác.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <section id="overview" className="hero-section" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Giám sát an toàn</p>
          <h1 id="page-title">Bảo mật khóa &amp; Chính sách</h1>
          <p className="page-subtitle">
            Quản lý tiêu chuẩn mật mã, giám sát rủi ro vòng đời và kiểm toán hoạt động toàn công ty.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="secondary-button" onClick={() => openAssetsWithFilter('ALL')}>
            <Database size={17} /> Tài sản toàn hệ thống ({assets.length})
          </button>
          <button className="primary-button" onClick={() => scrollToElement('audit-log')}>
            <Search size={18} /> Tra cứu nhật ký
          </button>
        </div>
      </section>

      <section className="metric-row" aria-label="Tổng quan an toàn thông tin">
        <article className="metric metric-featured" style={{ cursor: 'pointer' }} onClick={() => openAssetsWithFilter('ALL')}>
          <div className="metric-icon"><Database size={20} /></div>
          <div><span>Tổng tài sản</span><strong>{dashboard?.metrics?.total_assets ?? assets.length}</strong></div>
          <span className="metric-caption">{dashboard?.metrics?.departments ?? 0} phòng ban</span>
        </article>
        <article className="metric" style={{ cursor: 'pointer' }} onClick={() => openAssetsWithFilter('WATCHED')}>
          <div className="metric-icon metric-icon-amber"><CalendarClock size={20} /></div>
          <div><span>Sắp hết hạn</span><strong>{dashboard?.metrics?.expiring ?? watchedCount}</strong></div>
          <span className="metric-caption">Cần gia hạn sớm</span>
        </article>
        <article className="metric" style={{ cursor: 'pointer' }} onClick={() => openAssetsWithFilter('REVOKED')}>
          <div className="metric-icon"><ShieldAlert size={20} /></div>
          <div><span>Đã thu hồi</span><strong>{dashboard?.metrics?.revoked ?? revokedCount}</strong></div>
          <span className="metric-caption">Đã ngừng hiệu lực</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-green"><CheckCircle2 size={20} /></div>
          <div><span>Chính sách hiệu lực</span><strong>{dashboard?.metrics?.active_policies ?? activePoliciesCount}</strong></div>
          <span className="metric-caption">Đang áp dụng</span>
        </article>
      </section>

      <section id="policy" className="content-section" aria-labelledby="ciso-policy-title">
        <div className="section-heading">
          <div>
            <h2 id="ciso-policy-title">Chính sách mật mã ({activePoliciesCount} bộ chuẩn)</h2>
            <p>Quy chuẩn thuật toán, mục đích được phép áp dụng và thời hạn tối đa toàn công ty.</p>
          </div>
          <div className="heading-actions">
            {uniquePolicies.length > activePoliciesCount && (
              <button
                type="button"
                className="quiet-button"
                onClick={() => setShowInactivePolicies((show) => !show)}
              >
                {showInactivePolicies ? 'Ẩn bản đã tắt' : `Xem cả bản đã tắt (${uniquePolicies.length - activePoliciesCount})`}
              </button>
            )}
            {onOpenPolicyModal && (
              <button className="primary-button" onClick={() => onOpenPolicyModal()}>
                <Settings size={16} /> Ban hành / Nâng cấp
              </button>
            )}
          </div>
        </div>
        <div className="table-shell">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Mã &amp; Tên chuẩn</th>
                  <th>Thông số chuẩn</th>
                  <th>Mục đích áp dụng</th>
                  <th>Hạn tối đa</th>
                  <th>Trạng thái</th>
                  <th><span className="sr-only">Thao tác</span></th>
                </tr>
              </thead>
              <tbody>
                {visiblePolicies.map((policy) => {
                  const targetPolicyId = policy.policyId ?? policy.id;
                  const isActive = policy.isActive !== false;
                  return (
                    <tr key={policy.id}>
                      <td style={{ whiteSpace: 'normal', maxWidth: '220px' }}>
                        <strong>{policy.name}</strong>
                        <small className="cell-subtitle">{policy.code} · v{policy.version}</small>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>{summarizePolicySpec(policy)}</td>
                      <td style={{ whiteSpace: 'normal', maxWidth: '240px' }}>{formatPolicyUsages(policy)}</td>
                      <td>{Number(policy.configuration?.maximum_validity_days ?? 365)} ngày</td>
                      <td><StatusPill label={isActive ? 'Đang bật' : 'Đã tắt'} tone={isActive ? 'success' : 'neutral'} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center' }}>
                          {onOpenPolicyModal && (
                            <button className="text-button" onClick={() => onOpenPolicyModal(targetPolicyId)}>
                              Nâng cấp
                            </button>
                          )}
                          {onTogglePolicyStatus && (
                            <button
                              className={isActive ? 'danger-quiet-button' : 'secondary-button'}
                              style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem', minHeight: '30px' }}
                              disabled={togglingPolicyId === targetPolicyId}
                              onClick={async () => {
                                setTogglingPolicyId(targetPolicyId);
                                try {
                                  await onTogglePolicyStatus(targetPolicyId, !isActive);
                                } finally {
                                  setTogglingPolicyId('');
                                }
                              }}
                            >
                              {isActive ? 'Tắt' : 'Bật lại'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!visiblePolicies.length && <div className="empty-state"><Settings size={22} /><strong>Chưa có chính sách hiệu lực</strong></div>}
          </div>
        </div>
      </section>

      <section className="content-section compact-section">
        <div className="section-heading"><div><h2>Cảnh báo &amp; Hệ thống</h2><p>Theo dõi nhanh tài sản sắp hết hạn hoặc đã thu hồi.</p></div></div>
        <div className="admin-alert-list">
          <button onClick={() => openAssetsWithFilter('WATCHED')}>
            <span className="alert-number alert-warning">{watchedCount}</span>
            <span><strong>Tài sản cần chú ý</strong><small>Sắp hết hạn hoặc đã quá hạn sử dụng</small></span>
            <ChevronRight size={18} />
          </button>
          <button onClick={() => openAssetsWithFilter('REVOKED')}>
            <span className="alert-number alert-info">{revokedCount}</span>
            <span><strong>Tài sản đã thu hồi</strong><small>Đã vô hiệu hóa trên hệ thống</small></span>
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      <OverviewInsights role="CISO" dashboard={dashboard} />

      <section id="audit-log" className="content-section" aria-labelledby="audit-title">
        <div className="section-heading">
          <div>
            <h2 id="audit-title">Nhật ký kiểm toán (Audit Log)</h2>
            <p>Lịch sử thao tác và sự kiện bảo mật toàn hệ thống.{effectiveAuditNeedle && ` · ${visibleAudits.length} kết quả`}</p>
          </div>
          <label className="inline-search" style={{ width: '240px' }}>
            <Search size={16} />
            <span className="sr-only">Tìm nhật ký kiểm toán</span>
            <input
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Tìm hành động, người thực hiện…"
            />
            {auditQuery && (
              <button type="button" aria-label="Xóa từ khóa nhật ký" onClick={() => setAuditQuery('')}>
                <X size={14} />
              </button>
            )}
          </label>
        </div>
        <div className="table-shell">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Người thực hiện</th>
                  <th>Hành động</th>
                  <th>Đối tượng</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {visibleAudits.slice(0, 30).map((item) => (
                  <tr key={item.id}>
                    <td>{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(item.occurredAt))}</td>
                    <td>{item.actorName}</td>
                    <td><span className="mono-soft">{item.action}</span></td>
                    <td>{item.entityId ?? '—'}</td>
                    <td>
                      <StatusPill
                        label={item.outcome === 'SUCCESS' ? 'Thành công' : item.outcome === 'DENIED' ? 'Bị từ chối' : 'Thất bại'}
                        tone={item.outcome === 'SUCCESS' ? 'success' : 'danger'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visibleAudits.length && <div className="empty-state"><Search size={22} /><strong>Không tìm thấy nhật ký</strong><p>Thử mã đối tượng, người thực hiện hoặc tên hành động khác.</p></div>}
          </div>
        </div>
      </section>
    </>
  );
}
