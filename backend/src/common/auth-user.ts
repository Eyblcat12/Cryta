export type RoleCode = 'USER' | 'APPROVER' | 'CISO' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  departmentId: string;
  departmentName?: string;
  departmentCode?: string;
  tokenVersion: number;
  roles: RoleCode[];
  approverDepartmentIds: string[];
  approverDepartmentNames?: string[];
  mustChangePassword: boolean;
}
