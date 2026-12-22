import { describe, expect, it, vi } from 'vitest';
import CookieService from '../../../../src/server/modules/cookie/CookieService';
import SessionCookieService from '../../../../src/server/modules/cookie/SessionCookieService';
import CsrfCookieService from '../../../../src/server/modules/cookie/CsrfCookieService';
import SsoCookieService from '../../../../src/server/modules/cookie/SsoCookieService';
import { mockConfig, mockRequest, mockResponse } from '../../helpers/mocks';

function encode(value: string) {
  return Buffer.from(JSON.stringify({ plain: value })).toString('base64');
}

function createEncryption() {
  return {
    encryptAsString: vi.fn(async (value: string) => encode(value)),
    isEncrypted: vi.fn((value: string) => {
      try {
        return typeof JSON.parse(Buffer.from(value, 'base64').toString()).plain === 'string';
      } catch {
        return false;
      }
    }),
    decrypt: vi.fn((data: { plain: string }) => data.plain),
    secureRandom: vi.fn(() => 'random'),
    hmac: vi.fn(async (payload: string) => `hmac:${payload.replaceAll('.', '_')}`),
    verifyHmac: vi.fn(async (hmac: string, payload: string) => (
      hmac === `hmac:${payload.replaceAll('.', '_')}`
    )),
    secureEquals: vi.fn((a: string, b: string) => a === b)
  };
}

describe('CookieService', () => {
  it('creates encrypted and plaintext cookies with default options', async () => {
    const encryption = createEncryption();
    const service = new CookieService(encryption as any, mockConfig());

    const encrypted = await service.createCookie('test', 'value', { encrypt: true });
    expect(encrypted.getName()).toBe('test');
    expect(encrypted.getData()).toBe(encode('value'));
    expect(encrypted.getOpts()).toMatchObject({
      secure: false,
      httpOnly: true,
      maxAge: 86400000,
      sameSite: 'lax'
    });

    const plain = await service.createCookie('plain', 'value', { encrypt: false, secure: true });
    expect(plain.getData()).toBe('value');
    expect(plain.getOpts().secure).toBe(true);
  });

  it('marks cookies secure only in production over HTTPS', async () => {
    const encryption = createEncryption();
    const service = new CookieService(encryption as any, mockConfig({
      isProduction: () => true,
      getInstanceUrl: () => 'https://cms.example.com'
    }));
    const cookie = await service.createCookie('test', 'value', { encrypt: false });
    expect(cookie.getOpts().secure).toBe(true);
  });

  it('sets and clears cookies on the response', async () => {
    const encryption = createEncryption();
    const service = new CookieService(encryption as any, mockConfig());
    const res = mockResponse();

    const cookie = await service.createCookie('test', 'value', { encrypt: false });
    service.setCookie(res, cookie);
    expect(res.cookie).toHaveBeenCalledWith('test', 'value', expect.objectContaining({
      httpOnly: true
    }));

    service.clearCookie(res, 'test');
    expect(res.clearCookie).toHaveBeenCalledWith('test', expect.not.objectContaining({ maxAge: expect.anything() }));
  });

  it('reads plaintext and encrypted cookies and returns null on failure', async () => {
    const encryption = createEncryption();
    const service = new CookieService(encryption as any, mockConfig());

    await expect(service.getCookie(mockRequest({ plain: 'abc' }), 'plain')).resolves.toBe('abc');
    await expect(service.getCookie(mockRequest({ enc: encode('secret') }), 'enc')).resolves.toBe('secret');
    await expect(service.getCookie(mockRequest({}), 'missing')).resolves.toBeNull();

    encryption.decrypt.mockImplementation(() => { throw new Error('decrypt failed'); });
    await expect(service.getCookie(mockRequest({ enc: encode('secret') }), 'enc')).resolves.toBeNull();
  });

  it('reads previously decoded encrypted values', async () => {
    const encryption = createEncryption();
    const service = new CookieService(encryption as any, mockConfig());
    await expect(service.getDecryptedValue('plain')).resolves.toBe('plain');
    await expect(service.getDecryptedValue(encode('secret'))).resolves.toBe('secret');
  });
});

describe('SessionCookieService', () => {
  it('creates, reads, and clears encrypted session cookies', async () => {
    const encryption = createEncryption();
    const service = new SessionCookieService(encryption as any, mockConfig());
    const res = mockResponse();

    const cookie = await service.createCookie('session-value');
    expect(cookie.getName()).toBe('snowcms_session');
    expect(cookie.getOpts()).toMatchObject({ httpOnly: true, maxAge: 86400000 });
    await expect(service.get(mockRequest({ snowcms_session: cookie.getData() }))).resolves.toBe('session-value');
    service.clear(res);
    expect(res.clearCookie).toHaveBeenCalledWith('snowcms_session', expect.any(Object));
  });
});

describe('SsoCookieService', () => {
  it('uses a one-hour encrypted cookie', async () => {
    const encryption = createEncryption();
    const service = new SsoCookieService(encryption as any, mockConfig());
    const res = mockResponse();
    const cookie = await service.createCookie('sso-state');
    expect(cookie.getName()).toBe('snowcms_sso');
    expect(cookie.getOpts().maxAge).toBe(60 * 60 * 1000);
    await expect(service.get(mockRequest({ snowcms_sso: cookie.getData() }))).resolves.toBe('sso-state');
    service.clear(res);
    expect(res.clearCookie).toHaveBeenCalledWith('snowcms_sso', expect.any(Object));
  });
});

describe('CsrfCookieService', () => {
  it('creates, reads, and verifies CSRF cookies', async () => {
    const encryption = createEncryption();
    const service = new CsrfCookieService(encryption as any, mockConfig());
    const res = mockResponse();
    const cookie = await service.createCookie('session');
    const value = cookie.getData();

    expect(cookie.getName()).toBe('snowcms_csrf');
    expect(cookie.getOpts()).toMatchObject({ httpOnly: false, secure: false });
    expect(value).toBe('hmac:session_random.random');
    await expect(service.get(mockRequest({ snowcms_csrf: value }))).resolves.toBe(value);
    await expect(service.verifyCsrfCookie('session', value, value)).resolves.toBe(true);
    await expect(service.verifyCsrfCookie('session', value, 'wrong')).resolves.toBe(false);
    await expect(service.verifyCsrfCookie('other', value, value)).resolves.toBe(false);
    service.clear(res);
    expect(res.clearCookie).toHaveBeenCalledWith('snowcms_csrf', expect.any(Object));
  });

  it('rejects malformed CSRF cookies', async () => {
    const service = new CsrfCookieService(createEncryption() as any, mockConfig());
    await expect(service.verifyCsrfCookie('session', 'malformed', 'malformed')).rejects.toThrow('Invalid CSRF token');
    await expect(service.verifyCsrfCookie('session', '.random', '.random')).rejects.toThrow('Invalid CSRF token');
    await expect(service.verifyCsrfCookie('session', 'hmac.', 'hmac.')).rejects.toThrow('Invalid CSRF token');
  });
});
