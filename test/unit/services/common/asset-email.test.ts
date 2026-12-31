import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockConfig } from '../../helpers/mocks';

import AssetService from '../../../../src/server/modules/asset/AssetService';
import EmailService from '../../../../src/server/modules/email/EmailService';

const mocks = vi.hoisted(() => ({
  getManifest: vi.fn(),
  createTransport: vi.fn(),
  verify: vi.fn(),
  sendMail: vi.fn()
}));

vi.mock('../../../../src/server/manifest', () => ({
  getManifest: mocks.getManifest
}));
vi.mock('nodemailer', () => ({
  default: {
    createTransport: mocks.createTransport
  }
}));

describe('AssetService', () => {
  beforeEach(() => {
    mocks.getManifest.mockResolvedValue({ 'logo.png': '/assets/logo.png' });
  });

  it('returns manifest logo paths', async () => {
    const service = new AssetService(mockConfig());
    await expect(service.getEmailLogoUrl()).resolves.toBe('http://localhost:3080/assets/logo.png');
  });

  it('uses the absolute logo URL for client public paths', async () => {
    const service = new AssetService(mockConfig({
      getClientPublicPath: () => 'https://cdn.example.com/assets/'
    }));
    await expect(service.getEmailLogoUrl()).resolves.toBe('/assets/logo.png');
  });
});

describe('EmailService', () => {
  const config = {
    getServer: vi.fn(() => ({ host: 'smtp.test', port: 2525 })),
    getFrom: vi.fn(() => 'cms@example.com')
  };

  beforeEach(() => {
    mocks.createTransport.mockReturnValue({
      verify: mocks.verify,
      sendMail: mocks.sendMail
    });
    mocks.verify.mockResolvedValue(true);
    mocks.sendMail.mockResolvedValue({ response: '250 OK', messageId: '<id>' });
  });

  it('stays disabled without SMTP configuration', async () => {
    const service = new EmailService(null);
    await service.initialize();
    expect(service.isEnabled()).toBe(false);
    await service.send({ to: 'a@example.com', subject: 'Test', text: 'Body' });
    expect(mocks.sendMail).not.toHaveBeenCalled();
  });

  it('initializes a verified transport and sends email', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const service = new EmailService(config as any);
    await service.initialize();

    expect(service.isEnabled()).toBe(true);
    expect(mocks.createTransport).toHaveBeenCalledWith({ host: 'smtp.test', port: 2525 });

    await service.send({ to: 'to@example.com', subject: 'Subject', html: '<p>Hello</p>' });
    expect(mocks.sendMail).toHaveBeenCalledWith({
      from: 'cms@example.com',
      to: 'to@example.com',
      subject: 'Subject',
      html: '<p>Hello</p>'
    });
    expect(log).toHaveBeenCalledWith('[EmailService]', expect.stringContaining('Sent email'), '250 OK', '<id>');
  });

  it('disables SMTP features when verification fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.verify.mockRejectedValue(new Error('connection refused'));
    const service = new EmailService(config as any);
    await service.initialize();
    expect(service.isEnabled()).toBe(false);
    expect(error).toHaveBeenCalledWith('[EmailService]', expect.stringContaining('Failed to connect to SMTP server'), expect.any(Error));
  });

  it('validates required send fields when enabled', async () => {
    const service = new EmailService(config as any);
    await service.initialize();
    await expect(service.send({ to: '', subject: 'S', text: 'T' })).rejects.toThrow('destination');
    await expect(service.send({ to: 'a@example.com', subject: '', text: 'T' })).rejects.toThrow('subject');
    await expect(service.send({ to: 'a@example.com', subject: 'S', text: '', html: '' } as any))
      .rejects.toThrow('content');
  });
});
