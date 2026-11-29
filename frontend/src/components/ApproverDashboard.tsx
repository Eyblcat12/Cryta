import { useState } from 'react';
import {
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
  onSelectRequest,
}: {
  requests: RequestItem[];
  dashboard: any;
  searchQuery: string;
  currentUserId?: string;
  onDecision: (action: 'APPROVE' | 'REJECT', requestId: string) => void;
  onSelectRequest: (request: RequestItem) => void;
}) {
  const [queueQuery, setQueueQuery] = useState('');
  const [onlyEmergency, setOnlyEmergency] = useState(false);
  const normalized = (queueQuery || searchQuery).trim().toLocaleLowerCase('vi');

  const allQueue = requests
    .filter((request) => request.status === 'PENDING')
    .map((request) => ({
      raw: request,
      id: request.id,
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
              setOnlyEmergency(true);
              scrollToElement('approval-queue');
            }}
          >
            <ShieldAlert size={18} /> Lọc yêu cầu khẩn cấp ({emergencyCount})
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

      <section id="approval-queue" className="content-section" aria-labelledby="queue-title">
        <div className="section-heading">
          <div>
            <h2 id="queue-title">Hàng chờ phê duyệt</h2>
            <p>Đơn mới nhất hiển thị trên cùng; bấm Duyệt / Từ chối trực tiếp hoặc bấm vào nội dung để xem chi tiết.</p>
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
                    <tr key={item.id}>
                      <td style={{ whiteSpace: 'normal', minWidth: '240px', maxWidth: '380px' }}>
                        <button
                          className="table-link"
                          style={{ textAlign: 'left', display: 'block', whiteSpace: 'normal' }}
                          onClick={() => onSelectRequest(item.raw)}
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
                            onClick={() => onSelectRequest(item.raw)}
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

      <OverviewInsights role="APPROVER" dashboard={dashboard} />

      <section id="approval-history" className="content-section compact-section">
        <div className="section-heading"><div><h2>Lịch sử xử lý gần đây</h2><p>Các yêu cầu đã rời hàng chờ trong phạm vi của bạn.</p></div></div>
        <div className="activity-list">
          {handled.length ? (
            handled.map((item) => (
              <article key={item.id} style={{ cursor: 'pointer' }} onClick={() => onSelectRequest(item)}>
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
