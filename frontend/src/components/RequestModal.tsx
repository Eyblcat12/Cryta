import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Plus, RotateCw, ShieldAlert, ShieldCheck, X, XCircle } from 'lucide-react';
import { ApiError } from '../api';
import { getLatestPolicies, isPolicyCompatible, summarizePolicy, type PolicyOption } from '../policyHelpers';
import { KEY_USAGE_OPTIONS, type Asset, type KeyUsage } from '../types';
import { useDialogBehavior } from './useDialogBehavior';

export type RequestType = 'CREATE' | 'RENEW' | 'REVOKE';
export type { PolicyOption };

export function RequestModal({
  assets,
  policies,
  initialType,
  initialAssetId,
  onClose,
  onSuccess,
}: {
  assets: Asset[];
  policies: PolicyOption[];
  initialType: RequestType;
  initialAssetId?: string;
  onClose: () => void;
  onSuccess: (type: RequestType, body: unknown) => Promise<void>;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const [type, setType] = useState<RequestType>(initialType);
  const [assetId, setAssetId] = useState(initialAssetId ?? '');
  const [reason, setReason] = useState('');
  const [policyVersionId, setPolicyVersionId] = useState(policies[0]?.id ?? '');
  const [assetType, setAssetType] = useState<'KEY' | 'CERTIFICATE'>('KEY');
  const [usage, setUsage] = useState<KeyUsage>('SSH_LOGIN');
  const [validityDays, setValidityDays] = useState(365);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const reasonInvalid = submitted && reason.trim().length < 5;
  const assetInvalid = submitted && type !== 'CREATE' && !assetId;
  const selected = assets.find((asset) => asset.id === assetId);

  useDialogBehavior(dialogRef, closeRef, onClose);
  const latestPolicies = getLatestPolicies(policies.filter((policy) => policy.isActive !== false));
  const compatibleUsages = KEY_USAGE_OPTIONS.filter((item) => item.assetTypes.includes(assetType));
  const compatiblePolicies = latestPolicies.filter((policy) => isPolicyCompatible(policy, assetType, usage));

  useEffect(() => {
    if (type === 'CREATE' && !compatibleUsages.some((item) => item.value === usage)) {
      setUsage(assetType === 'CERTIFICATE' ? 'TLS_SERVER' : 'SSH_LOGIN');
    }
  }, [assetType, type]);

  useEffect(() => {
    if (type === 'CREATE' && !compatiblePolicies.some((item) => item.id === policyVersionId)) {
      setPolicyVersionId(compatiblePolicies[0]?.id ?? '');
    }
  }, [assetType, usage, type, policies]);

  const activePolicy = compatiblePolicies.find((item) => item.id === policyVersionId) ?? compatiblePolicies[0];
  const maxPolicyDays = Number(activePolicy?.configuration?.maximum_validity_days ?? 365);

  useEffect(() => {
    if (type === 'CREATE' && activePolicy) {
      setValidityDays(Number(activePolicy.configuration?.maximum_validity_days ?? 365));
    }
  }, [activePolicy?.id, type]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (reason.trim().length < 5 || (type !== 'CREATE' && !assetId)) return;
    if (type === 'REVOKE' && !confirmRevoke) {
      setConfirmRevoke(true);
      return;
    }
    const effectivePolicyVersionId = type === 'CREATE' ? (activePolicy?.id ?? policyVersionId) : selected?.policyVersionId;
    if (!effectivePolicyVersionId) {
      setSubmitError('Không xác định được chính sách hiệu lực cho tài sản.');
      return;
    }
    setBusy(true);
    setSubmitError('');
    try {
      await onSuccess(type, {
        type,
        targetAssetId: type === 'CREATE' ? undefined : assetId,
        policyVersionId: effectivePolicyVersionId,
        reason,
        emergency: type === 'REVOKE',
        parameters: type === 'CREATE' ? { assetType, usage, validityDays: Number(validityDays) || maxPolicyDays } : {},
      });
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'Không thể gửi yêu cầu. Hãy thử lại.');
      setBusy(false);
    }
  };

  return (
    <div className="modal-layer" role="presentation">
      <button className="modal-scrim" onClick={onClose} aria-label="Đóng biểu mẫu" />
      <section ref={dialogRef} className="request-modal" role="dialog" aria-modal="true" aria-labelledby="request-modal-title">
        <header>
          <div>
            <p className="eyebrow">Yêu cầu mới</p>
            <h2 id="request-modal-title">Bạn muốn thực hiện tác vụ nào?</h2>
            <span>Yêu cầu sẽ được chuyển đến người phê duyệt đúng phạm vi.</span>
          </div>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </header>
        <form onSubmit={submit} noValidate>
          {confirmRevoke ? (
            <div className="confirmation-panel" role="alert">
              <span className="confirmation-icon"><ShieldAlert size={24} /></span>
              <div>
                <p className="eyebrow">Xác nhận cuối cùng</p>
                <h3>Thu hồi {selected?.name}</h3>
                <p>Tài sản sẽ ngừng hiệu lực và <strong>không thể chuyển lại trạng thái hoạt động</strong>. Yêu cầu được ưu tiên tới người phê duyệt phòng ban và toàn bộ quyết định sẽ được ghi Audit Log.</p>
              </div>
            </div>
          ) : (
            <>
              <fieldset className="request-types">
                <legend>Loại yêu cầu</legend>
                {([
                  ['CREATE', 'Cấp phát mới', 'Tạo khóa hoặc chứng thư mới', Plus],
                  ['RENEW', 'Gia hạn', 'Thay thế tài sản sắp hết hạn', RotateCw],
                  ['REVOKE', 'Thu hồi', 'Ngừng hiệu lực một tài sản', XCircle],
                ] as const).map(([value, title, description, Icon]) => (
                  <label className={type === value ? 'selected' : ''} key={value}>
                    <input
                      type="radio"
                      name="type"
                      value={value}
                      checked={type === value}
                      onChange={() => { setType(value); setSubmitted(false); setConfirmRevoke(false); if (value === 'CREATE') setAssetId(''); }}
                    />
                    <span className="request-type-icon"><Icon size={19} /></span>
                    <span><strong>{title}</strong><small>{description}</small></span>
                    <span className="radio-mark"><Check size={13} /></span>
                  </label>
                ))}
              </fieldset>
              {type !== 'CREATE' && (
                <label className={`form-field ${assetInvalid ? 'field-error' : ''}`}>
                  <span>Tài sản <em>*</em></span>
                  <select value={assetId} onChange={(event) => setAssetId(event.target.value)} required aria-invalid={assetInvalid} aria-describedby="asset-help">
                    <option value="" disabled>Chọn tài sản của bạn</option>
                    {assets.filter((asset) => asset.status === 'ACTIVE' || asset.status === 'EXPIRING_SOON').map((asset) => (
                      <option value={asset.id} key={asset.id}>{asset.code} · {asset.name}</option>
                    ))}
                  </select>
                  <small id="asset-help">{assetInvalid ? 'Hãy chọn tài sản cần xử lý.' : 'Chỉ tài sản đang hoạt động hoặc sắp hết hạn được phép chọn.'}</small>
                </label>
              )}
              {type === 'CREATE' && (
                <>
                  <div className="form-row">
                    <label className="form-field">
                      <span>Loại tài sản <em>*</em></span>
                      <select
                        value={assetType}
                        onChange={(e) => {
                          const nextType = e.target.value as 'KEY' | 'CERTIFICATE';
                          setAssetType(nextType);
                          if (nextType === 'CERTIFICATE' && usage === 'SSH_LOGIN') setUsage('TLS_SERVER');
                          if (nextType === 'KEY' && usage === 'TLS_SERVER') setUsage('SSH_LOGIN');
                        }}
                      >
                        <option value="KEY">Khóa mã hóa</option>
                        <option value="CERTIFICATE">Chứng thư số</option>
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Mục đích sử dụng kỹ thuật <em>*</em></span>
                      <select value={usage} onChange={(e) => setUsage(e.target.value as KeyUsage)}>
                        {compatibleUsages.map((item) => (
                          <option value={item.value} key={item.value}>{item.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {compatiblePolicies.length > 1 ? (
                    <div className="form-row">
                      <label className="form-field">
                        <span>Tiêu chuẩn phù hợp <em>*</em></span>
                        <select value={activePolicy?.id ?? ''} onChange={(e) => setPolicyVersionId(e.target.value)}>
                          {compatiblePolicies.map((policy) => (
                            <option value={policy.id} key={policy.id}>{policy.name} (v{policy.version})</option>
                          ))}
                        </select>
                        {activePolicy && <small>{summarizePolicy(activePolicy)}</small>}
                      </label>
                      <label className="form-field">
                        <span>Thời hạn sử dụng (ngày) <em>*</em></span>
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={validityDays}
                          onChange={(e) => setValidityDays(Number(e.target.value))}
                        />
                        <small style={validityDays > maxPolicyDays ? { color: 'var(--amber)' } : undefined}>
                          {validityDays > maxPolicyDays
                            ? `Vượt quá giới hạn ${maxPolicyDays} ngày của chuẩn ${activePolicy?.code}.`
                            : `Tối đa ${maxPolicyDays} ngày theo chuẩn đã chọn.`}
                        </small>
                      </label>
                    </div>
                  ) : activePolicy ? (
                    <>
                      <div className="policy-preview" style={{ marginBottom: '14px' }}>
                        <ShieldCheck size={19} />
                        <div>
                          <strong>Tự động áp dụng: {activePolicy.name} (v{activePolicy.version})</strong>
                          <p>{summarizePolicy(activePolicy)}</p>
                        </div>
                      </div>
                      <label className="form-field">
                        <span>Thời hạn sử dụng (ngày) <em>*</em></span>
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={validityDays}
                          onChange={(e) => setValidityDays(Number(e.target.value))}
                        />
                        <small style={validityDays > maxPolicyDays ? { color: 'var(--amber)' } : undefined}>
                          {validityDays > maxPolicyDays
                            ? `Vượt quá giới hạn ${maxPolicyDays} ngày của chuẩn ${activePolicy.code}.`
                            : `Tối đa ${maxPolicyDays} ngày theo chuẩn đang áp dụng.`}
                        </small>
                      </label>
                    </>
                  ) : (
                    <div className="inline-alert inline-alert-danger" style={{ marginBottom: '14px' }}>
                      <ShieldAlert size={19} />
                      <div>
                        <strong>Chưa có chính sách tương thích</strong>
                        <p>Chưa có bộ chuẩn nào hỗ trợ mục đích sử dụng này. Vui lòng liên hệ CISO để ban hành chính sách phù hợp.</p>
                      </div>
                    </div>
                  )}
                </>
              )}
              <label className={`form-field ${reasonInvalid ? 'field-error' : ''}`}>
                <span>Lý do nghiệp vụ <em>*</em></span>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Ví dụ: Cấp khóa SSH cho máy chủ triển khai dự án…"
                  aria-invalid={reasonInvalid}
                  aria-describedby="reason-help"
                />
                <small id="reason-help">{reasonInvalid ? 'Vui lòng nhập lý do để quản lý dễ phê duyệt.' : 'Mô tả ngắn gọn mục đích và phạm vi sử dụng.'}</small>
              </label>
              {type === 'REVOKE' && (
                <div className="inline-alert inline-alert-danger">
                  <ShieldAlert size={19} />
                  <div><strong>Lưu ý khi thu hồi</strong><p>Tài sản sau khi thu hồi sẽ ngừng hiệu lực vĩnh viễn và không thể khôi phục.</p></div>
                </div>
              )}
            </>
          )}
          {submitError && <div className="login-error" role="alert">{submitError}</div>}
          <footer>
            {confirmRevoke ? (
              <>
                <button type="button" className="quiet-button" disabled={busy} onClick={() => setConfirmRevoke(false)}>Quay lại kiểm tra</button>
                <button type="submit" disabled={busy} className="danger-button">{busy ? 'Đang gửi…' : 'Xác nhận thu hồi'} <ShieldAlert size={17} /></button>
              </>
            ) : (
              <>
                <button type="button" className="quiet-button" disabled={busy} onClick={onClose}>Hủy</button>
                <button type="submit" disabled={busy} className={type === 'REVOKE' ? 'danger-button' : 'primary-button'}>
                  {busy ? 'Đang gửi…' : type === 'REVOKE' ? 'Tiếp tục thu hồi' : 'Gửi yêu cầu'} <ArrowRight size={17} />
                </button>
              </>
            )}
          </footer>
        </form>
      </section>
    </div>
  );
}
