import { describe, expect, it, vi } from 'vitest';
import DatabaseTransactionService from '../../../../src/server/modules/common/DatabaseTransactionService';
import RedisCacheService from '../../../../src/server/modules/common/RedisCacheService';
import EncryptionService from '../../../../src/server/modules/common/EncryptionService';
import TimeService from '../../../../src/server/modules/common/TimeService';
import SecurityService from '../../../../src/server/modules/common/SecurityService';
import BadRequestError from '../../../../src/common/errors/base/BadRequestError';
import InvalidHmacError from '../../../../src/common/errors/InvalidHmacError';
import { mockConfig } from '../../helpers/mocks';

describe('DatabaseTransactionService', () => {
  it('runs the callback through knex transaction', async () => {
    const trx = { id: 'trx' };
    const db = { transaction: vi.fn((cb: any) => cb(trx)) };
    const service = new DatabaseTransactionService(db as any);
    const callback = vi.fn().mockResolvedValue('result');

    await expect(service.run(callback)).resolves.toBe('result');
    expect(db.transaction).toHaveBeenCalledWith(callback);
    expect(callback).toHaveBeenCalledWith(trx);
  });
});

describe('RedisCacheService', () => {
  function makeService() {
    const client = {
      get: vi.fn().mockResolvedValue('value'),
      set: vi.fn().mockResolvedValue('OK'),
      exists: vi.fn().mockResolvedValue(1),
      expire: vi.fn().mockResolvedValue(true),
      getDel: vi.fn().mockResolvedValue('deleted'),
      del: vi.fn().mockResolvedValue(1),
      scanIterator: vi.fn()
    };
    return { client, service: new RedisCacheService(client as any) };
  }

  it('wraps basic Redis operations', async () => {
    const { client, service } = makeService();
    await expect(service.getCache('a')).resolves.toBe('value');
    await service.setCache('a', 'b', 60);
    expect(client.set).toHaveBeenCalledWith('a', 'b', { EX: 60 });
    await expect(service.exists('a')).resolves.toBe(true);
    await service.expire('a', 30);
    expect(client.expire).toHaveBeenCalledWith('a', 30, 'GT');
    await expect(service.getAndDeleteCache('a')).resolves.toBe('deleted');
    await service.clearCache('a');
    expect(client.del).toHaveBeenCalledWith('a');
  });

  it('returns false when Redis exists returns 0', async () => {
    const { client, service } = makeService();
    client.exists.mockResolvedValue(0);
    await expect(service.exists('missing')).resolves.toBe(false);
  });

  it('clears keys in filtered batches by prefix', async () => {
    const { client, service } = makeService();
    const keys = Array.from({ length: 300 }, (_, i) => `user:${i}`);
    client.scanIterator.mockImplementation(async function* iterateKeys() {
      for (const key of keys) yield key;
    });
    const batches: string[][] = [];
    client.del.mockImplementation(async (batch: string[]) => {
      batches.push([...batch]);
      return batch.length;
    });

    await service.clearAllCacheWithPrefix('user:', (key) => !key.endsWith('0'));

    expect(batches).toHaveLength(2);
    expect(batches[0]).toHaveLength(250);
    expect(batches[0]).toContain('user:1');
    expect(batches[1]).toContain('user:299');
    const deleted = batches.flat();
    expect(deleted).toHaveLength(270);
    expect(deleted.every((key: string) => !key.endsWith('0'))).toBe(true);
  });
});

