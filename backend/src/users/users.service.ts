import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { AuthUser } from '../common/auth-user';
import { DATABASE_POOL } from '../database/database.constants';
import type { CreateDepartmentDto, CreateUserDto, UpdateUserAccessDto, UpdateUserStatusDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async list(admin: AuthUser) {
    this.assertAdmin(admin);
    const result = await this.pool.query(`
      SELECT u.id, u.email, u.display_name, u.status, u.last_login_at, u.created_at,
             d.id department_id, d.name department_name,
             COALESCE(array_agg(DISTINCT r.code) FILTER (WHERE r.code IS NOT NULL), '{}') roles,
             COALESCE(array_agg(DISTINCT s.department_id::text) FILTER (WHERE s.department_id IS NOT NULL), '{}') scopes
      FROM users u
      JOIN departments d ON d.id = u.department_id
      LEFT JOIN user_roles ur ON ur.user_id = u.id
      LEFT JOIN roles r ON r.id = ur.role_id
      LEFT JOIN approver_scopes s ON s.user_id = u.id
      GROUP BY u.id, d.id
      ORDER BY u.display_name
    `);
    return result.rows.map((r) => ({
      id: r.id,
      email: r.email,
      displayName: r.display_name,
      status: r.status,
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
      departmentId: r.department_id,
      departmentName: r.department_name,
      roles: r.roles,
      approverDepartmentIds: r.scopes,
    }));
  }

  async reference(admin: AuthUser) {
    this.assertAdmin(admin);
    const [d, r] = await Promise.all([
      this.pool.query(`SELECT id, code, name FROM departments WHERE is_active = TRUE ORDER BY name`),
      this.pool.query(`SELECT code, name FROM roles ORDER BY name`),
    ]);
    return { departments: d.rows, roles: r.rows };
  }

  async create(admin: AuthUser, dto: CreateUserDto) {
    this.assertAdmin(admin);
    this.assertNoRoleConflict(dto.roles);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const id = randomUUID();
      await client.query(
        `INSERT INTO users(id, department_id, email, password_hash, display_name, status, must_change_password)
         VALUES($1, $2, LOWER($3), $4, $5, 'ACTIVE', TRUE)`,
        [id, dto.departmentId, dto.email.trim(), await hash(dto.temporaryPassword, 12), dto.displayName.trim()],
      );
      await this.replaceAccess(client, id, dto.roles, dto.approverDepartmentIds, admin.id);
      await this.audit(client, admin.id, 'USER_CREATED', id, { roles: dto.roles });
      await client.query('COMMIT');
      return { id, email: dto.email.toLowerCase(), displayName: dto.displayName, status: 'ACTIVE', roles: dto.roles, mustChangePassword: true };
    } catch (e: any) {
      await client.query('ROLLBACK');
      if (e?.code === '23505') throw new ConflictException({ code: 'EMAIL_EXISTS', message: 'Email đã được sử dụng.' });
      throw e;
    } finally {
      client.release();
    }
  }

  async status(admin: AuthUser, id: string, dto: UpdateUserStatusDto) {
    this.assertAdmin(admin);
    if (admin.id === id && dto.status !== 'ACTIVE') {
      throw new ConflictException({ code: 'CANNOT_DISABLE_SELF', message: 'Bạn không thể vô hiệu hóa tài khoản đang đăng nhập.' });
    }
    const result = await this.pool.query(
      `UPDATE users SET status = $2, token_version = token_version + 1, locked_until = NULL, failed_login_attempts = 0
       WHERE id = $1 RETURNING id, email, display_name, status`,
      [id, dto.status],
    );
    if (!result.rows[0]) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'Không tìm thấy người dùng.' });
    await this.pool.query(`UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = $1`, [id]);
    await this.pool.query(
      `INSERT INTO audit_logs(actor_id, actor_type, action, entity_type, entity_id, outcome, metadata)
       VALUES($1, 'USER', 'USER_STATUS_CHANGED', 'USER', $2::text, 'SUCCESS', $3::jsonb)`,
      [admin.id, id, JSON.stringify({ status: dto.status })],
    );
    return {
      id: result.rows[0].id,
      email: result.rows[0].email,
      displayName: result.rows[0].display_name,
      status: result.rows[0].status,
    };
  }

  async access(admin: AuthUser, id: string, dto: UpdateUserAccessDto) {
    this.assertAdmin(admin);
    this.assertNoRoleConflict(dto.roles);
    if (admin.id === id && !dto.roles.includes('ADMIN')) {
      throw new ConflictException({ code: 'CANNOT_REMOVE_OWN_ADMIN', message: 'Bạn không thể tự gỡ vai trò Quản trị hệ thống của chính mình.' });
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (!(await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [id])).rowCount) {
        throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'Không tìm thấy người dùng.' });
      }
      if (!dto.roles.includes('ADMIN')) {
        const otherAdmins = await client.query<{ cnt: number }>(
          `SELECT COUNT(DISTINCT ur.user_id)::int AS cnt
           FROM user_roles ur
           JOIN roles r ON r.id = ur.role_id
           JOIN users u ON u.id = ur.user_id
           WHERE r.code = 'ADMIN' AND u.status = 'ACTIVE' AND ur.user_id <> $1`,
          [id],
        );
        const wasAdmin = await client.query(
          `SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.code = 'ADMIN'`,
          [id],
        );
        if (wasAdmin.rowCount && (otherAdmins.rows[0]?.cnt ?? 0) === 0) {
          throw new ConflictException({ code: 'LAST_ADMIN_PROTECTED', message: 'Hệ thống phải giữ ít nhất một Quản trị hệ thống (Admin) đang hoạt động.' });
        }
      }
      await client.query('DELETE FROM approver_scopes WHERE user_id = $1', [id]);
      await client.query('DELETE FROM user_roles WHERE user_id = $1', [id]);
      await this.replaceAccess(client, id, dto.roles, dto.approverDepartmentIds, admin.id);
      await client.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [id]);
      await client.query(`UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = $1`, [id]);
      await this.audit(client, admin.id, 'USER_ACCESS_CHANGED', id, { roles: dto.roles, scopes: dto.approverDepartmentIds });
      await client.query('COMMIT');
      return { updated: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  async createDepartment(admin: AuthUser, dto: CreateDepartmentDto) {
    this.assertAdmin(admin);
    const code = dto.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const name = dto.name.trim();
    if (code.length < 2 || name.length < 2) {
      throw new ConflictException({ code: 'INVALID_DEPARTMENT', message: 'Mã và tên phòng ban cần tối thiểu 2 ký tự hợp lệ.' });
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query('SELECT 1 FROM departments WHERE UPPER(code) = $1', [code]);
      if (existing.rowCount) {
        throw new ConflictException({ code: 'DEPARTMENT_EXISTS', message: 'Mã phòng ban đã tồn tại.' });
      }
      const id = randomUUID();
      await client.query(`INSERT INTO departments (id, code, name, is_active) VALUES ($1, $2, $3, TRUE)`, [id, code, name]);
      await client.query(
        `INSERT INTO audit_logs(actor_id, actor_type, action, entity_type, entity_id, outcome, metadata)
         VALUES($1, 'USER', 'DEPARTMENT_CREATED', 'DEPARTMENT', $2::text, 'SUCCESS', $3::jsonb)`,
        [admin.id, id, JSON.stringify({ code, name })],
      );
      await client.query('COMMIT');
      return { id, code, name };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  private assertNoRoleConflict(roles: string[]) {
    const privileged = ['ADMIN', 'CISO', 'APPROVER'].filter((role) => roles.includes(role));
    if (privileged.length > 1) {
      throw new ConflictException({
        code: 'SOD_ROLE_CONFLICT',
        message: 'Vi phạm phân tách nhiệm vụ: Một tài khoản không thể kiêm nhiệm đồng thời nhiều vai trò đặc quyền (ADMIN, CISO, APPROVER).',
      });
    }
  }

  private async replaceAccess(client: PoolClient, userId: string, roles: string[], scopes: string[], adminId: string) {
    await client.query(
      `INSERT INTO user_roles(user_id, role_id, assigned_by) SELECT $1, id, $3 FROM roles WHERE code = ANY($2::text[])`,
      [userId, roles, adminId],
    );
    if (roles.includes('APPROVER') && scopes.length) {
      await client.query(
        `INSERT INTO approver_scopes(user_id, department_id, assigned_by) SELECT $1, UNNEST($2::uuid[]), $3`,
        [userId, scopes, adminId],
      );
    }
  }

  private audit(client: PoolClient, actorId: string, action: string, id: string, metadata: unknown) {
    return client.query(
      `INSERT INTO audit_logs(actor_id, actor_type, action, entity_type, entity_id, outcome, metadata)
       VALUES($1, 'USER', $2, 'USER', $3::text, 'SUCCESS', $4::jsonb)`,
      [actorId, action, id, JSON.stringify(metadata)],
    );
  }

  private assertAdmin(user: AuthUser) {
    if (!user.roles.includes('ADMIN')) {
      throw new ForbiddenException({ code: 'ADMIN_REQUIRED', message: 'Chỉ Quản trị hệ thống (System Admin) được quản trị người dùng.' });
    }
  }
}
