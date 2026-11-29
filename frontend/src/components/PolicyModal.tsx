import React, { useEffect, useRef, useState } from 'react';
import { Settings, X } from 'lucide-react';
import { api, ApiError } from '../api';
import { getLatestPolicies, getPolicyUsages, type PolicyOption } from '../policyHelpers';
import { KEY_USAGE_OPTIONS, type KeyUsage } from '../types';
import { useDialogBehavior } from './useDialogBehavior';

function defaultUsagesForAlgorithm(algorithm: string): KeyUsage[] {
  if (algorithm === 'AES') return ['ENCRYPTION'];
  if (algorithm === 'ECDSA' || algorithm === 'ED25519') return ['SSH_LOGIN', 'SIGNING', 'DEVICE_AUTH'];
  return ['SSH_LOGIN', 'SIGNING', 'ENCRYPTION', 'DEVICE_AUTH'];
}

function inferAssetTypes(usages: KeyUsage[], isTlsProfile: boolean): Array<'KEY' | 'CERTIFICATE'> {
  if (isTlsProfile) return ['CERTIFICATE'];
  const assetSet = new Set<'KEY' | 'CERTIFICATE'>();
  for (const usage of usages) {
    const opt = KEY_USAGE_OPTIONS.find((item) => item.value === usage);
    opt?.assetTypes.forEach((assetType) => assetSet.add(assetType));
  }
  return assetSet.size ? Array.from(assetSet) : ['KEY'];
}

