import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api, ApiError } from '../api';
import type { UserRole } from '../types';
import { useDialogBehavior } from './useDialogBehavior';

export function EditAccessDialog({
  target,
  departments,
  onClose,
  onSuccess,
}: {
  target: { id: string; displayName: string; email: string; roles: UserRole[]; approverDepartmentIds: string[] };
  departments: Array<{ id: string; code: string; name: string }>;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [role, setRole] = useState<UserRole>(target.roles[0] ?? 'USER');
  const [scopes, setScopes] = useState<string[]>(target.approverDepartmentIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useDialogBehavior(dialogRef, closeRef, onClose);

  const toggleScope = (id: string) =>
    setScopes((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (role === 'APPROVER' && !scopes.length) {
      setError('Approver phải được gán ít nhất một phạm vi phòng ban.');
      return;
    }
    setBusy(true);
    try {
      await api.updateUserAccess(target.id, {
        roles: [role],
        approverDepartmentIds: role === 'APPROVER' ? scopes : [],
      });
      await onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể cập nhật phân quyền.');
      setBusy(false);
    }
  };

  return (
    <div className="modal-layer">
      <button className="modal-scrim" onClick={onClose} aria-label="Đóng hộp thoại phân quyền" />
      <section ref={dialogRef} className="request-modal" role="dialog" aria-modal="true" aria-labelledby="edit-access-title">
        <header>
          <div>
            <p className="eyebrow">Phân tách nhiệm vụ (SoD)</p>
            <h2 id="edit-access-title">Phân quyền: {target.displayName}</h2>
            <span>{target.email} · Thay đổi vai trò sẽ làm mới phiên đăng nhập.</span>
          </div>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </header>
        <form onSubmit={submit} noValidate>
          <label className="form-field">
            <span>Vai trò chính <em>*</em></span>
            <select value={role} onChange={(event) => { setRole(event.target.value as UserRole); if (event.target.value !== 'APPROVER') setScopes([]); }}>
              <option value="USER">Nhân viên (Requester)</option>
              <option value="APPROVER">Người phê duyệt (Approver)</option>
              <option value="CISO">Giám đốc Bảo mật (CISO)</option>
              <option value="ADMIN">Quản trị hệ thống (System Admin)</option>
            </select>
          </label>
          {role === 'APPROVER' && (
            <fieldset className="scope-options">
              <legend>Phạm vi phòng ban được duyệt <em>*</em></legend>
              {departments.map((item) => (
                <label key={item.id}>
                  <input type="checkbox" checked={scopes.includes(item.id)} onChange={() => toggleScope(item.id)} />
                  <span>{item.name} ({item.code})</span>
                </label>
              ))}
            </fieldset>
          )}
          {error && <div className="login-error" role="alert">{error}</div>}
          <footer>
            <button type="button" className="quiet-button" disabled={busy} onClick={onClose}>Hủy</button>
            <button className="primary-button" disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu phân quyền'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
