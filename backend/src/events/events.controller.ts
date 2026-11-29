import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthUser } from '../common/auth-user';
import { CurrentUser } from '../common/current-user.decorator';
import { RealtimeEventsService, type RealtimeEvent } from './realtime-events.service';

function isEventRelevant(user: AuthUser, event: RealtimeEvent): boolean {
  if (user.roles.includes('CISO')) return true;
  if (event.type === 'POLICY_UPDATED') return true;
  if (user.roles.includes('ADMIN')) return event.type === 'ACCESS_UPDATED';
  if (event.userId && event.userId === user.id) return true;
  if (user.roles.includes('APPROVER') && event.departmentId) {
    return user.approverDepartmentIds.includes(event.departmentId);
  }
  return false;
}

@ApiTags('Events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: RealtimeEventsService) {}

  @Get('stream')
  stream(@CurrentUser() user: AuthUser, @Req() req: Request, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    const unsubscribe = this.events.subscribe((event) => {
      if (!isEventRelevant(user, event)) return;
      res.write(`event: update\ndata: ${JSON.stringify({ type: event.type, at: event.at })}\n\n`);
    });

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20_000);

    const cleanup = () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    };

    req.on('close', cleanup);
  }
}
