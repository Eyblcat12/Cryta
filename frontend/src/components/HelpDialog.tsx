import React, { useRef } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useDialogBehavior } from './useDialogBehavior';

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogBehavior(dialogRef, closeRef, onClose);

  return (
    <div className="modal-layer">
      <button className="modal-scrim" onClick={onClose} aria-label="Đóng trợ giúp" />
      <section ref={dialogRef} className="decision-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <header>
          <div>
            <p className="eyebrow">Hướng dẫn nhanh</p>
            <h2 id="help-title">Sử dụng Crypta theo vai trò</h2>
            <span>Quy trình quản lý vòng đời khóa mã hóa &amp; chứng thư số.</span>
          </div>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </header>
        <div className="help-content">
          <div>
            <strong>Nhân viên</strong>
            <p>Gửi yêu cầu cấp mới, gia hạn hoặc thu hồi khóa và chứng thư thuộc sở hữu cá nhân.</p>
          </div>
          <div>
            <strong>Người phê duyệt</strong>
            <p>Xem xét các đơn yêu cầu từ nhân viên trong phạm vi phòng ban phụ trách và đưa ra quyết định duyệt hoặc từ chối.</p>
          </div>
          <div>
            <strong>Giám đốc Bảo mật</strong>
            <p>Ban hành chính sách mật mã, giám sát rủi ro toàn công ty, tra cứu nhật ký và thu hồi khẩn cấp khi xảy ra sự cố.</p>
          </div>
          <div>
            <strong>Quản trị hệ thống</strong>
            <p>Quản lý danh mục phòng ban, cấp phát tài khoản người dùng và phân quyền vai trò truy cập.</p>
          </div>
          <div className="inline-alert">
            <ShieldCheck size={18} />
            <div>
              <strong>Hỗ trợ kỹ thuật</strong>
              <p>Liên hệ bộ phận Quản trị hệ thống nếu tài khoản bị khóa hoặc cần điều chỉnh phạm vi truy cập.</p>
            </div>
          </div>
        </div>
        <footer>
          <button className="primary-button" onClick={onClose}>Đã hiểu</button>
        </footer>
      </section>
    </div>
  );
}
