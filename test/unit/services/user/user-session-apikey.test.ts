import { beforeEach, describe, expect, it, vi } from 'vitest';
import { compare, hash } from 'bcrypt';
import CreateUserDTO from '@binaryfrost/snowcms-client/dto/user/CreateUserDTO';
import UpdateUserDTO from '@binaryfrost/snowcms-client/dto/user/UpdateUserDTO';
import CreateUpdateApiKeyDTO from '@binaryfrost/snowcms-client/dto/user/api-key/CreateUpdateApiKeyDTO';
import UserService from '../../../../src/server/modules/user/UserService';
import UserCacheService from '../../../../src/server/modules/user/UserCacheService';
import ApiKeyService from '../../../../src/server/modules/user/api-key/ApiKeyService';
import EncryptionService from '../../../../src/server/modules/common/EncryptionService';
import SessionService from '../../../../src/server/modules/session/SessionService';
import { apiKeyModel, userDto, userModel } from '../../helpers/builders';
import { mockConfig, mockRequest, paged } from '../../helpers/mocks';

vi.mock('bcrypt', () => ({
  hash: vi.fn(),
  compare: vi.fn()
}));

function setupUser() {
  const userRepo = {
    getAllUsers: vi.fn(),
    getUserById: vi.fn(),
    getUserByEmail: vi.fn(),
    getUserWebsites: vi.fn().mockResolvedValue([]),
    getWebsitesForUsers: vi.fn(),
    addUserWebsites: vi.fn(),
    deleteUserWebsites: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updatePassword: vi.fn(),
    delete: vi.fn(),
    removeWebsiteAccess: vi.fn(),
    withTransaction: vi.fn()
  };
  const userCache = {
    getCachedUser: vi.fn(),
    setCachedUser: vi.fn(),
    invalidateCachedUser: vi.fn()
  };
  const apiKeyService = {
    deleteAllForUserInTransaction: vi.fn().mockResolvedValue(undefined)
  };
  const transaction = {
    run: vi.fn(async (cb: any) => cb('trx'))
  };
  userRepo.withTransaction.mockReturnValue(userRepo);
  const service = new UserService(
    userRepo as any,
    userCache as any,
    apiKeyService as any,
    transaction as any
  );
  return { service, userRepo, userCache, apiKeyService, transaction };
}

