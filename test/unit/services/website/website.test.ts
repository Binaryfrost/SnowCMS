import { describe, expect, it, vi } from 'vitest';
import CreateUpdateWebsiteDTO from '@binaryfrost/snowcms-client/dto/website/CreateUpdateWebsiteDTO';
import WebsiteService from '../../../../src/server/modules/website/WebsiteService';
import EncryptionService from '../../../../src/server/modules/common/EncryptionService';
import NotFoundError from '../../../../src/common/errors/base/NotFoundError';
import { HookRegistry } from '../../../../src/server/plugins/hooks';
import { collectionDto, userDto, websiteModel } from '../../helpers/builders';
import { mockConfig, paged } from '../../helpers/mocks';

function setup() {
  const websiteRepo = {
    getAllWebsites: vi.fn(),
    getWebsitesWithIds: vi.fn(),
    getWebsite: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    withTransaction: vi.fn()
  };
  const collectionService = {
    getAllCollections: vi.fn(),
    getAllCollectionsInTransaction: vi.fn(),
    deleteInTransaction: vi.fn()
  };
  const mediaService = {
    isEnabled: vi.fn().mockReturnValue(true),
    deleteAllMediaFilesForWebsite: vi.fn().mockResolvedValue(undefined),
    deleteAllMediaForWebsiteInTransaction: vi.fn().mockResolvedValue(undefined)
  };
  const mediaSettingsService = {
    deleteMediaSettingsForWebsiteInTransaction: vi.fn().mockResolvedValue(undefined)
  };
  const userService = {
    getUserIdsForWebsiteInTransaction: vi.fn().mockResolvedValue([]),
    removeWebsiteAccessInTransaction: vi.fn().mockResolvedValue(undefined)
  };
  const apiKeyService = {
    removeWebsiteAccessInTransaction: vi.fn().mockResolvedValue(undefined)
  };
  const transaction = { run: vi.fn(async (cb: any) => cb('trx')) };
  const userCache = { invalidateCachedUser: vi.fn().mockResolvedValue(undefined) };
  const encryption = new EncryptionService(mockConfig());
  websiteRepo.withTransaction.mockReturnValue(websiteRepo);
  const service = new WebsiteService(
    websiteRepo as any,
    collectionService as any,
    mediaService as any,
    mediaSettingsService as any,
    userService as any,
    apiKeyService as any,
    transaction as any,
    userCache as any,
    encryption
  );
  return {
    encryption,
    service,
    websiteRepo,
    collectionService,
    mediaService,
    mediaSettingsService,
    userService,
    apiKeyService,
    transaction,
    userCache
  };
}

