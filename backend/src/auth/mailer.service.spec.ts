import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { MailerService } from './mailer.service.js';

describe('ZeptoMail delivery', () => {
  const expiry = new Date('2026-12-01T12:00:00Z');
  function mailer(extra: Record<string, string> = {}) {
    return new MailerService(new ConfigService({ FRONTEND_URL: 'http://localhost:4200', ...extra }));
  }
  // Expected failure-path diagnostics are asserted, not mistaken for CI incidents.
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps administrative fallback without credentials and never calls the provider', async () => {
    const send = vi.fn(); vi.stubGlobal('fetch', send);
    const service = mailer();
    expect(await service.sendAccountActivation('player@example.test', 'http://localhost:4200/reset-password', expiry)).toBe(false);
    expect(await service.sendPasswordReset('player@example.test', 'http://localhost:4200/reset-password', expiry)).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(2);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(expect.stringContaining('ZeptoMail non configuré'));
  });

  it.each(['activation', 'reset'])('sends %s to the EU API with the expected authentication and content', async purpose => {
    const send = vi.fn().mockResolvedValue({ ok: true, status: 200 }); vi.stubGlobal('fetch', send);
    const service = mailer({ ZEPTOMAIL_API_KEY: 'Zoho-enczapikey test-only', EMAIL_FROM: 'club@example.test' });
    const url = service.createPasswordResetUrl('test-token', purpose as 'activation' | 'reset');
    expect(new URL(url).origin).toBe('http://localhost:4200');
    expect(new URL(url).searchParams.get('purpose')).toBe(purpose === 'activation' ? 'activation' : null);
    const result = purpose === 'activation'
      ? await service.sendAccountActivation('player@example.test', url, expiry)
      : await service.sendPasswordReset('player@example.test', url, expiry);
    expect(result).toBe(true);
    const [endpoint, request] = send.mock.calls[0];
    expect(endpoint).toBe('https://cpaas.zoho.eu/v1.1/email');
    expect(request.headers.Authorization).toBe('Zoho-enczapikey test-only');
    const body = JSON.parse(request.body);
    expect(body.from).toEqual({ address: 'club@example.test' });
    expect(body).not.toHaveProperty('reply_to');
    expect(body.to).toEqual([{ email_address: { address: 'player@example.test' } }]);
    expect(body.textbody).toContain(url);
    expect(body.htmlbody).toContain(url);
    expect(body.track_clicks).toBe(false);
    expect(body.track_opens).toBe(false);
    expect(request.signal).toBeInstanceOf(AbortSignal);
  });

  it.each(['activation', 'reset'])('adds configured Reply-To for %s without changing From or recipients', async purpose => {
    const send = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', send);
    const service = mailer({
      ZEPTOMAIL_API_KEY: 'test-only',
      EMAIL_FROM: 'notifications@bbmf.be',
      EMAIL_REPLY_TO: ' bmf_club@zohomail.eu ',
    });
    const url = service.createPasswordResetUrl('test-token', purpose as 'activation' | 'reset');
    const delivered = purpose === 'activation'
      ? await service.sendAccountActivation('player@example.test', url, expiry)
      : await service.sendPasswordReset('player@example.test', url, expiry);
    expect(delivered).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    const body = JSON.parse(send.mock.calls[0][1].body);
    expect(body.from).toEqual({ address: 'notifications@bbmf.be' });
    expect(body.to).toEqual([{ email_address: { address: 'player@example.test' } }]);
    expect(body.reply_to).toEqual([{ address: 'bmf_club@zohomail.eu' }]);
  });

  it.each(['invalid address', 'a@example.test,b@example.test', 'x <x@example.test>'])(
    'rejects an invalid EMAIL_REPLY_TO configuration: %s', invalid => {
      expect(() => mailer({ EMAIL_REPLY_TO: invalid })).toThrow('EMAIL_REPLY_TO');
    },
  );

  it.each([401, 429, 500])('preserves fallback when the provider returns HTTP %i', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status }));
    const service = mailer({ ZEPTOMAIL_API_KEY: 'test-only', EMAIL_FROM: 'club@example.test' });
    expect(await service.sendPasswordReset('player@example.test', 'http://localhost:4200/reset-password', expiry)).toBe(false);
    expect(Logger.prototype.error).toHaveBeenCalledWith(expect.stringContaining('Échec de livraison'));
  });

  it('preserves fallback on a network failure or timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network timeout')));
    const service = mailer({ ZEPTOMAIL_API_KEY: 'test-only', EMAIL_FROM: 'club@example.test' });
    expect(await service.sendAccountActivation('player@example.test', 'http://localhost:4200/reset-password', expiry)).toBe(false);
    expect(Logger.prototype.error).toHaveBeenCalledWith(expect.stringContaining('Échec de livraison'));
  });
});
