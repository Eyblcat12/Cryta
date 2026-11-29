import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'node:events';

export type RealtimeEventType =
  | 'REQUEST_CREATED'
  | 'REQUEST_DECIDED'
  | 'REQUEST_CANCELLED'
  | 'ASSET_UPDATED'
  | 'POLICY_UPDATED'
  | 'ACCESS_UPDATED';

export type RealtimeEvent = {
  type: RealtimeEventType;
  departmentId?: string;
  userId?: string;
  at: number;
};

@Injectable()
export class RealtimeEventsService {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  publish(event: Omit<RealtimeEvent, 'at'>) {
    this.emitter.emit('cryta:event', { ...event, at: Date.now() } satisfies RealtimeEvent);
  }

  subscribe(listener: (event: RealtimeEvent) => void): () => void {
    this.emitter.on('cryta:event', listener);
    return () => {
      this.emitter.off('cryta:event', listener);
    };
  }
}