describe('WebsiteService', () => {
  it('gets and maps websites and paginated lists', async () => {
    const { service, websiteRepo, encryption } = setup();
    websiteRepo.getWebsite.mockResolvedValue(null);
    await expect(service.getWebsite('w1')).resolves.toBeNull();

    websiteRepo.getWebsite.mockResolvedValue(websiteModel('w1', 'Site', 'https://hook'));
    await expect(service.getWebsite('w1')).resolves.toMatchObject({
      id: 'w1', name: 'Site', hook: 'https://hook'
    });

    const encryptedHook = await encryption.encryptAsString('https://encrypted-hook');
    websiteRepo.getWebsite.mockResolvedValue(websiteModel('w1', 'Site', encryptedHook));
    await expect(service.getWebsite('w1')).resolves.toMatchObject({
      id: 'w1', name: 'Site', hook: 'https://encrypted-hook'
    });

    websiteRepo.getAllWebsites.mockResolvedValue(paged([websiteModel()], 2));
    const result = await service.getAllWebsites({ page: 2 });
    expect(result.toJSON()).toEqual({
      _metadata: { page: 2, pages: 2 },
      websites: [{ id: 'w1', name: 'Website', hook: undefined }]
    });
  });

  it('returns null and logs an error when a hook cannot be decrypted', async () => {
    const { service, websiteRepo } = setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const otherEncryption = new EncryptionService(mockConfig({
      getSecret: vi.fn().mockReturnValue('other-secret')
    }));
    const encryptedHook = await otherEncryption.encryptAsString('https://hook');
    websiteRepo.getWebsite.mockResolvedValue(websiteModel('w1', 'Site', encryptedHook));

    await expect(service.getWebsite('w1')).resolves.toMatchObject({
      id: 'w1', name: 'Site', hook: null
    });
    expect(error).toHaveBeenCalledWith(
      'Failed to decrypt website hook:',
      expect.any(Error)
    );

    error.mockRestore();
  });

  it('lists all websites for admins and only accessible websites for other roles', async () => {
    const { service, websiteRepo } = setup();
    websiteRepo.getAllWebsites.mockResolvedValue(paged([websiteModel()]));
    websiteRepo.getWebsitesWithIds.mockResolvedValue(paged([websiteModel('w1')]));

    await service.getAllWebsitesAccessibleBy(userDto({ role: 'ADMIN', websites: [] }));
    expect(websiteRepo.getAllWebsites).toHaveBeenCalled();

    await service.getAllWebsitesAccessibleBy(userDto({ websites: ['w1'] }));
    expect(websiteRepo.getWebsitesWithIds).toHaveBeenCalledWith(['w1'], undefined);
  });

  it('creates a website with before/after hooks', async () => {
    const { service, websiteRepo, encryption } = setup();
    const events: string[] = [];
    HookRegistry.set('beforeWebsiteCreateHook', [({ website }: any) => {
      events.push('before');
      // eslint-disable-next-line no-param-reassign
      website.name = 'Changed';
    }]);
    HookRegistry.set('afterWebsiteCreateHook', [() => { events.push('after'); }]);

    const id = await service.create(CreateUpdateWebsiteDTO.fromJSON({
      name: 'Site', hook: 'https://hook'
    }));

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(events).toEqual(['before', 'after']);
    const model = websiteRepo.create.mock.calls[0][0];
    expect(model.getName()).toBe('Changed');
    expect(model.getHook()).not.toBe('https://hook');
    await expect(encryption.decryptIfEncrypted(model.getHook())).resolves.toBe('https://hook');
  });

  it('updates existing websites and rejects missing ones', async () => {
    const { service, websiteRepo } = setup();
    const before = vi.fn();
    const after = vi.fn();
    HookRegistry.set('beforeWebsiteModifyHook', [before]);
    HookRegistry.set('afterWebsiteModifyHook', [after]);
    websiteRepo.getWebsite.mockResolvedValue(websiteModel());

    await service.update('w1', CreateUpdateWebsiteDTO.fromJSON({ name: 'Updated', hook: null }));

    expect(before).toHaveBeenCalledWith({ website: expect.objectContaining({ id: 'w1', name: 'Updated' }) });
    expect(websiteRepo.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'w1' }));
    expect(after).toHaveBeenCalledWith({ website: expect.objectContaining({ name: 'Updated' }) });

    websiteRepo.getWebsite.mockResolvedValue(null);
    await expect(service.update('missing', CreateUpdateWebsiteDTO.fromJSON({
      name: 'x', hook: null
    }))).rejects.toThrow('Website not found');
  });

  it('cascades deletion in a transaction, invalidates cache, and applies hooks after commit', async () => {
    const {
      service, websiteRepo, collectionService, mediaService,
      mediaSettingsService, userService, apiKeyService, transaction, userCache
    } = setup();
    const events: string[] = [];
    websiteRepo.getWebsite.mockResolvedValue(websiteModel());
    websiteRepo.withTransaction.mockReturnValue(websiteRepo);
    collectionService.getAllCollectionsInTransaction.mockResolvedValue({
      _metadata: { page: 1, pages: 1 },
      collections: [{ id: 'c1' }]
    });
    collectionService.deleteInTransaction.mockImplementation(async () => {
      events.push('deleteCollectionTx');
      return collectionDto('c1', 'w1');
    });
    userService.getUserIdsForWebsiteInTransaction.mockResolvedValue(['u1', 'u2']);
    transaction.run.mockImplementation(async (cb: any) => {
      const result = await cb('trx');
      events.push('committed');
      return result;
    });
    HookRegistry.set('afterCollectionDeleteHook', [() => { events.push('afterCollection'); }]);
    HookRegistry.set('afterWebsiteDeleteHook', [() => { events.push('afterWebsite'); }]);

    await service.delete('w1');

    expect(events).toEqual(['deleteCollectionTx', 'committed', 'afterCollection', 'afterWebsite']);
    expect(collectionService.deleteInTransaction).toHaveBeenCalledWith('trx', 'c1', 'w1');
    expect(mediaService.deleteAllMediaForWebsiteInTransaction).toHaveBeenCalledWith('trx', 'w1');
    expect(mediaSettingsService.deleteMediaSettingsForWebsiteInTransaction).toHaveBeenCalledWith('trx', 'w1');
    expect(userService.removeWebsiteAccessInTransaction).toHaveBeenCalledWith('trx', 'w1');
    expect(apiKeyService.removeWebsiteAccessInTransaction).toHaveBeenCalledWith('trx', 'w1');
    expect(websiteRepo.delete).toHaveBeenCalledWith('w1');
    expect(userCache.invalidateCachedUser).toHaveBeenCalledWith('u1');
    expect(userCache.invalidateCachedUser).toHaveBeenCalledWith('u2');
    expect(mediaService.deleteAllMediaFilesForWebsite).toHaveBeenCalledWith('w1');
  });

  it('gathers collection IDs across pages and skips S3 cleanup when media is disabled', async () => {
    const { service, websiteRepo, collectionService, mediaService } = setup();
    websiteRepo.getWebsite.mockResolvedValue(websiteModel());
    websiteRepo.withTransaction.mockReturnValue(websiteRepo);
    mediaService.isEnabled.mockReturnValue(false);
    collectionService.getAllCollectionsInTransaction
      .mockResolvedValueOnce({ _metadata: { pages: 2 }, collections: [{ id: 'c1' }] })
      .mockResolvedValueOnce({ _metadata: { pages: 2 }, collections: [{ id: 'c2' }] });
    collectionService.deleteInTransaction.mockResolvedValue(collectionDto());

    await service.delete('w1');

    expect(collectionService.getAllCollectionsInTransaction).toHaveBeenNthCalledWith(
      1, 'trx', 'w1', { limit: 100, page: 1 }
    );
    expect(collectionService.getAllCollectionsInTransaction).toHaveBeenNthCalledWith(
      2, 'trx', 'w1', { limit: 100, page: 2 }
    );
    expect(collectionService.deleteInTransaction).toHaveBeenCalledTimes(2);
    expect(mediaService.deleteAllMediaFilesForWebsite).not.toHaveBeenCalled();
  });

  it('logs S3 cleanup failures without failing website deletion', async () => {
    const { service, websiteRepo, collectionService, mediaService } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    websiteRepo.getWebsite.mockResolvedValue(websiteModel());
    websiteRepo.withTransaction.mockReturnValue(websiteRepo);
    collectionService.getAllCollectionsInTransaction.mockResolvedValue({
      _metadata: { pages: 0 }, collections: []
    });
    mediaService.deleteAllMediaFilesForWebsite.mockRejectedValue(new Error('s3 down'));

    await expect(service.delete('w1')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(
      'Failed to delete media files for website w1: Error: s3 down'
    ));
  });


  it('runs before-delete hooks before the transaction and skips removed collections', async () => {
    const { service, websiteRepo, collectionService, transaction } = setup();
    const events: string[] = [];
    websiteRepo.getWebsite.mockResolvedValue(websiteModel());
    websiteRepo.withTransaction.mockReturnValue(websiteRepo);
    collectionService.getAllCollectionsInTransaction.mockResolvedValue({
      _metadata: { pages: 1 },
      collections: [{ id: 'c1' }, { id: 'c2' }]
    });
    collectionService.deleteInTransaction.mockImplementation(async (_trx: any, id: string) => {
      if (id === 'c1') throw new NotFoundError('Collection not found');
      events.push('deleteCollection');
      return collectionDto(id, 'w1');
    });
    transaction.run.mockImplementation(async (cb: any) => {
      events.push('transaction');
      return cb('trx');
    });
    HookRegistry.set('beforeWebsiteDeleteHook', [() => { events.push('before'); }]);

    await service.delete('w1');

    expect(events.indexOf('before')).toBeLessThan(events.indexOf('transaction'));
    expect(events).toContain('deleteCollection');
  });

  it('rejects deleting a missing website', async () => {
    const { service, websiteRepo } = setup();
    websiteRepo.getWebsite.mockResolvedValue(null);
    await expect(service.delete('missing')).rejects.toThrow('Website not found');
  });
});