describe('UserService', () => {
  beforeEach(() => {
    vi.mocked(hash).mockResolvedValue('hashed' as never);
    vi.mocked(compare).mockResolvedValue(true as never);
  });

  it('lists users with their websites', async () => {
    const { service, userRepo } = setupUser();
    userRepo.getAllUsers.mockResolvedValue(paged([userModel()], 2));
    userRepo.getWebsitesForUsers.mockResolvedValue({ 'user-1': ['w1', 'w2'] });

    const dto = await service.getAllUsers({ page: 2 });
    expect(userRepo.getWebsitesForUsers).toHaveBeenCalledWith(['user-1']);
    expect(dto.toJSON()).toEqual({
      _metadata: { page: 2, pages: 2 },
      users: [{
        id: 'user-1',
        email: 'user@example.com',
        role: 'USER',
        active: true,
        websites: ['w1', 'w2']
      }]
    });
  });

  it('gets users through the cache first', async () => {
    const { service, userRepo, userCache } = setupUser();
    const cached = userDto();
    userCache.getCachedUser.mockResolvedValue(cached);
    await expect(service.getUser('user-1')).resolves.toBe(cached);
    expect(userRepo.getUserById).not.toHaveBeenCalled();

    userCache.getCachedUser.mockResolvedValue(null);
    userRepo.getUserById.mockResolvedValue(userModel());
    userRepo.getUserWebsites.mockResolvedValue(['w1']);
    const loaded = await service.getUser('user-1');
    expect(loaded.websites).toEqual(['w1']);
    expect(userCache.setCachedUser).toHaveBeenCalledWith(loaded);

    userRepo.getUserById.mockResolvedValue(null);
    await expect(service.getUser('missing')).resolves.toBeNull();
  });

  it('gets a user by email with websites', async () => {
    const { service, userRepo } = setupUser();
    userRepo.getUserByEmail.mockResolvedValue(userModel());
    userRepo.getUserWebsites.mockResolvedValue(['w1', 'w2']);
    const dto = await service.getUserByEmail('user@example.com');
    expect(dto.websites).toEqual(['w1', 'w2']);
    userRepo.getUserByEmail.mockResolvedValue(null);
    await expect(service.getUserByEmail('none@example.com')).resolves.toBeNull();
  });

  it('checks role and website access helpers', () => {
    const { service } = setupUser();
    expect(service.hasAccessToWebsite(userDto({ role: 'ADMIN', websites: [] }), 'w2')).toBe(true);
    expect(service.hasAccessToWebsite(userDto({ websites: ['w1'] }), 'w1')).toBe(true);
    expect(service.hasAccessToWebsite(userDto({ websites: ['w1'] }), 'w2')).toBe(false);
  });

  it('validates active users and credentials', async () => {
    const { service, userRepo } = setupUser();
    userRepo.getUserByEmail.mockResolvedValue(userModel({ active: false }));
    await expect(service.getActiveUserIfExists('user@example.com')).resolves.toBeNull();
    userRepo.getUserByEmail.mockResolvedValue(userModel());
    userRepo.getUserWebsites.mockResolvedValue(['w1']);
    await expect(service.getActiveUserIfExists('user@example.com')).resolves.toMatchObject({ active: true });

    userRepo.getUserByEmail.mockResolvedValue(userModel());
    userRepo.getUserWebsites.mockResolvedValue(['w1']);
    vi.mocked(compare).mockResolvedValueOnce(false as never);
    await expect(service.getUserIfCredentialsCorrect('user@example.com', 'bad'))
      .rejects.toThrow('Username or password incorrect');
    await expect(service.getUserIfCredentialsCorrect('user@example.com', 'good'))
      .resolves.toMatchObject({ id: 'user-1' });
    expect(compare).toHaveBeenCalledWith('good', 'hash');

    userRepo.getUserByEmail.mockResolvedValue(userModel({ active: false }));
    await expect(service.getUserIfCredentialsCorrect('user@example.com', 'good'))
      .rejects.toThrow('Username or password incorrect');
  });

  it('is case-sensitive using getUserByEmail for email-in-use checks', async () => {
    const { service, userRepo } = setupUser();
    userRepo.getUserByEmail.mockResolvedValue(null);
    await expect(service.emailIsInUse('new@example.com')).resolves.toBe(false);
    userRepo.getUserByEmail.mockResolvedValue(userModel());
    await expect(service.emailIsInUse('user@example.com')).resolves.toBe(true);
    await expect(service.emailIsInUse('user@example.com', 'user-1')).resolves.toBe(false);
    userRepo.getUserByEmail.mockResolvedValue(userModel({ id: 'user-2' }));
    await expect(service.emailIsInUse('user@example.com', 'user-1')).resolves.toBe(true);
  });

  it('diffs website access changes', async () => {
    const { service, userRepo } = setupUser();
    userRepo.getUserWebsites.mockResolvedValue(['w1', 'old']);

    await service.changeUserWebsites('user-1', ['w1', 'new']);

    expect(userRepo.addUserWebsites).toHaveBeenCalledWith('user-1', ['new']);
    expect(userRepo.deleteUserWebsites).toHaveBeenCalledWith('user-1', ['old']);
  });

  it('validates and atomically creates a user', async () => {
    const { service, userRepo, transaction } = setupUser();
    const dto = new CreateUserDTO('new@example.com', 'USER', 'pass', true, ['w1']);
    userRepo.getUserByEmail.mockResolvedValue(null);
    userRepo.withTransaction.mockReturnValue(userRepo);

    const id = await service.create(dto);

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(hash).toHaveBeenCalledWith('pass', 10);
    expect(transaction.run).toHaveBeenCalled();
    expect(userRepo.create).toHaveBeenCalledWith(expect.objectContaining({}));
    expect(userRepo.addUserWebsites).toHaveBeenCalledWith(id, ['w1']);
    const model = userRepo.create.mock.calls[0][0];
    expect(model.getPasswordHash()).toBe('hashed');
    expect(model.getRole()).toBe('USER');

    await expect(service.create(new CreateUserDTO('bad', 'USER', 'pass', true, [])))
      .rejects.toThrow('Invalid email');
    await expect(service.create(new CreateUserDTO('a@b.com', 'BAD' as any, 'pass', true, [])))
      .rejects.toThrow('Invalid role');
    userRepo.getUserByEmail.mockResolvedValue(userModel());
    await expect(service.create(dto)).rejects.toThrow('already exists');
  });

  it('updates users, hashes changed passwords, and invalidates cache', async () => {
    const { service, userRepo, userCache } = setupUser();
    userRepo.getUserByEmail.mockResolvedValue(null);
    userRepo.getUserWebsites.mockResolvedValue([]);
    const update = UpdateUserDTO.fromJSON({
      email: 'changed@example.com', role: 'ADMIN', password: 'newpass', active: true, websites: ['w1']
    });

    await service.update('user-1', update);

    expect(hash).toHaveBeenCalledWith('newpass', 10);
    const model = userRepo.update.mock.calls[0][0];
    expect(model.getPasswordHash()).toBe('hashed');
    expect(model.getRole()).toBe('ADMIN');
    expect(userRepo.addUserWebsites).toHaveBeenCalledWith('user-1', ['w1']);
    expect(userCache.invalidateCachedUser).toHaveBeenCalledWith('user-1');

    userRepo.getUserByEmail.mockResolvedValue(userModel({ id: 'other-user' }));
    await expect(service.update('user-1', update)).rejects.toThrow('already exists');
  });

  it('deletes a user with API keys atomically and invalidates cache', async () => {
    const { service, userRepo, apiKeyService, userCache } = setupUser();
    userRepo.withTransaction.mockReturnValue(userRepo);

    await service.delete('user-1');

    expect(apiKeyService.deleteAllForUserInTransaction).toHaveBeenCalledWith('trx', 'user-1');
    expect(userRepo.delete).toHaveBeenCalledWith('user-1');
    expect(userCache.invalidateCachedUser).toHaveBeenCalledWith('user-1');
  });

  it('sets passwords for active users only', async () => {
    const { service, userRepo, userCache } = setupUser();
    userRepo.getUserById.mockResolvedValue(userModel());
    await service.setPassword('user-1', 'NewPass');

    expect(hash).toHaveBeenCalledWith('NewPass', 10);
    expect(userRepo.updatePassword).toHaveBeenCalledWith('user-1', 'hashed');
    expect(userCache.invalidateCachedUser).toHaveBeenCalledWith('user-1');

    userRepo.getUserById.mockResolvedValue(userModel({ active: false }));
    await expect(service.setPassword('user-1', 'NewPass')).rejects.toThrow('User not found');
  });

  it('removes website access through the repository', async () => {
    const { service, userRepo } = setupUser();
    await service.removeWebsiteAccess('w1');
    expect(userRepo.removeWebsiteAccess).toHaveBeenCalledWith('w1');
  });
});

