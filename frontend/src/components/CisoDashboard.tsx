import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Database,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { Asset } from '../types';
import { assetStatus } from './AssetDrawer';
import { OverviewInsights } from './OverviewInsights';
import { formatPolicyUsages, getLatestPolicies, summarizePolicySpec, type PolicyOption } from '../policyHelpers';
import { SortHeader, nextSortState, sortAssets, type AssetSortKey, type AssetSortState } from './SortableHeader';
import { StatusPill } from './StatusPill';

function scrollToElement(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function CisoDashboard({
  dashboard,
  assets,
  policies,
  audits,
  searchQuery,
  onSelectAsset,
  onOpenPolicyModal,
}: {
  dashboard: any;
  assets: Asset[];
  policies: PolicyOption[];
  audits: any[];
  searchQuery: string;
  onSelectAsset: (asset: Asset) => void;
  onOpenPolicyModal?: (policyId?: string) => void;
}) {
  const [assetFilter, setAssetFilter] = useState<'ALL' | 'WATCHED' | 'REVOKED'>('ALL');
  const [assetSort, setAssetSort] = useState<AssetSortState>({ key: 'expiresAt', dir: 'asc' });
  const needle = searchQuery.trim().toLocaleLowerCase('vi');

  const toggleAssetSort = (key: AssetSortKey) => setAssetSort((current) => nextSortState(current, key));

  const watched = assets.filter((asset) => asset.status === 'EXPIRING_SOON' || asset.status === 'EXPIRED');
  const revokedCount = assets.filter((asset) => asset.status === 'REVOKED').length;

  const uniquePolicies = getLatestPolicies(policies);

  const visibleAssets = sortAssets(
    assets.filter((asset) => {
      const matchesTab =
        assetFilter === 'ALL'
          ? true
          : assetFilter === 'WATCHED'
            ? asset.status === 'EXPIRING_SOON' || asset.status === 'EXPIRED'
            : asset.status === 'REVOKED';
      const matchesSearch =
        !needle ||
        [asset.code, asset.name, asset.ownerName, asset.departmentName, asset.algorithm].some((value) =>
          String(value ?? '').toLocaleLowerCase('vi').includes(needle)
        );
      return matchesTab && matchesSearch;
    }),
    assetSort
  );

  const visibleAudits = audits.filter(
    (item) =>
      !needle ||
      [item.action, item.actorName, item.entityId, item.outcome].some((value) =>
        String(value ?? '').toLocaleLowerCase('vi').includes(needle)
      )
  );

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
        <button className="primary-button" onClick={() => scrollToElement('audit-log')}>
          <Search size={18} /> Tra cứu nhật ký
        </button>
      </section>

      <section className="metric-row" aria-label="Tổng quan an toàn thông tin">
        <article className="metric metric-featured">
          <div className="metric-icon"><Database size={20} /></div>
          <div><span>Tổng tài sản</span><strong>{dashboard?.metrics?.total_assets ?? assets.length}</strong></div>
          <span className="metric-caption">{dashboard?.metrics?.departments ?? 0} phòng ban</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-amber"><CalendarClock size={20} /></div>
          <div><span>Sắp hết hạn</span><strong>{dashboard?.metrics?.expiring ?? watched.length}</strong></div>
          <span className="metric-caption">Cần gia hạn sớm</span>
        </article>
        <article className="metric">
          <div className="metric-icon"><ShieldAlert size={20} /></div>
          <div><span>Đã thu hồi</span><strong>{dashboard?.metrics?.revoked ?? revokedCount}</strong></div>
          <span className="metric-caption">Đã ngừng hiệu lực</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-green"><CheckCircle2 size={20} /></div>
          <div><span>Chính sách hiệu lực</span><strong>{dashboard?.metrics?.active_policies ?? uniquePolicies.length}</strong></div>
          <span className="metric-caption">Đang áp dụng</span>
        </article>
      </section>

      <section id="policy" className="content-section" aria-labelledby="ciso-policy-title">
        <div className="section-heading">
          <div>
            <h2 id="ciso-policy-title">Chính sách mật mã ({uniquePolicies.length} bộ chuẩn)</h2>
            <p>Quy chuẩn thuật toán, mục đích được phép áp dụng và thời hạn tối đa toàn công ty.</p>
          </div>
          {onOpenPolicyModal && (
            <button className="primary-button" onClick={() => onOpenPolicyModal()}>
              <Settings size={16} /> Ban hành / Nâng cấp
            </button>
          )}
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
                  <th>Phiên bản</th>
                  <th><span className="sr-only">Thao tác</span></th>
                </tr>
              </thead>
              <tbody>
                {uniquePolicies.map((policy) => (
                  <tr key={policy.id}>
                    <td style={{ whiteSpace: 'normal', maxWidth: '240px' }}>
                      <strong>{policy.name}</strong>
                      <small className="cell-subtitle">{policy.code}</small>
                    </td>
                    <td style={{ whiteSpace: 'normal' }}>{summarizePolicySpec(policy)}</td>
                    <td style={{ whiteSpace: 'normal', maxWidth: '260px' }}>{formatPolicyUsages(policy)}</td>
                    <td>{Number(policy.configuration?.maximum_validity_days ?? 365)} ngày</td>
                    <td><StatusPill label={`v${policy.version}`} tone="success" /></td>
                    <td>
                      {onOpenPolicyModal && (
                        <button className="text-button" onClick={() => onOpenPolicyModal(policy.policyId ?? policy.id)}>
                          Nâng cấp
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!uniquePolicies.length && <div className="empty-state"><Settings size={22} /><strong>Chưa có chính sách hiệu lực</strong></div>}
          </div>
        </div>
      </section>

      <section className="content-section compact-section">
        <div className="section-heading"><div><h2>Cảnh báo &amp; Hệ thống</h2><p>Theo dõi nhanh tài sản sắp hết hạn hoặc đã thu hồi.</p></div></div>
        <div className="admin-alert-list">
          <button onClick={() => { setAssetFilter('WATCHED'); scrollToElement('ciso-assets'); }}>
            <span className="alert-number alert-warning">{watched.length}</span>
            <span><strong>Tài sản cần chú ý</strong><small>Sắp hết hạn hoặc đã quá hạn sử dụng</small></span>
            <ChevronRight size={18} />
          </button>
          <button onClick={() => { setAssetFilter('REVOKED'); scrollToElement('ciso-assets'); }}>
            <span className="alert-number alert-info">{revokedCount}</span>
            <span><strong>Tài sản đã thu hồi</strong><small>Đã vô hiệu hóa trên hệ thống</small></span>
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      <section id="ciso-assets" className="content-section" aria-labelledby="ciso-assets-title">
        <div className="section-heading">
          <div>
            <h2 id="ciso-assets-title">Tài sản toàn hệ thống</h2>
            <p>Chọn tài sản để xem thông tin hoặc thu hồi khẩn cấp khi phát hiện sự cố.</p>
          </div>
          <div className="heading-actions">
            <div className="filter-tabs" role="group" aria-label="Lọc tài sản toàn hệ thống">
              <button className={assetFilter === 'ALL' ? 'filter-active' : ''} onClick={() => setAssetFilter('ALL')}>
                Tất cả<span>{assets.length}</span>
              </button>
              <button className={assetFilter === 'WATCHED' ? 'filter-active' : ''} onClick={() => setAssetFilter('WATCHED')}>
                Cần chú ý<span>{watched.length}</span>
              </button>
              <button className={assetFilter === 'REVOKED' ? 'filter-active' : ''} onClick={() => setAssetFilter('REVOKED')}>
                Đã thu hồi<span>{revokedCount}</span>
              </button>
            </div>
            <span className="filter-button"><SlidersHorizontal size={16} />{visibleAssets.length} mục</span>
          </div>
        </div>
        <div className="table-shell">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <SortHeader label="Tài sản" sortKey="name" activeSort={assetSort} onSort={toggleAssetSort} />
                  <SortHeader label="Chủ sở hữu" sortKey="owner" activeSort={assetSort} onSort={toggleAssetSort} />
                  <SortHeader label="Phòng ban" sortKey="department" activeSort={assetSort} onSort={toggleAssetSort} />
                  <SortHeader label="Trạng thái" sortKey="status" activeSort={assetSort} onSort={toggleAssetSort} />
                  <SortHeader label="Ngày cấp" sortKey="validFrom" activeSort={assetSort} onSort={toggleAssetSort} />
                  <SortHeader label="Hết hạn" sortKey="expiresAt" activeSort={assetSort} onSort={toggleAssetSort} />
                  <th><span className="sr-only">Thao tác</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleAssets.map((asset) => (
                  <tr key={asset.id}>
                    <td style={{ whiteSpace: 'normal', maxWidth: '240px' }}>
                      <button className="asset-cell" style={{ textAlign: 'left' }} onClick={() => onSelectAsset(asset)}>
                        <span>
                          <strong>{asset.name}</strong>
                          <small className="cell-subtitle">{asset.code}{asset.policyCode ? ` · ${asset.policyCode}` : ''}</small>
                        </span>
                      </button>
                    </td>
                    <td style={{ whiteSpace: 'normal' }}>{asset.ownerName}</td>
                    <td style={{ whiteSpace: 'normal' }}>{asset.departmentName}</td>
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
            {!visibleAssets.length && <div className="empty-state"><CheckCircle2 size={22} /><strong>Không có tài sản phù hợp</strong></div>}
          </div>
        </div>
      </section>

      <OverviewInsights role="CISO" dashboard={dashboard} />

      <section id="audit-log" className="content-section" aria-labelledby="audit-title">
        <div className="section-heading">
          <div><h2 id="audit-title">Nhật ký kiểm toán (Audit Log)</h2><p>Lịch sử thao tác và sự kiện bảo mật toàn hệ thống.{needle && ` · ${visibleAudits.length} kết quả`}</p></div>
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
