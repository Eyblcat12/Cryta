import { ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AssetsService } from '../src/assets/assets.service';
import { AuditController } from '../src/audit/audit.controller';
import type { AuthUser } from '../src/common/auth-user';
import { DashboardService } from '../src/dashboard/dashboard.service';
import { NotificationsController } from '../src/notifications/notifications.controller';
import { PoliciesController } from '../src/policies/policies.controller';
import { UsersService } from '../src/users/users.service';

const makeUser = (roles: AuthUser['roles']): AuthUser => ({
  id: '00000000-0000-0000-0000-000000000001',
  email: 'actor@congty.com',
  displayName: 'Actor',
  departmentId: '00000000-0000-0000-0000-000000000010',
  tokenVersion: 1,
  roles,
  approverDepartmentIds: roles.includes('APPROVER') ? ['00000000-0000-0000-0000-000000000010'] : [],
  mustChangePassword: false,
});

const dummyPool = { query: async () => ({ rows: [], rowCount: 0 }), connect: async () => { throw new Error('DB should not be called'); } } as any;

describe('4-role separation & SoD enforcement', () => {
  const policies = new PoliciesController(dummyPool);
  const audit = new AuditController(dummyPool);
  const assets = new AssetsService(dummyPool, {} as any, {} as any);
  const users = new UsersService(dummyPool);
  const notifications = new NotificationsController({ stats: async () => ({}) } as any, { sendTest: async () => ({}) } as any);

  it('blocks ADMIN, APPROVER, and USER from creating or updating policies (CISO only)', async () => {
    for (const role of ['USER', 'APPROVER', 'ADMIN'] as const) {
      await expect(policies.create(makeUser([role]), { code: 'TEST', name: 'Test', configuration: {} }))
        .rejects.toBeInstanceOf(ForbiddenException);
      await expect(policies.createVersion(makeUser([role]), '00000000-0000-0000-0000-000000000020', {}))
        .rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('blocks ADMIN, APPROVER, and USER from emergency revoking assets (CISO only)', async () => {
    for (const role of ['USER', 'APPROVER', 'ADMIN'] as const) {
      await expect(assets.emergencyRevoke(makeUser([role]), '00000000-0000-0000-0000-000000000030', 'compromised'))
        .rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('blocks ADMIN, APPROVER, and USER from reading audit logs (CISO only)', async () => {
    for (const role of ['USER', 'APPROVER', 'ADMIN'] as const) {
      await expect(audit.list(makeUser([role])))
        .rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('blocks CISO, APPROVER, and USER from managing users or checking SMTP (ADMIN only)', async () => {
    for (const role of ['USER', 'APPROVER', 'CISO'] as const) {
      await expect(users.list(makeUser([role]))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(users.reference(makeUser([role]))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(users.create(makeUser([role]), {
        email: 'new@congty.com', displayName: 'New', departmentId: '00000000-0000-0000-0000-000000000010',
        temporaryPassword: 'Password@123', roles: ['USER'], approverDepartmentIds: [],
      })).rejects.toBeInstanceOf(ForbiddenException);
      await expect(notifications.status(makeUser([role]))).rejects.toBeInstanceOf(ForbiddenException);
      await expect(notifications.test(makeUser([role]), { email: 'a@b.com' })).rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('blocks combining privileged roles (ADMIN+CISO, ADMIN+APPROVER, CISO+APPROVER)', async () => {
    const admin = makeUser(['ADMIN']);
    for (const combo of [['ADMIN', 'CISO'], ['ADMIN', 'APPROVER'], ['CISO', 'APPROVER']] as Array<Array<'USER' | 'APPROVER' | 'CISO' | 'ADMIN'>>) {
      await expect(users.create(admin, {
        email: 'conflict@congty.com', displayName: 'Conflict', departmentId: '00000000-0000-0000-0000-000000000010',
        temporaryPassword: 'Password@123', roles: combo, approverDepartmentIds: [],
      })).rejects.toBeInstanceOf(ConflictException);
      await expect(users.access(admin, '00000000-0000-0000-0000-000000000099', {
        roles: combo, approverDepartmentIds: [],
      })).rejects.toBeInstanceOf(ConflictException);
    }
  });

  it('blocks ADMIN from removing their own ADMIN role or disabling themselves', async () => {
    const admin = makeUser(['ADMIN']);
    await expect(users.status(admin, admin.id, { status: 'INACTIVE' })).rejects.toBeInstanceOf(ConflictException);
    await expect(users.access(admin, admin.id, { roles: ['USER'], approverDepartmentIds: [] })).rejects.toBeInstanceOf(ConflictException);
  });

  it('routes dashboard queries separately for CISO and ADMIN', async () => {
    const calls: string[] = [];
    const mockPool = {
      query: async (sql: string) => {
        calls.push(sql);
        return { rows: [{}] };
      },
    } as any;
    const dashboard = new DashboardService(mockPool);

    const cisoRes = await dashboard.get(makeUser(['CISO']));
    expect(cisoRes.role).toBe('CISO');
    expect(calls.some((s) => s.includes('active_policies'))).toBe(true);

    calls.length = 0;
    const adminRes = await dashboard.get(makeUser(['ADMIN']));
    expect(adminRes.role).toBe('ADMIN');
    expect(calls.some((s) => s.includes('total_users'))).toBe(true);
    expect(calls.some((s) => s.includes('total_assets'))).toBe(false);
  });
});
