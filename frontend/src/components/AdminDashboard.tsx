import { useRef, useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api';
import type { UserRole } from '../types';
import { EditAccessDialog } from './EditAccessDialog';
import { StatusPill } from './StatusPill';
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
  const inactiveOrLockedUsers = users.filter((user) => user.status !== 'ACTIVE').length;
  const approvers = users.filter((user) => user.roles?.includes('APPROVER')).length;
  const cisos = users.filter((user) => user.roles?.includes('CISO')).length;
  const admins = users.filter((user) => user.roles?.includes('ADMIN')).length;
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [userQuery, setUserQuery] = useState('');
  const needle = (userQuery || searchQuery).trim().toLocaleLowerCase('vi');

  const visibleUsers = users.filter((target) => {
    const matchesDept = departmentFilter === 'ALL' || target.departmentId === departmentFilter;
    const matchesRole = roleFilter === 'ALL' || Boolean(target.roles?.includes(roleFilter));
    const matchesSearch =
      !needle ||
      [target.displayName, target.email, target.departmentName, ...(target.roles ?? [])].some((value) =>
        String(value ?? '').toLocaleLowerCase('vi').includes(needle)
      );
    return matchesDept && matchesRole && matchesSearch;
  });

  const hasUserFilters = departmentFilter !== 'ALL' || roleFilter !== 'ALL' || userQuery.trim() !== '';
  const resetUserFilters = () => {
    setDepartmentFilter('ALL');
    setRoleFilter('ALL');
    setUserQuery('');
  };

  const [changingUser, setChangingUser] = useState('');
  const [editingAccess, setEditingAccess] = useState<{
    id: string;
    displayName: string;
    email: string;
    roles: UserRole[];
    approverDepartmentIds: string[];
  } | null>(null);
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
          <div className="metric-icon"><ShieldAlert size={20} /></div>
          <div><span>Ngừng hoạt động</span><strong>{inactiveOrLockedUsers}</strong></div>
          <span className="metric-caption">Đã khóa hoặc vô hiệu hóa</span>
        </article>
      </section>

      <section className="content-section compact-section">
        <div className="section-heading"><div><h2>Phân bổ vai trò</h2><p>Cơ cấu quyền hạn nhân sự hiện tại trên toàn hệ thống.</p></div></div>
        <div className="policy-summary role-summary-grid">
          <div><span>Nhân viên</span><strong>{users.filter((u) => u.roles?.includes('USER')).length} người</strong></div>
          <div><span>Người phê duyệt</span><strong>{approvers} người</strong></div>
          <div><span>Giám đốc Bảo mật</span><strong>{cisos} người</strong></div>
          <div><span>Quản trị hệ thống</span><strong>{admins} người</strong></div>
        </div>
      </section>

      <section id="users" className="content-section" aria-labelledby="users-title">
        <div className="section-heading">
          <div><h2 id="users-title">Quản trị tài khoản &amp; Phân quyền</h2><p>Cấp tài khoản mới, phân vai trò và phạm vi phòng ban cho nhân sự.</p></div>
          <div className="heading-actions">
            <span className="filter-button"><Users size={16} />{visibleUsers.length} tài khoản</span>
            <button className="primary-button" onClick={onCreateUser}><Plus size={17} /> Thêm người dùng</button>
          </div>
        </div>
        <div className="table-shell">
          <div className="table-toolbar" style={{ flexWrap: 'wrap' }}>
            <div className="filter-tabs" role="group" aria-label="Lọc theo vai trò">
              <button className={roleFilter === 'ALL' ? 'filter-active' : ''} onClick={() => setRoleFilter('ALL')}>
                Tất cả<span>{users.length}</span>
              </button>
              <button className={roleFilter === 'USER' ? 'filter-active' : ''} onClick={() => setRoleFilter('USER')}>
                Nhân viên<span>{users.filter((u) => u.roles?.includes('USER')).length}</span>
              </button>
              <button className={roleFilter === 'APPROVER' ? 'filter-active' : ''} onClick={() => setRoleFilter('APPROVER')}>
                Phê duyệt<span>{approvers}</span>
              </button>
            </div>
            <div className="toolbar-controls">
              <select
                className="filter-select"
                aria-label="Lọc người dùng theo phòng ban"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                <option value="ALL">Tất cả phòng ban</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
              <label className="inline-search" style={{ width: '230px' }}>
                <Search size={16} />
                <span className="sr-only">Tìm người dùng</span>
                <input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Tìm tên, email, phòng ban…"
                />
                {userQuery && (
                  <button type="button" aria-label="Xóa từ khóa tìm người dùng" onClick={() => setUserQuery('')}>
                    <X size={14} />
                  </button>
                )}
              </label>
              {hasUserFilters && (
                <button type="button" className="text-button" onClick={resetUserFilters}>
                  Xóa bộ lọc
                </button>
              )}
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Phòng ban</th>
                  <th>Vai trò &amp; Phạm vi</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((target) => {
                  const deptCode = departments.find((d) => d.id === target.departmentId)?.code;
                  const scopeNames = (target.approverDepartmentIds ?? [])
                    .map((id: string) => departments.find((d) => d.id === id)?.code)
                    .filter(Boolean)
                    .join(', ');
                  const lastLoginLabel = target.lastLoginAt
                    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(target.lastLoginAt))
                    : 'Chưa đăng nhập';
                  return (
                    <tr key={target.id}>
                      <td style={{ whiteSpace: 'normal', maxWidth: '220px' }}>
                        <strong>{target.displayName}</strong>
                        <small className="cell-subtitle">{target.email}</small>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>
                        <strong>{target.departmentName ?? '—'}</strong>
                        {deptCode && <small className="cell-subtitle">{deptCode}</small>}
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>
                        <strong>{target.roles?.join(', ') || '—'}</strong>
                        {scopeNames && <small className="cell-subtitle">Duyệt: {scopeNames}</small>}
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
            {!visibleUsers.length && (
              <div className="empty-state">
                <Search size={22} />
                <strong>Không tìm thấy tài khoản phù hợp</strong>
                <p>Thử đổi phòng ban, vai trò hoặc từ khóa khác.</p>
              </div>
            )}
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
