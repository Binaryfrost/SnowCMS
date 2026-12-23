import { describe, expect, it, vi } from 'vitest';
import CreateCollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CreateCollectionDTO';
import CollectionService from '../../../../src/server/modules/collection/CollectionService';
import { HookRegistry } from '../../../../src/server/plugins/hooks';
import { paged } from '../../helpers/mocks';
import { collectionDto as dto, collectionModel } from '../../helpers/builders';

function setup() {
  const collectionRepo = {
    getAllCollections: vi.fn(),
    getCollection: vi.fn(),
    getCollectionForWebsite: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    clearInputReferences: vi.fn(),
    withTransaction: vi.fn()
  };
  const inputRepo = { deleteAllForCollection: vi.fn(), withTransaction: vi.fn() };
  const entryRepo = { deleteAllForCollection: vi.fn(), withTransaction: vi.fn() };
  const draftRepo = { deleteAllForCollection: vi.fn(), withTransaction: vi.fn() };
  const transaction = { run: vi.fn((cb: any) => cb('trx')) };
  const service = new CollectionService(
    collectionRepo as any,
    inputRepo as any,
    entryRepo as any,
    draftRepo as any,
    transaction as any
  );
  return { service, collectionRepo, inputRepo, entryRepo, draftRepo, transaction };
}

describe('CollectionService', () => {
  it('lists and maps paginated collections', async () => {
    const { service, collectionRepo } = setup();
    collectionRepo.getAllCollections.mockResolvedValue(paged([collectionModel()], 3));

    const result = await service.getAllCollections('w1', { page: 2, limit: 5 });

    expect(collectionRepo.getAllCollections).toHaveBeenCalledWith('w1', { page: 2, limit: 5 });
    expect(result.toJSON()).toEqual({
      _metadata: { page: 2, pages: 3 },
      collections: [{
        id: 'c1',
        websiteId: 'w1',
        name: 'Posts',
        callHook: false,
        title: null,
        slug: null,
        backdatingEnabled: false
      }]
    });
  });

  it('gets collections with and without website scoping', async () => {
    const { service, collectionRepo } = setup();
    collectionRepo.getCollection.mockResolvedValue(null);
    await expect(service.getCollection('c1')).resolves.toBeNull();

    collectionRepo.getCollection.mockResolvedValue(collectionModel());
    await expect(service.getCollection('c1')).resolves.toMatchObject({ id: 'c1' });

    collectionRepo.getCollectionForWebsite.mockResolvedValue(null);
    await expect(service.getCollectionForWebsite('c1', 'w1')).rejects.toThrow('Collection not found');

    collectionRepo.getCollectionForWebsite.mockResolvedValue(collectionModel());
    await expect(service.getCollectionForWebsite('c1', 'w1')).resolves.toMatchObject({ id: 'c1' });
  });

  it('runs create hooks and stores the model', async () => {
    const { service, collectionRepo } = setup();
    const events: string[] = [];
    HookRegistry.set('beforeCollectionCreateHook', [({ collection }: any) => {
      events.push('before');
      // eslint-disable-next-line no-param-reassign
      collection.name = 'Changed';
    }]);
    HookRegistry.set('afterCollectionCreateHook', [() => { events.push('after'); }]);

    const id = await service.create('w1', new CreateCollectionDTO('Posts', false));

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(events).toEqual(['before', 'after']);
    const model = collectionRepo.create.mock.calls[0][0];
    expect(model.getName()).toBe('Changed');
    expect(model.getWebsiteId()).toBe('w1');
  });

  it('updates scoped collections and rejects mismatches', async () => {
    const { service, collectionRepo } = setup();
    const update = {
      name: 'Updated', callHook: true, title: 'i1', slug: 'i2', backdatingEnabled: true
    };
    collectionRepo.getCollection.mockResolvedValue(collectionModel());
    const before = vi.fn();
    HookRegistry.set('beforeCollectionModifyHook', [before]);

    await service.update('c1', update as any, 'w1');

    expect(before).toHaveBeenCalledWith(expect.objectContaining({
      collection: expect.objectContaining({ id: 'c1', name: 'Updated', title: 'i1', slug: 'i2' })
    }));
    expect(collectionRepo.update).toHaveBeenCalled();
    expect(collectionRepo.update.mock.calls[0][0].shouldCallHook()).toBe(true);

    collectionRepo.getCollection.mockResolvedValue(null);
    await expect(service.update('missing', update as any, 'w1')).rejects.toThrow('Collection not found');
    collectionRepo.getCollection.mockResolvedValue(collectionModel({ websiteId: 'w2' }));
    await expect(service.update('c1', update as any, 'w1')).rejects.toThrow('Collection not found');
  });

  it('fires delete after-hook only after the transaction commits', async () => {
    const { service, transaction } = setup();
    const events: string[] = [];
    transaction.run.mockImplementation(async (cb: any) => {
      const result = await cb('trx');
      events.push('committed');
      return result;
    });
    HookRegistry.set('afterCollectionDeleteHook', [() => { events.push('after'); }]);
    vi.spyOn(service as any, 'deleteInTransaction').mockResolvedValue(dto());

    await service.delete('c1', 'w1');

    expect(events).toEqual(['committed', 'after']);
    expect((service as any).deleteInTransaction).toHaveBeenCalledWith('trx', 'c1', 'w1');
  });

  it('deletes a collection and its children in a transaction', async () => {
    const { service, collectionRepo, inputRepo, entryRepo, draftRepo } = setup();
    collectionRepo.withTransaction.mockReturnValue(collectionRepo);
    inputRepo.withTransaction.mockReturnValue(inputRepo);
    entryRepo.withTransaction.mockReturnValue(entryRepo);
    draftRepo.withTransaction.mockReturnValue(draftRepo);
    collectionRepo.getCollection.mockResolvedValue(collectionModel());
    const before = vi.fn();
    HookRegistry.set('beforeCollectionDeleteHook', [before]);

    const result = await service.deleteInTransaction('trx' as any, 'c1', 'w1');

    expect(result).toMatchObject({ id: 'c1' });
    expect(before).toHaveBeenCalledWith({ collection: expect.objectContaining({ id: 'c1' }) });
    expect(draftRepo.deleteAllForCollection).toHaveBeenCalledWith('c1');
    expect(entryRepo.deleteAllForCollection).toHaveBeenCalledWith('c1');
    expect(collectionRepo.clearInputReferences).toHaveBeenCalledWith('c1');
    expect(inputRepo.deleteAllForCollection).toHaveBeenCalledWith('c1');
    expect(collectionRepo.delete).toHaveBeenCalledWith('c1', 'w1');
    expect(collectionRepo.clearInputReferences.mock.invocationCallOrder[0])
      .toBeLessThan(collectionRepo.delete.mock.invocationCallOrder[0]);
  });

  it('rejects deleting a collection outside the expected website', async () => {
    const { service, collectionRepo } = setup();
    collectionRepo.withTransaction.mockReturnValue(collectionRepo);
    collectionRepo.getCollection.mockResolvedValue(collectionModel({ websiteId: 'w2' }));
    await expect(service.deleteInTransaction('trx' as any, 'c1', 'w1'))
      .rejects.toThrow('Collection not found');
    expect(collectionRepo.delete).not.toHaveBeenCalled();
  });
});