export function PolicyModal({
  existingPolicies,
  initialMode = 'NEW_POLICY',
  initialPolicyId,
  onClose,
  onSuccess,
}: {
  existingPolicies: PolicyOption[];
  initialMode?: 'NEW_POLICY' | 'NEW_VERSION';
  initialPolicyId?: string;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const latestPolicies = getLatestPolicies(existingPolicies);
  const initialSelectedId = initialPolicyId || (latestPolicies[0]?.policyId ?? latestPolicies[0]?.id ?? '');

  const [mode, setMode] = useState<'NEW_POLICY' | 'NEW_VERSION'>(initialMode);
  const [selectedPolicyId, setSelectedPolicyId] = useState(initialSelectedId);
  const [policyKind, setPolicyKind] = useState<'KEY_ALGO' | 'TLS_PROFILE'>('KEY_ALGO');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [algorithm, setAlgorithm] = useState('RSA');
  const [minKeySize, setMinKeySize] = useState(2048);
  const [curve, setCurve] = useState('P-256');
  const [maxValidityDays, setMaxValidityDays] = useState(365);
  const [allowedUsages, setAllowedUsages] = useState<KeyUsage[]>(defaultUsagesForAlgorithm('RSA'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useDialogBehavior(dialogRef, closeRef, onClose);

  const selectedPolicy = latestPolicies.find((p) => (p.policyId ?? p.id) === selectedPolicyId);

  const hydrateFromPolicy = (policy?: PolicyOption) => {
    if (!policy) return;
    const cfg = policy.configuration ?? {};
    const isTls = Boolean(cfg.certificate_profile);
    setPolicyKind(isTls ? 'TLS_PROFILE' : 'KEY_ALGO');
    setAlgorithm(String(cfg.algorithm ?? 'RSA'));
    setMinKeySize(Number(cfg.minimum_key_size ?? 2048));
    setCurve(String(cfg.curve ?? 'P-256'));
    setMaxValidityDays(Number(cfg.maximum_validity_days ?? 365));
    setAllowedUsages(getPolicyUsages(policy));
  };

  useEffect(() => {
    if (mode === 'NEW_VERSION' && selectedPolicy) {
      hydrateFromPolicy(selectedPolicy);
    }
  }, [mode, selectedPolicy?.id]);

  const selectableUsageOptions = KEY_USAGE_OPTIONS.filter((opt) =>
    policyKind === 'TLS_PROFILE' ? opt.value === 'TLS_SERVER' : opt.value !== 'TLS_SERVER',
  );

  const toggleUsage = (usage: KeyUsage) => {
    setAllowedUsages((prev) =>
      prev.includes(usage) ? prev.filter((item) => item !== usage) : [...prev, usage],
    );
  };

  const switchMode = (nextMode: 'NEW_POLICY' | 'NEW_VERSION') => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'NEW_POLICY') {
      setPolicyKind('KEY_ALGO');
      setAlgorithm('RSA');
      setMinKeySize(2048);
      setCurve('P-256');
      setMaxValidityDays(365);
      setAllowedUsages(defaultUsagesForAlgorithm('RSA'));
    } else if (selectedPolicy) {
      hydrateFromPolicy(selectedPolicy);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!allowedUsages.length) {
      setError('Vui lòng chọn ít nhất 1 mục đích áp dụng cho chính sách.');
      return;
    }

    setBusy(true);
    try {
      const isTls = policyKind === 'TLS_PROFILE';
      const configuration: Record<string, unknown> = {
        maximum_validity_days: Number(maxValidityDays),
        warning_days: [30, 7, 1],
        allowed_asset_types: inferAssetTypes(allowedUsages, isTls),
        allowed_usages: allowedUsages,
      };
      if (isTls) {
        configuration.certificate_profile = 'TLS_SERVER';
      } else {
        configuration.algorithm = algorithm;
        if (algorithm === 'ECDSA') configuration.curve = curve;
        else if (algorithm !== 'ED25519') configuration.minimum_key_size = Number(minKeySize);
      }

      if (mode === 'NEW_POLICY') {
        if (!code.trim() || !name.trim()) {
          setError('Vui lòng nhập mã và tên chính sách.');
          setBusy(false);
          return;
        }
        await api.createPolicy({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          configuration,
        });
      } else {
        if (!selectedPolicyId) {
          setError('Vui lòng chọn chính sách cần nâng cấp phiên bản.');
          setBusy(false);
          return;
        }
        await api.createPolicyVersion(selectedPolicyId, configuration);
      }
      await onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể lưu chính sách.');
      setBusy(false);
    }
  };

  return (
    <div className="modal-layer">
      <button className="modal-scrim" onClick={onClose} aria-label="Đóng modal chính sách" />
      <section ref={dialogRef} className="request-modal" role="dialog" aria-modal="true" aria-labelledby="policy-modal-title">
        <header>
          <div>
            <p className="eyebrow">Quản trị chính sách mật mã</p>
            <h2 id="policy-modal-title">{mode === 'NEW_POLICY' ? 'Ban hành chính sách mới' : 'Nâng cấp phiên bản chính sách'}</h2>
            <span>Chính sách chỉ hiển thị cho các mục đích sử dụng được cấp phép bên dưới.</span>
          </div>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </header>
        <form onSubmit={submit} noValidate>
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
            <button
              type="button"
              className={mode === 'NEW_POLICY' ? 'primary-button' : 'quiet-button'}
              onClick={() => switchMode('NEW_POLICY')}
            >
              Tạo chính sách mới
            </button>
            <button
              type="button"
              className={mode === 'NEW_VERSION' ? 'primary-button' : 'quiet-button'}
              onClick={() => switchMode('NEW_VERSION')}
              disabled={!existingPolicies.length}
            >
              Nâng cấp phiên bản
            </button>
          </div>

          {mode === 'NEW_POLICY' ? (
            <div className="form-row">
              <label className="form-field">
                <span>Mã chính sách (VD: ED25519_SSH) <em>*</em></span>
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="RSA_STRICT" required />
              </label>
              <label className="form-field">
                <span>Tên chính sách <em>*</em></span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tiêu chuẩn RSA bảo mật cao" required />
              </label>
            </div>
          ) : (
            <label className="form-field">
              <span>Chọn chính sách cần nâng cấp <em>*</em></span>
              <select value={selectedPolicyId} onChange={(e) => setSelectedPolicyId(e.target.value)}>
                {latestPolicies.map((p) => (
                  <option key={p.id} value={p.policyId ?? p.id}>
                    {p.name} ({p.code}) — hiện tại: v{p.version}
                  </option>
                ))}
              </select>
              {selectedPolicy && (
                <small>Phiên bản tiếp theo sẽ tự động là v{selectedPolicy.version + 1}. Thông số hiện tại đã được nạp sẵn.</small>
              )}
            </label>
          )}

          <div className="form-row">
            <label className="form-field">
              <span>Loại quy chuẩn</span>
              <select
                value={policyKind}
                onChange={(e) => {
                  const nextKind = e.target.value as 'KEY_ALGO' | 'TLS_PROFILE';
                  setPolicyKind(nextKind);
                  setAllowedUsages(nextKind === 'TLS_PROFILE' ? ['TLS_SERVER'] : defaultUsagesForAlgorithm(algorithm));
                }}
              >
                <option value="KEY_ALGO">Khóa / Thuật toán mật mã</option>
                <option value="TLS_PROFILE">Chứng thư Web HTTPS (TLS_SERVER)</option>
              </select>
            </label>
            <label className="form-field">
              <span>Thời hạn tối đa (ngày)</span>
              <input
                type="number"
                value={maxValidityDays}
                onChange={(e) => setMaxValidityDays(Number(e.target.value))}
                min={30}
                max={3650}
                required
              />
            </label>
          </div>

          {policyKind === 'KEY_ALGO' && (
            <div className="form-row">
              <label className="form-field">
                <span>Thuật toán</span>
                <select
                  value={algorithm}
                  onChange={(e) => {
                    const nextAlgo = e.target.value;
                    setAlgorithm(nextAlgo);
                    if (mode === 'NEW_POLICY') setAllowedUsages(defaultUsagesForAlgorithm(nextAlgo));
                  }}
                >
                  <option value="RSA">RSA</option>
                  <option value="ECDSA">ECDSA</option>
                  <option value="ED25519">ED25519</option>
                  <option value="AES">AES</option>
                </select>
              </label>
              {algorithm === 'ECDSA' ? (
                <label className="form-field">
                  <span>Đường cong Elliptic (Curve)</span>
                  <select value={curve} onChange={(e) => setCurve(e.target.value)}>
                    <option value="P-256">P-256 (Khuyên dùng)</option>
                    <option value="P-384">P-384 (Bảo mật cao)</option>
                  </select>
                </label>
              ) : algorithm === 'ED25519' ? (
                <div className="form-field">
                  <span>Độ dài khóa</span>
                  <input value="256 bit (Cố định chuẩn Ed25519)" readOnly />
                </div>
              ) : (
                <label className="form-field">
                  <span>Độ dài khóa tối thiểu (bit)</span>
                  <select value={minKeySize} onChange={(e) => setMinKeySize(Number(e.target.value))}>
                    <option value={1024}>1024 bit (Cảnh báo cũ)</option>
                    <option value={2048}>2048 bit (Khuyên dùng)</option>
                    <option value={3072}>3072 bit (Bảo mật cao)</option>
                    <option value={4096}>4096 bit (Tối đa)</option>
                  </select>
                </label>
              )}
            </div>
          )}

          <div className="form-field">
            <span>Mục đích sử dụng được phép áp dụng <em>*</em></span>
            <div className="policy-usage-grid">
              {selectableUsageOptions.map((opt) => (
                <label key={opt.value} className={`policy-usage-chip ${allowedUsages.includes(opt.value) ? 'selected' : ''}`}>
                  <input
                    type="checkbox"
                    checked={allowedUsages.includes(opt.value)}
                    onChange={() => toggleUsage(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <small>Chỉ người dùng chọn đúng mục đích được tích mới thấy chính sách này.</small>
          </div>

          {error && <div className="login-error" role="alert">{error}</div>}

          <footer>
            <button type="button" className="quiet-button" disabled={busy} onClick={onClose}>Hủy</button>
            <button type="submit" className="primary-button" disabled={busy}>
              <Settings size={16} />
              {busy ? 'Đang lưu…' : mode === 'NEW_POLICY' ? 'Tạo chính sách' : 'Ban hành phiên bản mới'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
