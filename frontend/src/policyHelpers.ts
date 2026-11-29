import { KEY_USAGE_OPTIONS, type KeyUsage } from './types';

export type PolicyOption = {
  id: string;
  policyId?: string;
  code: string;
  name: string;
  isActive?: boolean;
  version: number;
  configuration: Record<string, unknown>;
};

export const USAGE_SHORT_LABELS: Record<KeyUsage, string> = {
  SSH_LOGIN: 'SSH',
  SIGNING: 'Ký số',
  ENCRYPTION: 'Mã hóa',
  DEVICE_AUTH: 'Thiết bị / VPN',
  TLS_SERVER: 'Web HTTPS (TLS)',
};

export function getLatestPolicies(policies: PolicyOption[]): PolicyOption[] {
  const latestByCode = new Map<string, PolicyOption>();
  for (const item of policies) {
    const prev = latestByCode.get(item.code);
    if (!prev || item.version > prev.version) latestByCode.set(item.code, item);
  }
  return Array.from(latestByCode.values());
}

export function getPolicyUsages(policy: PolicyOption): KeyUsage[] {
  const cfg = policy.configuration ?? {};
  if (Array.isArray(cfg.allowed_usages) && cfg.allowed_usages.length > 0) {
    return cfg.allowed_usages
      .map((item) => String(item).trim().toUpperCase() as KeyUsage)
      .filter((item) => KEY_USAGE_OPTIONS.some((opt) => opt.value === item));
  }
  if (cfg.certificate_profile) return ['TLS_SERVER'];
  return ['SSH_LOGIN', 'SIGNING', 'ENCRYPTION', 'DEVICE_AUTH'];
}

export function formatPolicyUsages(policy: PolicyOption): string {
  return getPolicyUsages(policy)
    .map((usage) => USAGE_SHORT_LABELS[usage] ?? usage)
    .join(', ');
}

export function isPolicyCompatible(policy: PolicyOption, assetType: 'KEY' | 'CERTIFICATE', usage: KeyUsage): boolean {
  const cfg = policy.configuration ?? {};
  if (cfg.certificate_profile && assetType !== 'CERTIFICATE') return false;
  if (Array.isArray(cfg.allowed_asset_types) && cfg.allowed_asset_types.length > 0) {
    const allowedAssets = cfg.allowed_asset_types.map((item) => String(item).trim().toUpperCase());
    if (!allowedAssets.includes(assetType)) return false;
  }
  if (Array.isArray(cfg.allowed_usages) && cfg.allowed_usages.length > 0) {
    const allowedUsages = cfg.allowed_usages.map((item) => String(item).trim().toUpperCase());
    return allowedUsages.includes(usage);
  }
  if (assetType === 'CERTIFICATE' && usage === 'TLS_SERVER') {
    return Boolean(cfg.certificate_profile);
  }
  return !cfg.certificate_profile;
}

export function summarizePolicySpec(policy: PolicyOption): string {
  const cfg = policy.configuration ?? {};
  const parts: string[] = [];
  if (cfg.certificate_profile) parts.push(`Profile ${String(cfg.certificate_profile)}`);
  if (cfg.algorithm) parts.push(String(cfg.algorithm));
  if (cfg.minimum_key_size) parts.push(`≥ ${Number(cfg.minimum_key_size)} bit`);
  if (cfg.curve) parts.push(String(cfg.curve));
  return parts.join(' · ') || 'Chuẩn chung';
}

export function summarizePolicy(policy?: PolicyOption): string {
  if (!policy) return '';
  const cfg = policy.configuration ?? {};
  const parts: string[] = [];
  if (cfg.algorithm) parts.push(`Thuật toán ${String(cfg.algorithm)}`);
  if (cfg.minimum_key_size) parts.push(`Tối thiểu ${Number(cfg.minimum_key_size)} bit`);
  if (cfg.curve) parts.push(`Curve ${String(cfg.curve)}`);
  if (cfg.certificate_profile) parts.push(`Profile ${String(cfg.certificate_profile)}`);
  if (cfg.maximum_validity_days) parts.push(`Hạn tối đa ${Number(cfg.maximum_validity_days)} ngày`);
  return parts.join(' · ');
}
