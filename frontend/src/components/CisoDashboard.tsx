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
import type { PolicyOption } from './RequestModal';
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
  onOpenPolicyModal?: () => void;
}) {
  const [assetFilter, setAssetFilter] = useState<'ALL' | 'WATCHED' | 'REVOKED'>('ALL');
  const needle = searchQuery.trim().toLocaleLowerCase('vi');

  const watched = assets.filter((asset) => asset.status === 'EXPIRING_SOON' || asset.status === 'EXPIRED');
  const revokedCount = assets.filter((asset) => asset.status === 'REVOKED').length;

  const visibleAssets = assets.filter((asset) => {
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
  });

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
          <p className="eyebrow">Giám đốc Bảo mật (CISO)</p>
          <h1 id="page-title">Giám sát an toàn &amp; Chính sách mật mã</h1>
          <p className="page-subtitle">
            Ban hành tiêu chuẩn mật mã, thu hồi khẩn cấp tài sản lộ khóa và kiểm toán nhật ký hệ thống.
          </p>
        </div>
        <button className="primary-button" onClick={() => scrollToElement('audit-log')}>
          <Search size={18} /> Tra cứu Audit Log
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
          <span className="metric-caption">Cần xử lý sớm</span>
        </article>
        <article className="metric">
          <div className="metric-icon"><ShieldAlert size={20} /></div>
          <div><span>Đã thu hồi</span><strong>{dashboard?.metrics?.revoked ?? revokedCount}</strong></div>
          <span className="metric-caption">Vô hiệu hóa hiệu lực</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-green"><CheckCircle2 size={20} /></div>
          <div><span>Chính sách hiệu lực</span><strong>{dashboard?.metrics?.active_policies ?? policies.length}</strong></div>
          <span className="metric-caption">{policies.length} phiên bản</span>
        </article>
      </section>

      <OverviewInsights role="CISO" dashboard={dashboard} />

      <div className="admin-overview-grid">
        <section className="content-section compact-section">
          <div className="section-heading"><div><h2>Cảnh báo ưu tiên</h2><p>Rủi ro vòng đời khóa và chứng thư.</p></div></div>
          <div className="admin-alert-list">
            <button onClick={() => { setAssetFilter('WATCHED'); scrollToElement('ciso-assets'); }}>
              <span className="alert-number alert-warning">{watched.length}</span>
              <span><strong>Tài sản hết hạn hoặc sắp hết hạn</strong><small>Bấm để lọc danh sách cần gia hạn</small></span>
              <ChevronRight size={18} />
            </button>
            <button onClick={() => { setAssetFilter('REVOKED'); scrollToElement('ciso-assets'); }}>
              <span className="alert-number alert-info">{revokedCount}</span>
              <span><strong>Tài sản đã thu hồi</strong><small>Theo dõi lịch sử sự cố và thu hồi khẩn cấp</small></span>
              <ChevronRight size={18} />
            </button>
          </div>
        </section>

        <section className="content-section compact-section">
          <div className="section-heading"><div><h2>Hạ tầng bảo mật</h2><p>Trạng thái dịch vụ mật mã hiện tại.</p></div></div>
          <div className="service-list">
            <div>
              <span><Database size={18} /><strong>Crypto Provider (KMS/CA)</strong></span>
              <StatusPill label={dashboard?.services?.cryptoProvider === 'HTTP' ? 'Đã kết nối' : 'Mô phỏng'} tone={dashboard?.services?.cryptoProvider === 'HTTP' ? 'success' : 'warning'} />
            </div>
            <div>
              <span><CalendarClock size={18} /><strong>Expiry Scan Worker</strong></span>
              <StatusPill label="Đang hoạt động" tone="success" />
            </div>
          </div>
        </section>
      </div>

      <section id="ciso-assets" className="content-section" aria-labelledby="ciso-assets-title">
        <div className="section-heading">
          <div>
            <h2 id="ciso-assets-title">Tài sản toàn hệ thống</h2>
            <p>Bấm vào từng tài sản để xem chi tiết hoặc thực hiện Thu hồi khẩn cấp (CISO).</p>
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
                  <th>Tài sản</th>
                  <th>Chủ sở hữu</th>
                  <th>Phòng ban</th>
                  <th>Trạng thái</th>
                  <th>Hết hạn</th>
                  <th>Chính sách</th>
                  <th><span className="sr-only">Thao tác</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleAssets.map((asset) => (
                  <tr key={asset.id}>
                    <td>
                      <button className="asset-cell" onClick={() => onSelectAsset(asset)}>
                        <span><strong>{asset.code}</strong><small className="cell-subtitle">{asset.name}</small></span>
                      </button>
                    </td>
                    <td>{asset.ownerName}</td>
                    <td>{asset.departmentName}</td>
                    <td><StatusPill {...assetStatus[asset.status]} /></td>
                    <td>{asset.expiresAt}</td>
                    <td>{asset.policyCode}</td>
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

      <section id="policy" className="content-section compact-section">
        <div className="section-heading">
          <div><h2>Chính sách mật mã hiện hành</h2><p>Ban hành và nâng cấp phiên bản tiêu chuẩn bảo mật (Policy Versioning).</p></div>
          {onOpenPolicyModal && (
            <button className="primary-button" onClick={onOpenPolicyModal}>
              <Settings size={16} /> Quản lý chính sách
            </button>
          )}
        </div>
        <div className="policy-summary">
          <div><span>Phiên bản hiệu lực</span><strong>{policies.length}</strong></div>
          <div><span>Mã chính sách</span><strong>{policies.map((item) => item.code).join(', ') || 'Chưa có'}</strong></div>
          <div><span>Phiên bản cao nhất</span><strong>v{Math.max(0, ...policies.map((item) => item.version))}</strong></div>
        </div>
      </section>

      <section id="audit-log" className="content-section" aria-labelledby="audit-title">
        <div className="section-heading">
          <div><h2 id="audit-title">Nhật ký kiểm toán bất biến (Audit Log)</h2><p>Chỉ Giám đốc Bảo mật (CISO) được tra cứu; dữ liệu nhạy cảm đã được che.{needle && ` · ${visibleAudits.length} kết quả`}</p></div>
        </div>
        <div className="table-shell">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Actor</th>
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
            {!visibleAudits.length && <div className="empty-state"><Search size={22} /><strong>Không tìm thấy nhật ký</strong><p>Thử mã đối tượng, actor hoặc tên hành động khác.</p></div>}
          </div>
        </div>
      </section>
    </>
  );
}
