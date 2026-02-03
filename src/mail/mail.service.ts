import { MailerService } from '@nestjs-modules/mailer';
import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { EmailLog } from '../entities/email-log.entity';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private mailerService: MailerService,
    private readonly em: EntityManager,
  ) {}

  async sendUserConfirmation(email: string, token: string) {
    const url = `example.com/auth/confirm?token=${token}`;
    const subject = 'Welcome to Budgio! Confirm your Email';

    try {
      await this.mailerService.sendMail({
        to: email,
        subject: subject,
        template: './confirmation',
        context: {
          name: email,
          url,
        },
      });

      const log = new EmailLog(email, subject, 'SENT');
      const em = this.em.fork();
      await em.persistAndFlush(log);
      this.logger.log(`Email sent to ${email}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Failed to send email to ${email}`, error);
      const log = new EmailLog(email, subject, 'FAILED', errorMessage);
      const em = this.em.fork();
      await em.persistAndFlush(log);
      throw error;
    }
  }

  async sendPasswordResetEmail(email: string, name: string, resetUrl: string) {
    const subject = 'Password Reset Request - Budgio';

    try {
      await this.mailerService.sendMail({
        to: email,
        subject: subject,
        template: './password-reset',
        context: {
          name,
          url: resetUrl,
        },
      });

      const log = new EmailLog(email, subject, 'SENT');
      const em = this.em.fork();
      await em.persistAndFlush(log);
      this.logger.log(`Password reset email sent to ${email}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to send password reset email to ${email}`,
        error,
      );
      const log = new EmailLog(email, subject, 'FAILED', errorMessage);
      const em = this.em.fork();
      await em.persistAndFlush(log);
      throw error;
    }
  }
}
