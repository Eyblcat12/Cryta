import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { formatKeyUsage, type RequestItem } from '../types';
import { requestStatus } from './RequestDrawer';
import { StatusPill } from './StatusPill';
import { OverviewInsights } from './OverviewInsights';

function scrollToElement(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function ApproverDashboard({
  requests,
  dashboard,
  searchQuery,
  currentUserId,
  onDecision,
}: {
  requests: RequestItem[];
  dashboard: any;
  searchQuery: string;
  currentUserId?: string;
  onDecision: (action: 'APPROVE' | 'REJECT', requestId: string) => void;
}) {
  const [queueQuery, setQueueQuery] = useState('');
  const [onlyEmergency, setOnlyEmergency] = useState(false);
  const normalized = (queueQuery || searchQuery).trim().toLocaleLowerCase('vi');

  const allQueue = requests
    .filter((request) => request.status === 'PENDING')
    .map((request) => ({
      id: request.id,
      creatorId: request.creatorId,
      isSelf: Boolean(currentUserId && request.creatorId === currentUserId),
      person: request.creatorName ?? 'Không xác định',
      department: request.departmentName ?? 'Không xác định',
      type: request.type === 'CREATE' ? 'Cấp mới' : request.type === 'RENEW' ? 'Gia hạn' : 'Thu hồi',
      assetTypeLabel: request.assetType === 'CERTIFICATE' ? 'Chứng thư số' : request.assetType === 'KEY' ? 'Khóa mã hóa' : undefined,
      asset: request.targetAssetCode ?? (request.type === 'CREATE' ? 'Tài sản mới' : 'Không xác định'),
      reason: request.subject,
      usage: request.usage,
      age: request.submittedAt,
      emergency: Boolean(request.emergency),
    }));

  const emergencyCount = allQueue.filter((item) => item.emergency).length;
  const queue = allQueue.filter((item) => {
    const matchesEmergency = !onlyEmergency || item.emergency;
    const matchesQuery =
      !normalized ||
      [item.id, item.person, item.department, item.asset, item.reason, item.usage ?? ''].some((value) =>
        value.toLocaleLowerCase('vi').includes(normalized)
      );
    return matchesEmergency && matchesQuery;
  });

  const handled = requests.filter((request) => request.status !== 'PENDING').slice(0, 5);
  const [selectedId, setSelectedId] = useState('');
  const selected = queue.find((item) => item.id === selectedId) ?? queue[0];

  return (
    <>
      <section id="overview" className="hero-section" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Trung tâm phê duyệt</p>
          <h1 id="page-title">Hàng chờ cần quyết định</h1>
          <p className="page-subtitle">Ưu tiên yêu cầu mới nhất, kiểm tra chính sách và phân tách nhiệm vụ (SoD) trước khi duyệt.</p>
        </div>
        {emergencyCount > 0 && (
          <button
            className="primary-button"
            onClick={() => {
              const firstEmergency = allQueue.find((item) => item.emergency);
              if (firstEmergency) setSelectedId(firstEmergency.id);
              scrollToElement('approval-detail');
            }}
          >
            <ShieldAlert size={18} /> Xử lý yêu cầu khẩn cấp ({emergencyCount})
          </button>
        )}
      </section>

      <section className="metric-row three-metrics" aria-label="Tổng quan phê duyệt">
        <article className="metric">
          <div className="metric-icon metric-icon-blue"><ClipboardList size={20} /></div>
          <div><span>Chờ xử lý</span><strong>{dashboard?.metrics?.pending ?? allQueue.length}</strong></div>
          <span className="metric-caption">Trong phạm vi được giao</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-amber"><ShieldAlert size={20} /></div>
          <div><span>Khẩn cấp</span><strong>{dashboard?.metrics?.emergency ?? emergencyCount}</strong></div>
          <span className="metric-caption">Cần quyết định ngay</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-green"><Clock3 size={20} /></div>
          <div><span>Thời gian chờ TB</span><strong>{dashboard?.metrics?.avg_wait_hours ?? 0} giờ</strong></div>
          <span className="metric-caption">Tính từ hàng chờ hiện tại</span>
        </article>
      </section>

      {emergencyCount > 0 && (
        <section className="expiry-banner danger-banner" aria-label="Yêu cầu khẩn cấp">
          <div className="expiry-symbol"><ShieldAlert size={22} /></div>
          <div className="expiry-copy">
            <div className="banner-title-line">
              <h2>Có {emergencyCount} yêu cầu khẩn cấp đang chờ</h2>
              <StatusPill label="Ưu tiên cao" tone="danger" />
            </div>
            <p>Kiểm tra yêu cầu được đánh dấu khẩn cấp và đưa ra quyết định sớm để giảm rủi ro.</p>
          </div>
          <button
            className="secondary-button"
            onClick={() => {
              const firstEmergency = allQueue.find((item) => item.emergency);
              if (firstEmergency) setSelectedId(firstEmergency.id);
              scrollToElement('approval-detail');
            }}
          >
            Kiểm tra ngay <ArrowRight size={17} />
          </button>
        </section>
      )}

      <section id="approval-queue" className="content-section" aria-labelledby="queue-title">
        <div className="section-heading">
          <div>
            <h2 id="queue-title">Hàng chờ phê duyệt</h2>
            <p>Đơn mới nhất hiển thị trên cùng; bấm Duyệt / Từ chối trực tiếp hoặc bấm vào hàng để xem chi tiết.</p>
          </div>
          <span className="filter-button"><SlidersHorizontal size={16} /> {queue.length} đơn chờ</span>
        </div>
        <div className="table-shell">
          <div className="table-toolbar">
            <div className="filter-tabs" role="group" aria-label="Lọc hàng chờ">
              <button className={!onlyEmergency ? 'filter-active' : ''} onClick={() => setOnlyEmergency(false)}>
                Tất cả <span>{allQueue.length}</span>
              </button>
              <button className={onlyEmergency ? 'filter-active' : ''} onClick={() => setOnlyEmergency(true)}>
                Khẩn cấp <span>{emergencyCount}</span>
              </button>
            </div>
            <label className="inline-search">
              <Search size={16} /><span className="sr-only">Tìm yêu cầu</span>
              <input value={queueQuery} onChange={(event) => setQueueQuery(event.target.value)} placeholder="Tìm theo lý do, người gửi, mã…" />
            </label>
          </div>

          {queue.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nội dung yêu cầu</th>
                    <th>Người gửi</th>
                    <th>Loại &amp; Thời gian</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.map((item) => (
                    <tr key={item.id} className={selected?.id === item.id ? 'row-selected' : ''}>
                      <td style={{ whiteSpace: 'normal', minWidth: '240px', maxWidth: '380px' }}>
                        <button
                          className="table-link"
                          style={{ textAlign: 'left', display: 'block', whiteSpace: 'normal' }}
                          onClick={() => { setSelectedId(item.id); scrollToElement('approval-detail'); }}
                        >
                          <strong>{item.reason}</strong>
                          <small className="cell-subtitle">
                            {item.assetTypeLabel ? `${item.assetTypeLabel}` : item.asset}
                            {item.usage ? ` · ${formatKeyUsage(item.usage)}` : ''}
                            {` · ${item.id.slice(0, 8)}`}
                          </small>
                        </button>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>
                        <strong>{item.person}</strong>
                        <small className="cell-subtitle">
                          {item.department}
                          {item.isSelf && ' · Đơn của bạn (SoD)'}
                        </small>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                          <span style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            <strong>{item.type}</strong>
                            {item.emergency && <StatusPill label="Khẩn cấp" tone="danger" />}
                          </span>
                          <small className="cell-subtitle">{item.age}</small>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                          <button
                            className="primary-button"
                            style={{ padding: '0.32rem 0.65rem', fontSize: '0.82rem', minHeight: '32px' }}
                            disabled={item.isSelf}
                            title={item.isSelf ? 'Vi phạm SoD: Không thể tự phê duyệt đơn do chính bạn tạo' : 'Phê duyệt yêu cầu này'}
                            onClick={() => onDecision('APPROVE', item.id)}
                          >
                            <Check size={14} /> Duyệt
                          </button>
                          <button
                            className="danger-quiet-button"
                            style={{ padding: '0.32rem 0.6rem', fontSize: '0.82rem', minHeight: '32px' }}
                            disabled={item.isSelf}
                            title={item.isSelf ? 'Vi phạm SoD: Không thể tự xử lý đơn do chính bạn tạo' : 'Từ chối yêu cầu này'}
                            onClick={() => onDecision('REJECT', item.id)}
                          >
                            Từ chối
                          </button>
                          <button
                            className="row-action"
                            aria-label={`Xem chi tiết ${item.id}`}
                            onClick={() => { setSelectedId(item.id); scrollToElement('approval-detail'); }}
                          >
                            <ChevronRight size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              {normalized && allQueue.length ? <Search size={28} /> : <CheckCircle2 size={28} />}
              <strong>{normalized && allQueue.length ? 'Không tìm thấy yêu cầu phù hợp' : 'Không có yêu cầu chờ xử lý'}</strong>
              <p>{normalized && allQueue.length ? 'Thử từ khóa khác hoặc xóa bộ lọc.' : 'Hàng chờ trong phạm vi của bạn hiện đang trống.'}</p>
              {(queueQuery || onlyEmergency) && (
                <button onClick={() => { setQueueQuery(''); setOnlyEmergency(false); }}>Xóa bộ lọc</button>
              )}
            </div>
          )}
        </div>
      </section>

      {selected && (
        <section id="approval-detail" className="content-section approval-detail" aria-labelledby="approval-detail-title">
          <header className="approval-detail-header">
            <div>
              <p className="eyebrow">Yêu cầu đang chọn</p>
              <h2 id="approval-detail-title">{selected.reason}</h2>
              <p>{selected.person} · Phòng {selected.department} · gửi lúc {selected.age} · mã {selected.id.slice(0, 8)}</p>
            </div>
            <div className="detail-badges">
              {selected.emergency && <StatusPill label="Khẩn cấp" tone="danger" />}
              {selected.isSelf && <StatusPill label="Đơn của bạn (SoD chặn tự duyệt)" tone="danger" />}
              <StatusPill label="Chờ duyệt" tone="warning" />
            </div>
          </header>
          <div className="approval-layout">
            <div className="request-facts">
              <h3>Thông tin yêu cầu</h3>
              <dl className="detail-grid">
                <div><dt>Người gửi</dt><dd>{selected.person}</dd></div>
                <div><dt>Phòng ban</dt><dd>{selected.department}</dd></div>
                <div><dt>Loại yêu cầu</dt><dd>{selected.type}{selected.assetTypeLabel ? ` · ${selected.assetTypeLabel}` : ''}</dd></div>
                <div><dt>Tài sản</dt><dd>{selected.asset}</dd></div>
                {selected.usage && <div><dt>Mục đích kỹ thuật</dt><dd>{formatKeyUsage(selected.usage)}</dd></div>}
              </dl>
              <div className="detail-block"><span>Lý do nghiệp vụ</span><p>{selected.reason}</p></div>
            </div>
            <div className="approval-checks">
              <h3>Kiểm tra trước phê duyệt</h3>
              <ul>
                <li className="check-success"><CheckCircle2 size={18} /><span><strong>Đúng phạm vi phê duyệt</strong><small>Yêu cầu thuộc {selected.department}</small></span></li>
                {selected.isSelf ? (
                  <li className="check-warning"><AlertTriangle size={18} /><span><strong>Vi phạm Separation of Duties (SoD)</strong><small>Đơn do chính bạn tạo — hệ thống chặn tự phê duyệt</small></span></li>
                ) : (
                  <li className="check-success"><CheckCircle2 size={18} /><span><strong>Đảm bảo Separation of Duties</strong><small>Người duyệt khác người gửi</small></span></li>
                )}
                <li className="check-success"><CheckCircle2 size={18} /><span><strong>Kiểm tra lại khi gửi</strong><small>Phiên bản, quyền và trạng thái sẽ được xác nhận ở máy chủ</small></span></li>
                {selected.emergency && <li className="check-warning"><AlertTriangle size={18} /><span><strong>Rủi ro cần xử lý ngay</strong><small>Yêu cầu được người gửi đánh dấu khẩn cấp</small></span></li>}
              </ul>
            </div>
          </div>
          <div className="decision-bar">
            <div>
              <strong>{selected.isSelf ? 'Không thể tự phê duyệt đơn này (SoD)' : 'Sẵn sàng đưa ra quyết định'}</strong>
              <span>Hệ thống sẽ kiểm tra lại quyền, scope và phiên bản dữ liệu ở cả Backend và Trigger CSDL.</span>
            </div>
            <div>
              <button className="danger-quiet-button" disabled={selected.isSelf} onClick={() => onDecision('REJECT', selected.id)}>Từ chối</button>
              <button className="primary-button" disabled={selected.isSelf} onClick={() => onDecision('APPROVE', selected.id)}>
                <Check size={17} /> Phê duyệt yêu cầu
              </button>
            </div>
          </div>
        </section>
      )}

      <OverviewInsights role="APPROVER" dashboard={dashboard} />

      <section id="approval-history" className="content-section compact-section">
        <div className="section-heading"><div><h2>Lịch sử xử lý gần đây</h2><p>Các yêu cầu đã rời hàng chờ trong phạm vi của bạn.</p></div></div>
        <div className="activity-list">
          {handled.length ? (
            handled.map((item) => (
              <article key={item.id}>
                <span className={`activity-icon ${item.status === 'REJECTED' || item.status === 'FAILED' ? 'activity-warning' : 'activity-success'}`}>
                  {item.status === 'REJECTED' || item.status === 'FAILED' ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
                </span>
                <div><strong>{requestStatus[item.status].label} · {item.subject}</strong><p>{item.creatorName} · {item.id.slice(0, 8)}</p><time>{item.submittedAt}</time></div>
              </article>
            ))
          ) : (
            <div className="empty-state"><Clock3 size={22} /><strong>Chưa có lịch sử xử lý</strong><p>Các yêu cầu đã quyết định sẽ xuất hiện tại đây.</p></div>
          )}
        </div>
      </section>
    </>
  );
}
