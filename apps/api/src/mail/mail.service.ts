import { Injectable, Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface PieceJointe {
  filename: string;
  content: Buffer;
  contentType: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter = createTransport({
    host: env().SMTP_HOST,
    port: env().SMTP_PORT,
    secure: false,
  });

  async send(to: string, subject: string, text: string): Promise<void> {
    await this.envoyer(to, subject, text);
  }

  /** Envoi avec pièces jointes ; renvoie false en cas d'échec (journalisé sans destinataire). */
  async envoyer(
    to: string,
    subject: string,
    text: string,
    attachments: PieceJointe[] = [],
  ): Promise<boolean> {
    try {
      await this.transport.sendMail({
        from: 'Education Time <no-reply@lms.local>',
        to,
        subject,
        text,
        attachments,
      });
      return true;
    } catch {
      // Ni le destinataire ni le contenu (jeton) ne sont journalises.
      this.logger.error('Echec d envoi d un e-mail');
      return false;
    }
  }
}
