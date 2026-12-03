export type RoleCode = 'USER' | 'APPROVER' | 'CISO' | 'ADMIN';

export interface AuthUser {
  accountActionsEnabled?: boolean;
  mfaRequired?: boolean;
  mfaEnrolled?: boolean;
  signInMethod?: 'SSO';
  id: string;
  email: string;
  displayName: string;
  departmentId: string;
  departmentName?: string;
  tokenVersion: number;
  roles: RoleCode[];
  approverDepartmentIds: string[];
  mustChangePassword: boolean;
}
