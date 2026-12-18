import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { NotificationTemplateKey } from '@letgethome/types';
import { MAILER_PROVIDER, type MailerProvider } from '../auth/mailer.interface.js';
import { JOB_QUEUE, type JobQueue } from '../jobs/job-queue.interface.js';
import { renderNotificationTemplate } from './notification-templates.js';

export const SEND_EMAIL_JOB = 'SEND_EMAIL';

@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(
    @Inject(JOB_QUEUE) private readonly jobQueue: JobQueue,
    @Inject(MAILER_PROVIDER) private readonly mailer: MailerProvider,
  ) {}

  onModuleInit(): void {
    this.jobQueue.registerHandler(SEND_EMAIL_JOB, async (payload) => {
      const to = String(payload.to ?? '');
      const template = payload.template as NotificationTemplateKey;
      const data = (payload.data ?? {}) as Record<string, unknown>;
      const rendered = renderNotificationTemplate(template, data);
      await this.mailer.sendEmail(to, rendered.subject, rendered.html, rendered.text);
    });
  }

  getAdminAlertEmail(): string {
    return process.env.ADMIN_ALERT_EMAIL?.trim() || 'admin@letgethome.com';
  }

  enqueueTemplateEmail(
    to: string,
    template: NotificationTemplateKey,
    data: Record<string, unknown>,
  ): Promise<string> {
    return this.jobQueue.enqueue(SEND_EMAIL_JOB, { to, template, data });
  }
}