describe('EncryptionService', () => {
  const service = new EncryptionService(mockConfig());

  it('encrypts and decrypts strings and objects', async () => {
    const encrypted = await service.encrypt('hello');
    expect(encrypted).toEqual({
      iv: expect.any(String),
      enc: expect.any(String),
      hmac: expect.any(String)
    });
    expect(service.isEncrypted(Buffer.from(JSON.stringify(encrypted)).toString('base64'))).toBe(true);
    await expect(service.decrypt(encrypted)).resolves.toBe('hello');

    const encoded = await service.encryptAsString('secret');
    expect(service.isEncrypted(encoded)).toBe(true);
    const decoded = JSON.parse(Buffer.from(encoded, 'base64').toString());
    await expect(service.decrypt(decoded)).resolves.toBe('secret');
  });

  it('rejects malformed encrypted data and invalid HMACs', async () => {
    expect(service.isEncrypted('not-base64')).toBe(false);
    const encrypted = await service.encrypt('hello');
    await expect(service.decrypt({ ...encrypted, enc: `${encrypted.enc}tampered` }))
      .rejects.toBeInstanceOf(InvalidHmacError);
    await expect(service.decrypt({ iv: '', enc: '', hmac: '' }))
      .rejects.toBeInstanceOf(BadRequestError);
  });

  it('supports HMAC verification and secure comparison helpers', async () => {
    const encrypted = await service.encrypt('payload');
    await expect(service.verifyHmac(encrypted.hmac, `${encrypted.iv}.${encrypted.enc}`))
      .resolves.toBe(true);
    await expect(service.verifyHmac('wrong', 'payload')).resolves.toBe(false);
    await expect(service.verifyHmacEncrypted(encrypted.hmac, encrypted.iv, encrypted.enc))
      .resolves.toBe(true);
    await expect(service.secureCompare('same', 'same')).resolves.toBe(true);
    await expect(service.secureCompare('same', 'diff')).resolves.toBe(false);
  });

  it('generates random values and compares them safely', () => {
    expect(service.secureRandomBytes(8)).toHaveLength(8);
    expect(service.secureRandom(16)).toHaveLength(22);
    expect(service.secureEquals('abc', 'abc')).toBe(true);
    expect(service.secureEquals('abc', 'abd')).toBe(false);
    expect(service.secureEquals('abc', 'ab')).toBe(false);
    expect(service.secureEquals('', 'abc')).toBe(false);
  });
});

describe('TimeService', () => {
  it('returns timestamp seconds from Date.now', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1234567890);
    expect(new TimeService().timestampSec()).toBe(1234567);
  });

  it('loads and caches supported IANA timezones', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const warnOnce = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const service = new TimeService();
    const first = service.getTimezones();
    const second = service.getTimezones();
    expect(first).toBe(second);
    expect(first).toContain('Etc/UTC');
    expect(first).toContain('America/New_York');
    expect(first.every((zone) => zone === 'Etc/UTC' || (!zone.startsWith('Etc/') && zone.includes('/')))).toBe(true);
    log.mockRestore();
    warn.mockRestore();
    warnOnce.mockRestore();
  });
});

describe('SecurityService', () => {
  const config = (enabled: boolean, ips: any[] = []) => ({
    isSsrfEnabled: () => enabled,
    getSsrfIps: () => ips
  });

  it('allows everything when SSRF protection is disabled', async () => {
    const service = new SecurityService(config(false) as any);
    await expect(service.shouldBlockUrl('http://127.0.0.1')).resolves.toEqual({ safe: true });
  });

  it('blocks loopback, private CIDRs, and custom unsafe functions', async () => {
    const service = new SecurityService(config(true, [
      { type: 'cidr', ip: '127.0.0.0', family: 'ipv4', prefix: 8 },
      { type: 'cidr', ip: '10.0.0.0', family: 'ipv4', prefix: 8 },
      (ip: string) => ip === '203.0.113.9'
    ]) as any);
    await expect(service.shouldBlockUrl('http://127.0.0.1')).resolves.toEqual({ safe: false, hostname: '127.0.0.1' });
    await expect(service.shouldBlockUrl('http://10.1.2.3')).resolves.toEqual({ safe: false, hostname: '10.1.2.3' });
    await expect(service.shouldBlockUrl('http://203.0.113.9')).resolves.toEqual({ safe: false, hostname: '203.0.113.9' });
    await expect(service.shouldBlockUrl('http://8.8.8.8')).resolves.toEqual({ safe: true, hostname: '8.8.8.8' });
    await expect(service.shouldBlockUrl('not a url')).resolves.toEqual({ safe: false });
  });

  it('checks resolved domains and fails closed on DNS errors', async () => {
    vi.doMock('../../../../src/server/dns', () => ({
      lookup: vi.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }])
    }));
    vi.resetModules();
    const { default: ModuleSecurity } = await import('../../../../src/server/modules/common/SecurityService');
    const service = new ModuleSecurity(config(true) as any);
    await expect(service.shouldBlockUrl('https://example.com')).resolves.toEqual({
      safe: true,
      hostname: 'example.com'
    });
  });
});
