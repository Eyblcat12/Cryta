import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { DATABASE_POOL } from '../database/database.constants';
import { RealtimeEventsService } from '../events/realtime-events.service';
import { NotificationsService } from '../notifications/notifications.service';

type ScannedAsset = { id: string; owner_id: string; department_id: string };

@Injectable()
export class ExpiryScanService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;
  private readonly logger = new Logger(ExpiryScanService.name);

  constructor(
    @Inject(DATABASE_POOL) private readonly pool: Pool,
    private readonly notifications: NotificationsService,
    @Optional() private readonly events?: RealtimeEventsService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.run(), 60 * 60 * 1000);
    void this.run();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run() {
    if (this.running) return;
    this.running = true;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const locked = await client.query(`SELECT pg_try_advisory_xact_lock(20260904) AS locked`);
      if (!locked.rows[0].locked) {
        await client.query('ROLLBACK');
        return;
      }
      const expired = await client.query<ScannedAsset>(
        `UPDATE crypto_assets SET status='EXPIRED',version=version+1 WHERE status IN('ACTIVE','EXPIRING_SOON') AND expires_at<=NOW() RETURNING id,owner_id,department_id`,
      );
      const soon = await client.query<ScannedAsset>(
        `UPDATE crypto_assets SET status='EXPIRING_SOON',version=version+1 WHERE status='ACTIVE' AND expires_at>NOW() AND expires_at<=NOW()+INTERVAL '30 days' RETURNING id,owner_id,department_id`,
      );
      for (const row of expired.rows) {
        await this.notifications.enqueueAsset(client, row.id, 'ASSET_EXPIRED', 'expired');
        await this.audit(client, row.id, 'ASSET_MARKED_EXPIRED');
      }
      for (const row of soon.rows) {
        await this.notifications.enqueueAsset(client, row.id, 'ASSET_EXPIRING', '30-days');
        await this.audit(client, row.id, 'ASSET_MARKED_EXPIRING_SOON');
      }
      await client.query('COMMIT');
      for (const row of [...expired.rows, ...soon.rows]) {
        this.events?.publish({ type: 'ASSET_UPDATED', userId: row.owner_id, departmentId: row.department_id });
      }
      this.logger.log(`Expiry scan: ${soon.rowCount ?? 0} expiring, ${expired.rowCount ?? 0} expired`);
    } catch (e) {
      await client.query('ROLLBACK');
      this.logger.error('Expiry scan failed', e instanceof Error ? e.stack : String(e));
    } finally {
      client.release();
      this.running = false;
    }
  }

  private audit(client: PoolClient, id: string, action: string) {
    return client.query(
      `INSERT INTO audit_logs(actor_type,action,entity_type,entity_id,outcome,metadata)VALUES('SYSTEM',$1,'CRYPTO_ASSET',$2,'SUCCESS','{}'::jsonb)`,
      [action, id],
    );
  }
}