describe('UserCacheService', () => {
  it('gets, sets, and invalidates serialized users', async () => {
    const redis = {
      getCache: vi.fn(),
      setCache: vi.fn(),
      clearCache: vi.fn()
    };
    const service = new UserCacheService(redis as any);
    const dto = userDto();

    redis.getCache.mockResolvedValue(JSON.stringify(dto.toJSON()));
    await expect(service.getCachedUser('user-1')).resolves.toMatchObject({ id: 'user-1', websites: ['w1'] });
    expect(redis.getCache).toHaveBeenCalledWith('user:user-1');

    redis.getCache.mockResolvedValue(null);
    await expect(service.getCachedUser('user-1')).resolves.toBeNull();

    redis.getCache.mockResolvedValue('{bad');
    await expect(service.getCachedUser('user-1')).rejects.toThrow();

    await service.setCachedUser(dto);
    expect(redis.setCache).toHaveBeenCalledWith(
      'user:user-1', JSON.stringify(dto.toJSON()), 600
    );

    await service.invalidateCachedUser('user-1');
    expect(redis.clearCache).toHaveBeenCalledWith('user:user-1');
  });
});

describe('ApiKeyService', () => {
  function setup() {
    const repo = {
      getApiKeys: vi.fn(),
      getUserApiKeys: vi.fn(),
      getApiKeyById: vi.fn(),
      getApiKeyWebsites: vi.fn().mockResolvedValue([]),
      getWebsitesForApiKeys: vi.fn().mockResolvedValue({}),
      addApiKeyWebsites: vi.fn(),
      deleteApiKeyWebsites: vi.fn(),
      updateKey: vi.fn(),
      delete: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      removeWebsiteAccess: vi.fn(),
      withTransaction: vi.fn()
    };
    const encryption = new EncryptionService(mockConfig());
    const transaction = { run: vi.fn(async (cb: any) => cb('trx')) };
    repo.withTransaction.mockReturnValue(repo);
    return {
      service: new ApiKeyService(repo as any, encryption, transaction as any),
      repo,
      encryption,
      transaction
    };
  }

  it('lists API keys with websites', async () => {
    const { service, repo } = setup();
    repo.getApiKeys.mockResolvedValue(paged([apiKeyModel()], 2));
    repo.getWebsitesForApiKeys.mockResolvedValue({ 'key-1': ['w1'] });

    const all = await service.getAllApiKeys({ page: 2 });
    expect(all.toJSON()).toEqual({
      _metadata: { page: 2, pages: 2 },
      apiKeys: [{
        id: 'key-1',
        userId: 'user-1',
        name: 'Key',
        role: 'VIEWER',
        active: true,
        websites: ['w1']
      }]
    });

    repo.getUserApiKeys.mockResolvedValue(paged([apiKeyModel()]));
    repo.getWebsitesForApiKeys.mockResolvedValue({});
    await service.getAllUserApiKeys(userDto(), { page: 1 });
    expect(repo.getUserApiKeys).toHaveBeenCalledWith('user-1', { page: 1 });
    await service.getAllUserApiKeys('user-2');
    expect(repo.getUserApiKeys).toHaveBeenCalledWith('user-2', undefined);
  });

  it('gets owned API keys and rejects missing/foreign keys', async () => {
    const { service, repo } = setup();
    repo.getApiKeyById.mockResolvedValue(apiKeyModel());
    repo.getApiKeyWebsites.mockResolvedValue(['w1']);
    await expect(service.getApiKey('key-1')).resolves.toMatchObject({ id: 'key-1', websites: ['w1'] });
    await expect(service.getApiKeyForUser('user-1', 'key-1')).resolves.toMatchObject({ id: 'key-1' });
    await expect(service.getApiKeyForUser('other', 'key-1')).rejects.toThrow('API key does not exist');
    repo.getApiKeyById.mockResolvedValue(null);
    await expect(service.getApiKey('missing')).rejects.toThrow('API key does not exist');
  });

  it('validates and parses API key strings', async () => {
    const { service, repo } = setup();
    repo.getApiKeyById.mockResolvedValue(apiKeyModel({ key: 'secret' }));
    await expect(service.validateSecret('key-1', 'secret')).resolves.toBe(true);
    await expect(service.validateSecret('key-1', 'wrong')).resolves.toBe(false);
    repo.getApiKeyById.mockResolvedValue(null);
    await expect(service.validateSecret('key-1', 'secret')).resolves.toBe(false);

    expect(service.parseIdFromKey('a:key-1.secret')).toBe('key-1');
    expect(service.parseSecretFromKey('a:key-1.secret')).toBe('secret');
    expect(() => service.parseIdFromKey('nope')).toThrow('Invalid API key format');
    expect(() => service.parseSecretFromKey('nope')).toThrow('Invalid API key format');
    expect(() => service.parseSecretFromKey('a:onlyid')).toThrow('Invalid API key format');
    expect(() => service.parseIdFromKey('a:.secret')).toThrow('Invalid API key format');
    expect(() => service.parseSecretFromKey('a:key-1.')).toThrow('Invalid API key format');

    repo.getApiKeyWebsites.mockResolvedValue(['w1']);
    await expect(service.getApiKeyWebsites('a:key-1.secret')).resolves.toEqual(['w1']);
  });

  it('diffs and validates website access', async () => {
    const { service, repo } = setup();
    repo.getApiKeyWebsites.mockResolvedValue(['w1', 'old']);
    await service.changeApiKeyWebsites('key-1', ['w1', 'new']);
    expect(repo.addApiKeyWebsites).toHaveBeenCalledWith('key-1', ['new']);
    expect(repo.deleteApiKeyWebsites).toHaveBeenCalledWith('key-1', ['old']);

    await expect(service.validateWebsites(userDto({ role: 'ADMIN', websites: [] }), ['anything']))
      .resolves.toBeUndefined();
    await expect(service.validateWebsites(userDto({ websites: ['w1'] }), ['w1']))
      .resolves.toBeUndefined();
    await expect(service.validateWebsites(userDto({ websites: ['w1'] }), ['w2']))
      .rejects.toThrow('User does not have access');
    await expect(service.validateWebsites(userDto({ websites: ['w1'] }), 'w1' as any))
      .rejects.toThrow('Websites must be an array');
  });

  it('creates, updates, resets, and deletes API keys with permission checks', async () => {
    const { service, repo, encryption } = setup();
    const admin = userDto({ id: 'admin', role: 'ADMIN', websites: [] });
    const createDto = new CreateUpdateApiKeyDTO('My Key', 'VIEWER', true, ['w1']);

    const created = await service.create('user-1', userDto({ websites: ['w1'] }), admin, createDto);
    expect(created.toJSON()).toEqual(expect.objectContaining({
      message: 'Created API key', id: expect.any(String), key: expect.any(String)
    }));
    expect(repo.create).toHaveBeenCalled();
    const storedModel = repo.create.mock.calls[0][0];
    expect(storedModel.getKey()).not.toBe(created.key);
    await expect(encryption.decryptIfEncrypted(storedModel.getKey())).resolves.toBe(created.key);
    expect(repo.addApiKeyWebsites).toHaveBeenCalledWith(created.id, ['w1']);

    await expect(service.create('user-1', userDto(), admin, new CreateUpdateApiKeyDTO('K', 'BAD' as any, true, [])))
      .rejects.toThrow('Invalid role');
    await expect(service.create('user-1', userDto({ role: 'VIEWER', websites: [] }), admin, createDto))
      .rejects.toThrow('does not have access');
    await expect(service.create(
      'user-1', userDto({ role: 'VIEWER', websites: [] }), userDto({ role: 'VIEWER' }), new CreateUpdateApiKeyDTO('K', 'ADMIN', true, [])
    )).rejects.toThrow('higher role');

    repo.getApiKeyById.mockResolvedValue(apiKeyModel({ userId: 'user-1' }));
    await service.update('key-1', 'user-1', userDto(), admin, createDto);
    expect(repo.update).toHaveBeenCalled();
    expect(repo.addApiKeyWebsites).toHaveBeenCalledWith('key-1', ['w1']);
    await expect(service.update('key-1', 'other', userDto(), admin, createDto))
      .rejects.toThrow('API key does not exist');

    repo.updateKey.mockResolvedValue(undefined);
    const reset = await service.resetApiKey('key-1', 'user-1');
    expect(reset.toJSON()).toEqual(expect.objectContaining({
      message: 'Reset API key', id: 'key-1', key: expect.any(String)
    }));
    expect(repo.updateKey).toHaveBeenCalledWith('key-1', expect.any(String));
    const storedKey = repo.updateKey.mock.calls[0][1];
    expect(storedKey).not.toBe(reset.key);
    await expect(encryption.decryptIfEncrypted(storedKey)).resolves.toBe(reset.key);

    await service.delete('key-1', 'user-1');
    expect(repo.delete).toHaveBeenCalledWith('key-1');
    await service.removeWebsiteAccess('w1');
    expect(repo.removeWebsiteAccess).toHaveBeenCalledWith('w1');
  });
});

