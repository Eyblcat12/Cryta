export type RoleCode = 'USER' | 'APPROVER' | 'CISO' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  departmentId: string;
  tokenVersion: number;
  roles: RoleCode[];
  approverDepartmentIds: string[];
  mustChangePassword: boolean;
}
