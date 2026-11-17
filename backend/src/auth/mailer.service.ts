import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly apiKey: string;
  private readonly from: string;
  private readonly replyTo?: string;
  private readonly frontendUrl: URL;
  private readonly emailSender: { sendMail: (message: { from: string; to: string; subject: string; text: string; html: string }) => Promise<void> } | null;

  constructor(config: ConfigService) {
    const production = config.get<string>('NODE_ENV') === 'production';
    this.apiKey = config.get<string>('ZEPTOMAIL_API_KEY')?.trim().replace(/^Zoho-enczapikey\s+/i, '') ?? '';
    this.from = config.get<string>('EMAIL_FROM')?.trim() ?? '';
    const replyTo = config.get<string>('EMAIL_REPLY_TO')?.trim();
    if (replyTo && !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(replyTo)) {
      throw new Error('EMAIL_REPLY_TO doit contenir une adresse e-mail valide.');
    }
    this.replyTo = replyTo;

    // The application can start without a sender domain while deployment is prepared.
    // Invitation/reset requests are retained for admin fallback until ZeptoMail is configured.
    const configured = Boolean(this.apiKey && this.from);

    const configuredFrontend = config.get<string>('FRONTEND_URL')?.trim();
    if (production && !configuredFrontend) {
      throw new Error('FRONTEND_URL doit être configuré en production.');
    }
    this.frontendUrl = new URL(configuredFrontend || 'http://localhost:4200');
    if (production && this.frontendUrl.protocol !== 'https:') {
      throw new Error('FRONTEND_URL doit utiliser HTTPS en production.');
    }
    this.emailSender = configured ? {
      sendMail: async message => {
        const response = await fetch('https://cpaas.zoho.eu/v1.1/email', {
          method: 'POST',
          headers: { Authorization: `Zoho-enczapikey ${this.apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: { address: message.from },
            to: [{ email_address: { address: message.to } }],
            ...(this.replyTo ? { reply_to: [{ address: this.replyTo }] } : {}),
            subject: message.subject,
            textbody: message.text,
            htmlbody: message.html,
            track_opens: false,
            track_clicks: false,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error(`ZeptoMail returned HTTP ${response.status}.`);
      },
    } : null;
  }

  createPasswordResetUrl(token: string, purpose: 'reset' | 'activation' = 'reset'): string {
    const resetUrl = new URL('/reset-password', this.frontendUrl);
    resetUrl.searchParams.set('token', token);
    if (purpose === 'activation') resetUrl.searchParams.set('purpose', purpose);
    return resetUrl.toString();
  }

  async sendPasswordReset(email: string, resetUrl: string, expiresAt: Date): Promise<boolean> {
    if (!this.emailSender) {
      this.logger.warn('Courriel de réinitialisation non envoyé : ZeptoMail non configuré; demande conservée pour traitement administratif.');
      return false;
    }

    const expiry = expiresAt.toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' });
    try {
      await this.emailSender.sendMail({
        from: this.from,
        to: email,
        subject: 'Réinitialisation de votre mot de passe BMF Bruxelles',
        text: `Une réinitialisation du mot de passe a été demandée pour votre compte BMF Bruxelles.\n\nOuvrez ce lien pour choisir un nouveau mot de passe :\n${resetUrl}\n\nLe lien expire le ${expiry}. Si vous n'êtes pas à l'origine de la demande, ignorez ce message.`,
        html: `<p>Une réinitialisation du mot de passe a été demandée pour votre compte BMF Bruxelles.</p><p><a href="${resetUrl}">Choisir un nouveau mot de passe</a></p><p>Le lien expire le ${expiry}. Si vous n'êtes pas à l'origine de la demande, ignorez ce message.</p>`,
      });
      return true;
    } catch {
      this.logger.error('Échec de livraison d’un courriel de réinitialisation; demande conservée pour traitement administratif.');
      return false;
    }
  }

  async sendAccountActivation(email: string, resetUrl: string, expiresAt: Date): Promise<boolean> {
    if (!this.emailSender) {
      this.logger.warn('Lien d’activation non envoyé : ZeptoMail non configuré; demande conservée pour traitement administratif.');
      return false;
    }

    const expiry = expiresAt.toLocaleString('fr-BE', { timeZone: 'Europe/Brussels' });
    try {
      await this.emailSender.sendMail({
        from: this.from,
        to: email,
        subject: 'Activez votre compte BMF Bruxelles',
        text: `Un compte joueur BMF Bruxelles a été créé pour vous.\n\nOuvrez ce lien pour définir votre mot de passe et activer votre compte :\n${resetUrl}\n\nLe lien expire le ${expiry}. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
        html: `<p>Un compte joueur BMF Bruxelles a été créé pour vous.</p><p><a href="${resetUrl}">Définir mon mot de passe et activer mon compte</a></p><p>Le lien expire le ${expiry}. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>`,
      });
      return true;
    } catch {
      this.logger.error('Échec de livraison d’un lien d’activation; demande conservée pour traitement administratif.');
      return false;
    }
  }
}