describe('SessionService', () => {
  function setup() {
    const userService = { getUser: vi.fn() };
    const userCache = { getCachedUser: vi.fn() };
    const redis = {
      getCache: vi.fn(),
      setCache: vi.fn(),
      clearCache: vi.fn(),
      clearAllCacheWithPrefix: vi.fn()
    };
    const cookie = { get: vi.fn() };
    const service = new SessionService(
      userService as any, userCache as any, redis as any, cookie as any
    );
    return { service, userService, userCache, redis, cookie };
  }

  it('resolves auth tokens from header or cookie', async () => {
    const { service, cookie } = setup();
    const headerReq = mockRequest({}, { authorization: 'Bearer key' });
    await expect(service.getAuthToken(headerReq)).resolves.toEqual({ type: 'apikey', token: 'key' });

    cookie.get.mockResolvedValue('session-token');
    const cookieReq = mockRequest();
    await expect(service.getAuthToken(cookieReq)).resolves.toEqual({ type: 'cookie', token: 'session-token' });

    cookie.get.mockResolvedValue(null);
    await expect(service.getAuthToken(mockRequest({}, { authorization: 'Basic nope' }))).resolves.toBeNull();
  });

  it('loads sessions and handles malformed data', async () => {
    const { service, redis } = setup();
    redis.getCache.mockResolvedValue(JSON.stringify({ user: 'user-1', sso: true }));
    await expect(service.getSession('token')).resolves.toEqual({ user: 'user-1', sso: true });
    expect(redis.getCache).toHaveBeenCalledWith('session:token');

    redis.getCache.mockResolvedValue(null);
    await expect(service.getSession('token')).resolves.toBeNull();
    redis.getCache.mockResolvedValue('{bad');
    await expect(service.getSession('token')).resolves.toBeNull();
  });

  it('loads session users from cache or user service', async () => {
    const { service, redis, userCache, userService } = setup();
    redis.getCache.mockResolvedValue(JSON.stringify({ user: 'user-1', sso: false }));
    userCache.getCachedUser.mockResolvedValue(userDto());
    await expect(service.getSessionUser('token')).resolves.toMatchObject({ id: 'user-1' });
    expect(userService.getUser).not.toHaveBeenCalled();

    userCache.getCachedUser.mockResolvedValue(null);
    userService.getUser.mockResolvedValue(userDto({ id: 'user-1' }));
    await expect(service.getSessionUser('token')).resolves.toMatchObject({ id: 'user-1' });
    expect(userService.getUser).toHaveBeenCalledWith('user-1');

    redis.getCache.mockResolvedValue(null);
    await expect(service.getSessionUser('token')).resolves.toBeNull();
  });

  it('creates and deletes sessions with prefixed keys', async () => {
    const { service, redis } = setup();
    const token = await service.createSession('user-1');
    expect(token).toMatch(/^user-1:.+$/);
    expect(redis.setCache).toHaveBeenCalledWith(
      `session:${token}`, JSON.stringify({ user: 'user-1', sso: false }), 86400
    );

    await service.deleteSession(token);
    expect(redis.clearCache).toHaveBeenCalledWith(`session:${token}`);

    const filter = (key: string) => !key.endsWith('x');
    await service.deleteAllSessionsFor('user-1', filter);
    expect(redis.clearAllCacheWithPrefix).toHaveBeenCalledWith('session:user-1:', filter);
  });
});
