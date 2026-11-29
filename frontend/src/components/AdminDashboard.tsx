import { useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  CheckCircle2,
  Plus,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api';
import type { UserRole } from '../types';
import { EditAccessDialog } from './EditAccessDialog';
import { StatusPill } from './StatusPill';
import { TestEmailDialog } from './TestEmailDialog';
import { useDialogBehavior } from './useDialogBehavior';

export function AdminDashboard({
  dashboard,
  users,
  departments,
  searchQuery,
  currentUserId,
  onCreateUser,
  onReload,
  onNotify,
}: {
  dashboard: any;
  users: any[];
  departments: Array<{ id: string; code: string; name: string }>;
  searchQuery: string;
  currentUserId: string;
  onCreateUser: () => void;
  onReload: () => Promise<void>;
  onNotify: (message: string) => void;
}) {
  const activeUsers = users.filter((user) => user.status === 'ACTIVE').length;
  const approvers = users.filter((user) => user.roles?.includes('APPROVER')).length;
  const cisos = users.filter((user) => user.roles?.includes('CISO')).length;
  const admins = users.filter((user) => user.roles?.includes('ADMIN')).length;
  const needle = searchQuery.trim().toLocaleLowerCase('vi');

  const visibleUsers = users.filter(
    (target) =>
      !needle ||
      [target.displayName, target.email, target.departmentName, ...(target.roles ?? [])].some((value) =>
        String(value ?? '').toLocaleLowerCase('vi').includes(needle)
      )
  );

  const [changingUser, setChangingUser] = useState('');
  const [editingAccess, setEditingAccess] = useState<{
    id: string;
    displayName: string;
    email: string;
    roles: UserRole[];
    approverDepartmentIds: string[];
  } | null>(null);
  const [testEmailOpen, setTestEmailOpen] = useState(false);
  const [createDeptOpen, setCreateDeptOpen] = useState(false);

  const changeStatus = async (target: any) => {
    const next = target.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setChangingUser(target.id);
    try {
      await api.updateUserStatus(target.id, next);
      onNotify(next === 'ACTIVE' ? 'Đã kích hoạt tài khoản.' : 'Đã vô hiệu hóa tài khoản.');
      await onReload();
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không thể cập nhật tài khoản.');
    } finally {
      setChangingUser('');
    }
  };

  return (
    <>
      <section id="overview" className="hero-section" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Quản trị tổ chức</p>
          <h1 id="page-title">Người dùng &amp; Phòng ban</h1>
          <p className="page-subtitle">
            Quản lý danh mục đơn vị, cấp tài khoản nhân sự và phân quyền vai trò trên hệ thống.
          </p>
        </div>
        <button className="primary-button" onClick={onCreateUser}>
          <Plus size={18} /> Thêm người dùng
        </button>
      </section>

      <section className="metric-row" aria-label="Tổng quan hệ thống">
        <article className="metric metric-featured">
          <div className="metric-icon"><Users size={20} /></div>
          <div><span>Tổng tài khoản</span><strong>{dashboard?.metrics?.total_users ?? users.length}</strong></div>
          <span className="metric-caption">{dashboard?.metrics?.active_users ?? activeUsers} đang hoạt động</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-blue"><Building2 size={20} /></div>
          <div><span>Phòng ban</span><strong>{dashboard?.metrics?.departments ?? departments.length}</strong></div>
          <span className="metric-caption">Đang hoạt động</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-amber"><ShieldCheck size={20} /></div>
          <div><span>Người phê duyệt</span><strong>{approvers}</strong></div>
          <span className="metric-caption">{cisos} CISO · {admins} Quản trị viên</span>
        </article>
        <article className="metric">
          <div className="metric-icon metric-icon-green"><CheckCircle2 size={20} /></div>
          <div><span>Email lỗi</span><strong>{dashboard?.metrics?.failed_jobs ?? 0}</strong></div>
          <span className="metric-trend"><Activity size={14} /> Hàng đợi thông báo</span>
        </article>
      </section>

      <div className="admin-overview-grid">
        <section className="content-section compact-section">
          <div className="section-heading"><div><h2>Phân bổ vai trò</h2><p>Cơ cấu quyền hạn nhân sự hiện tại.</p></div></div>
          <div className="policy-summary">
            <div><span>Nhân viên</span><strong>{users.filter((u) => u.roles?.includes('USER')).length} người</strong></div>
            <div><span>Người phê duyệt</span><strong>{approvers} người</strong></div>
            <div><span>Giám đốc Bảo mật</span><strong>{cisos} người</strong></div>
            <div><span>Quản trị hệ thống</span><strong>{admins} người</strong></div>
          </div>
        </section>

        <section className="content-section compact-section">
          <div className="section-heading"><div><h2>Dịch vụ Email thông báo</h2><p>Cấu hình gửi thư tự động.</p></div></div>
          <div className="service-list">
            <div>
              <span><Bell size={18} /><strong>Máy chủ SMTP</strong></span>
              <span className="service-actions">
                <StatusPill label={dashboard?.services?.email === 'ENABLED' ? 'Đã bật' : 'Chưa bật'} tone={dashboard?.services?.email === 'ENABLED' ? 'success' : 'warning'} />
                <button
                  className="text-button"
                  disabled={dashboard?.services?.email !== 'ENABLED'}
                  title={dashboard?.services?.email === 'ENABLED' ? 'Gửi thư kiểm tra kết nối SMTP' : 'Dịch vụ SMTP hiện đang tắt'}
                  onClick={() => setTestEmailOpen(true)}
                >
                  <Send size={14} /> Gửi thử
                </button>
              </span>
            </div>
          </div>
        </section>
      </div>

      <section id="users" className="content-section" aria-labelledby="users-title">
        <div className="section-heading">
          <div><h2 id="users-title">Quản trị tài khoản &amp; Phân quyền</h2><p>Cấp tài khoản mới, phân vai trò và phạm vi phòng ban cho nhân sự.</p></div>
          <div className="heading-actions">
            <span className="filter-button"><Users size={16} />{visibleUsers.length} tài khoản</span>
            <button className="primary-button" onClick={onCreateUser}><Plus size={17} /> Thêm người dùng</button>
          </div>
        </div>
        <div className="table-shell">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Vai trò &amp; Phạm vi</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((target) => {
                  const scopeNames = (target.approverDepartmentIds ?? [])
                    .map((id: string) => departments.find((d) => d.id === id)?.code)
                    .filter(Boolean)
                    .join(', ');
                  const lastLoginLabel = target.lastLoginAt
                    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(target.lastLoginAt))
                    : 'Chưa đăng nhập';
                  return (
                    <tr key={target.id}>
                      <td style={{ whiteSpace: 'normal' }}>
                        <strong>{target.displayName}</strong>
                        <small className="cell-subtitle">{target.email} · {target.departmentName}</small>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>
                        <strong>{target.roles?.join(', ') || '—'}</strong>
                        {scopeNames && <small className="cell-subtitle">Phạm vi: {scopeNames}</small>}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                          <StatusPill
                            label={target.status === 'ACTIVE' ? 'Hoạt động' : target.status === 'LOCKED' ? 'Bị khóa' : 'Vô hiệu hóa'}
                            tone={target.status === 'ACTIVE' ? 'success' : target.status === 'LOCKED' ? 'danger' : 'neutral'}
                          />
                          <small className="cell-subtitle">{lastLoginLabel}</small>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.45rem', justifyContent: 'flex-end' }}>
                          <button
                            className="secondary-button"
                            style={{ padding: '0.32rem 0.65rem', fontSize: '0.82rem', minHeight: '32px' }}
                            disabled={target.id === currentUserId}
                            title={target.id === currentUserId ? 'Không thể tự sửa quyền chính mình' : 'Phân vai trò & phạm vi'}
                            onClick={() => setEditingAccess({
                              id: target.id,
                              displayName: target.displayName,
                              email: target.email,
                              roles: target.roles ?? ['USER'],
                              approverDepartmentIds: target.approverDepartmentIds ?? [],
                            })}
                          >
                            Phân quyền
                          </button>
                          <button
                            className={target.status === 'ACTIVE' ? 'danger-quiet-button' : 'secondary-button'}
                            style={{ padding: '0.32rem 0.65rem', fontSize: '0.82rem', minHeight: '32px' }}
                            disabled={changingUser === target.id || target.id === currentUserId}
                            title={target.id === currentUserId ? 'Không thể vô hiệu hóa chính mình' : ''}
                            onClick={() => void changeStatus(target)}
                          >
                            {changingUser === target.id ? 'Đang lưu…' : target.status === 'ACTIVE' ? 'Vô hiệu hóa' : 'Kích hoạt'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="departments" className="content-section" aria-labelledby="departments-title">
        <div className="section-heading">
          <div><h2 id="departments-title">Danh mục phòng ban</h2><p>Cơ cấu đơn vị trong tổ chức.</p></div>
          <div className="heading-actions">
            <span className="filter-button"><Building2 size={16} />{departments.length} phòng ban</span>
            <button className="primary-button" onClick={() => setCreateDeptOpen(true)}>
              <Plus size={17} /> Thêm phòng ban
            </button>
          </div>
        </div>
        <div className="table-shell">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Mã phòng ban</th>
                  <th>Tên phòng ban</th>
                  <th>Nhân sự</th>
                  <th>Phụ trách duyệt</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((dept) => {
                  const members = users.filter((u) => u.departmentId === dept.id).length;
                  const deptApprovers = users.filter(
                    (u) => u.roles?.includes('APPROVER') && (u.approverDepartmentIds ?? []).includes(dept.id)
                  ).length;
                  return (
                    <tr key={dept.id}>
                      <td><span className="mono-soft">{dept.code}</span></td>
                      <td><strong>{dept.name}</strong></td>
                      <td>{members} người</td>
                      <td>{deptApprovers} người</td>
                      <td><StatusPill label="Hoạt động" tone="success" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {editingAccess && (
        <EditAccessDialog
          target={editingAccess}
          departments={departments}
          onClose={() => setEditingAccess(null)}
          onSuccess={async () => {
            setEditingAccess(null);
            await onReload();
            onNotify('Đã cập nhật vai trò và phạm vi phê duyệt.');
          }}
        />
      )}

      {testEmailOpen && (
        <TestEmailDialog onClose={() => setTestEmailOpen(false)} onSuccess={(email) => { setTestEmailOpen(false); onNotify(`Đã gửi email kiểm tra tới ${email}.`); }} />
      )}
      {createDeptOpen && (
        <CreateDepartmentDialog
          onClose={() => setCreateDeptOpen(false)}
          onSuccess={async (code) => {
            setCreateDeptOpen(false);
            await onReload();
            onNotify(`Đã tạo phòng ban ${code}.`);
          }}
        />
      )}
    </>
  );
}

function CreateDepartmentDialog({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (code: string) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useDialogBehavior(dialogRef, closeRef, onClose);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (code.trim().length < 2 || name.trim().length < 2) {
      setError('Vui lòng nhập mã và tên phòng ban hợp lệ (tối thiểu 2 ký tự).');
      return;
    }
    setBusy(true);
    try {
      const normalizedCode = code.trim().toUpperCase();
      await api.createDepartment({ code: normalizedCode, name: name.trim() });
      await onSuccess(normalizedCode);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tạo phòng ban.');
      setBusy(false);
    }
  };

  return (
    <div className="modal-layer">
      <button className="modal-scrim" onClick={onClose} aria-label="Đóng tạo phòng ban" />
      <section ref={dialogRef} className="decision-dialog" role="dialog" aria-modal="true" aria-labelledby="create-dept-title">
        <header>
          <div>
            <p className="eyebrow">Quản trị tổ chức</p>
            <h2 id="create-dept-title">Thêm phòng ban mới</h2>
            <span>Phòng ban mới có thể dùng ngay khi tạo người dùng hoặc gán phạm vi duyệt.</span>
          </div>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </header>
        <form onSubmit={submit} noValidate style={{ paddingTop: '18px' }}>
          <div className="form-row">
            <label className="form-field">
              <span>Mã phòng ban (VD: OPS) <em>*</em></span>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="OPS" required />
            </label>
            <label className="form-field">
              <span>Tên phòng ban <em>*</em></span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Vận hành hệ thống" required />
            </label>
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <footer>
            <button type="button" className="quiet-button" disabled={busy} onClick={onClose}>Hủy</button>
            <button type="submit" className="primary-button" disabled={busy}>
              <Plus size={16} /> {busy ? 'Đang tạo…' : 'Tạo phòng ban'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
