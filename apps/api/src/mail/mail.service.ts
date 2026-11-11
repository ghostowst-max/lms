import { Injectable, Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';
import { env } from '../config/env';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter = createTransport({
    host: env().SMTP_HOST,
    port: env().SMTP_PORT,
    secure: false,
  });

  async send(to: string, subject: string, text: string): Promise<void> {
    try {
      await this.transport.sendMail({ from: 'LMS <no-reply@lms.local>', to, subject, text });
    } catch {
      // Ni le destinataire ni le contenu (jeton) ne sont journalises.
      this.logger.error('Echec d envoi d un e-mail');
    }
  }
}
