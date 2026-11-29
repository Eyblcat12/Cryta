export type AssetStatus = 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'REVOKED' | 'SUPERSEDED';
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type AssetFilter = 'ALL' | 'ACTIVE' | 'EXPIRING_SOON' | 'ENDED';

export type KeyUsage = 'SSH_LOGIN' | 'SIGNING' | 'ENCRYPTION' | 'DEVICE_AUTH' | 'TLS_SERVER';

export const KEY_USAGE_OPTIONS: Array<{ value: KeyUsage; label: string; assetTypes: Array<'KEY' | 'CERTIFICATE'> }> = [
  { value: 'SSH_LOGIN', label: 'Đăng nhập máy chủ (SSH_LOGIN)', assetTypes: ['KEY'] },
  { value: 'SIGNING', label: 'Ký API & Dữ liệu / Hóa đơn (SIGNING)', assetTypes: ['KEY', 'CERTIFICATE'] },
  { value: 'ENCRYPTION', label: 'Mã hóa dữ liệu / CSDL (ENCRYPTION)', assetTypes: ['KEY'] },
  { value: 'DEVICE_AUTH', label: 'Xác thực thiết bị / VPN (DEVICE_AUTH)', assetTypes: ['KEY', 'CERTIFICATE'] },
  { value: 'TLS_SERVER', label: 'Bảo mật Web HTTPS (TLS_SERVER)', assetTypes: ['CERTIFICATE'] },
];

export function formatKeyUsage(usage?: string): string {
  if (!usage) return 'Chưa xác định';
  return KEY_USAGE_OPTIONS.find((item) => item.value === usage)?.label ?? usage;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  type: 'KEY' | 'CERTIFICATE';
  status: AssetStatus;
  algorithm: string;
  usage?: string;
  purpose: string;
  validFrom?: string;
  validFromTs?: number;
  expiresAt: string;
  expiresAtTs?: number;
  daysLeft: number;
  provider: string;
  providerReference?: string;
  fingerprint: string;
  serialNumber?: string;
  subjectDn?: string;
  issuerDn?: string;
  ownerName?: string;
  departmentName?: string;
  policyCode?: string;
  policyVersionId?: string;
  version?: number;
}

export interface RequestItem {
  id: string;
  type: 'CREATE' | 'RENEW' | 'REVOKE';
  subject: string;
  status: RequestStatus;
  submittedAt: string;
  approver?: string;
  emergency?: boolean;
  creatorId?: string;
  creatorName?: string;
  departmentName?: string;
  targetAssetCode?: string;
  assetType?: 'KEY' | 'CERTIFICATE';
  usage?: string;
  version?: number;
}

export type UserRole = 'USER' | 'APPROVER' | 'CISO' | 'ADMIN';
export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  departmentId: string;
  departmentName?: string;
  departmentCode?: string;
  roles: UserRole[];
  approverDepartmentIds: string[];
  approverDepartmentNames?: string[];
  mustChangePassword: boolean;
}
