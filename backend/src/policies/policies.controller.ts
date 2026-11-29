import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthUser } from '../common/auth-user';
import { CurrentUser } from '../common/current-user.decorator';
import { UuidLikePipe } from '../common/uuid-like.pipe';
import { DATABASE_POOL } from '../database/database.constants';
import { RealtimeEventsService } from '../events/realtime-events.service';

@ApiTags('Policies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('policies')
export class PoliciesController {
  constructor(
    @Inject(DATABASE_POOL) private readonly pool: Pool,
    @Optional() private readonly events?: RealtimeEventsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách chính sách đang áp dụng' })
  async list(@CurrentUser() user: AuthUser, @Query('includeInactive') includeInactive?: string) {
    const showAll = user.roles.includes('CISO') && includeInactive === 'true';
    const result = await this.pool.query(
      `SELECT pv.id, p.id AS policy_id, p.code, p.name, p.is_active, pv.version, pv.configuration, pv.effective_from 
       FROM policy_versions pv 
       JOIN policies p ON p.id = pv.policy_id 
       ${showAll ? '' : 'WHERE p.is_active = TRUE'}
       ORDER BY p.is_active DESC, p.name, pv.version DESC`
    );
    return result.rows.map((r) => ({
      id: r.id,
      policyId: r.policy_id,
      code: r.code,
      name: r.name,
      isActive: r.is_active,
      version: r.version,
      configuration: r.configuration,
      effectiveFrom: r.effective_from,
    }));
  }

  @Patch(':policyId/status')
  @ApiOperation({ summary: 'Bật hoặc tắt áp dụng chính sách (CISO)' })
  async updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('policyId', UuidLikePipe) policyId: string,
    @Body('isActive') isActive: boolean,
  ) {
    if (!user.roles.includes('CISO')) {
      throw new ForbiddenException({ code: 'CISO_REQUIRED', message: 'Chỉ Giám đốc Bảo mật (CISO) mới có quyền thay đổi trạng thái chính sách.' });
    }
    if (typeof isActive !== 'boolean') {
      throw new BadRequestException({ code: 'INVALID_INPUT', message: 'Trạng thái isActive không hợp lệ.' });
    }
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query<{ code: string; is_active: boolean }>(
        'SELECT code, is_active FROM policies WHERE id = $1 FOR UPDATE',
        [policyId]
      );
      if (!found.rows[0]) {
        throw new NotFoundException({ code: 'POLICY_NOT_FOUND', message: 'Không tìm thấy chính sách.' });
      }
      await client.query('UPDATE policies SET is_active = $2 WHERE id = $1', [policyId, isActive]);
      await client.query(
        `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, outcome, metadata)
         VALUES ($1, 'USER', 'POLICY_STATUS_CHANGED', 'POLICY', $2, 'SUCCESS', $3::jsonb)`,
        [user.id, policyId, JSON.stringify({ code: found.rows[0].code, isActive })]
      );
      await client.query('COMMIT');
      this.events?.publish({ type: 'POLICY_UPDATED' });
      return { policyId, code: found.rows[0].code, isActive };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  @Post()
  @ApiOperation({ summary: 'Tạo chính sách mới (CISO)' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() body: { code: string; name: string; configuration: Record<string, unknown> },
  ) {
    if (!user.roles.includes('CISO')) {
      throw new ForbiddenException({ code: 'CISO_REQUIRED', message: 'Chỉ Giám đốc Bảo mật (CISO) mới có quyền tạo chính sách.' });
    }
    if (!body.code?.trim() || !body.name?.trim()) {
      throw new BadRequestException({ code: 'INVALID_INPUT', message: 'Mã và tên chính sách không được để trống.' });
    }
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const policyId = randomUUID();
      const versionId = randomUUID();
      const code = body.code.trim().toUpperCase();
      const name = body.name.trim();

      const existing = await client.query('SELECT 1 FROM policies WHERE code = $1', [code]);
      if (existing.rowCount) {
        throw new ConflictException({ code: 'POLICY_EXISTS', message: 'Mã chính sách đã tồn tại.' });
      }

      await client.query(
        `INSERT INTO policies (id, code, name, is_active) VALUES ($1, $2, $3, TRUE)`,
        [policyId, code, name]
      );
      await client.query(
        `INSERT INTO policy_versions (id, policy_id, version, configuration, changed_by, effective_from)
         VALUES ($1, $2, 1, $3::jsonb, $4, NOW())`,
        [versionId, policyId, JSON.stringify(body.configuration ?? {}), user.id]
      );
      await client.query(
        `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, outcome, metadata)
         VALUES ($1, 'USER', 'POLICY_CREATED', 'POLICY', $2, 'SUCCESS', $3::jsonb)`,
        [user.id, policyId, JSON.stringify({ code, version: 1 })]
      );
      await client.query('COMMIT');
      this.events?.publish({ type: 'POLICY_UPDATED' });
      return { id: versionId, policyId, code, name, version: 1, configuration: body.configuration };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  @Post(':policyId/versions')
  @ApiOperation({ summary: 'Ban hành phiên bản chính sách mới (CISO)' })
  async createVersion(
    @CurrentUser() user: AuthUser,
    @Param('policyId', UuidLikePipe) policyId: string,
    @Body('configuration') configuration: Record<string, unknown>,
  ) {
    if (!user.roles.includes('CISO')) {
      throw new ForbiddenException({ code: 'CISO_REQUIRED', message: 'Chỉ Giám đốc Bảo mật (CISO) mới có quyền cập nhật chính sách.' });
    }
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const policyRes = await client.query<{ code: string; name: string }>(
        'SELECT code, name FROM policies WHERE id = $1 FOR UPDATE',
        [policyId]
      );
      const policy = policyRes.rows[0];
      if (!policy) {
        throw new NotFoundException({ code: 'POLICY_NOT_FOUND', message: 'Không tìm thấy chính sách.' });
      }

      const latestVerRes = await client.query<{ max_version: number }>(
        'SELECT COALESCE(MAX(version), 0) AS max_version FROM policy_versions WHERE policy_id = $1',
        [policyId]
      );
      const nextVersion = (latestVerRes.rows[0]?.max_version ?? 0) + 1;
      const versionId = randomUUID();

      await client.query(
        `INSERT INTO policy_versions (id, policy_id, version, configuration, changed_by, effective_from)
         VALUES ($1, $2, $3, $4::jsonb, $5, NOW())`,
        [versionId, policyId, nextVersion, JSON.stringify(configuration ?? {}), user.id]
      );

      await client.query(
        `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, outcome, metadata)
         VALUES ($1, 'USER', 'POLICY_VERSION_PUBLISHED', 'POLICY', $2, 'SUCCESS', $3::jsonb)`,
        [user.id, policyId, JSON.stringify({ code: policy.code, version: nextVersion })]
      );

      await client.query('COMMIT');
      this.events?.publish({ type: 'POLICY_UPDATED' });
      return { id: versionId, policyId, code: policy.code, name: policy.name, version: nextVersion, configuration };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}
