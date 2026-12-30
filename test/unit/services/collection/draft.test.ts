import { beforeEach, describe, expect, it, vi } from 'vitest';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import CollectionInputListDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputListDTO';
import CreateUpdateCollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CreateUpdateCollectionEntryDraftDTO';
import CollectionEntryDraftService from '../../../../src/server/modules/collection/entry/draft/CollectionEntryDraftService';
import { CollectionEntryDraftSummaryModel } from '../../../../src/server/modules/collection/entry/draft/CollectionEntryDraftModel';
import { HookRegistry } from '../../../../src/server/plugins/hooks';
import { collectionDto, draftModel } from '../../helpers/builders';
import { paged } from '../../helpers/mocks';

function setup() {
  const draftRepo = {
    getAllDrafts: vi.fn(),
    getDraftForCollection: vi.fn().mockResolvedValue(draftModel()),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    withTransaction: vi.fn()
  };
  const collectionService = {
    getCollection: vi.fn().mockResolvedValue(collectionDto()),
    getCollectionInTransaction: vi.fn().mockResolvedValue(collectionDto())
  };
  const inputService = {
    getAllCollectionInputs: vi.fn().mockResolvedValue(new CollectionInputListDTO([
      new CollectionInputDTO('i1', 'c1', 'text', 'Title', 'title', '', true, {})
    ]))
  };
  const entryService = { entryExists: vi.fn().mockResolvedValue(true) };
  const time = { timestampSec: vi.fn(() => 500) };
  const transaction = { run: vi.fn(async (cb: any) => cb('trx')) };
  draftRepo.withTransaction.mockReturnValue(draftRepo);
  const service = new CollectionEntryDraftService(
    draftRepo as any,
    collectionService as any,
    inputService as any,
    entryService as any,
    time as any,
    transaction as any
  );
  return { service, draftRepo, collectionService, inputService, entryService, time, transaction };
}

describe('CollectionEntryDraftService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists drafts scoped by website and computes the title field', async () => {
    const { service, draftRepo, inputService, collectionService } = setup();
    collectionService.getCollection.mockResolvedValue(
      new CollectionDTO('c1', 'w1', 'Posts', false, 'i1', null, false)
    );
    const model = new CollectionEntryDraftSummaryModel(
      'd1', null, 'c1', 100, 200, 'My Draft'
    );
    draftRepo.getAllDrafts.mockResolvedValue(paged([model], 2));

    const dto = await service.getAllDrafts('c1', 'w1', 'search', 'e1', { page: 2 });
    expect(draftRepo.getAllDrafts).toHaveBeenCalledWith('c1', 'search', 'title', 'e1', { page: 2 });
    expect(dto.toJSON()).toEqual({
      _metadata: { page: 2, pages: 2 },
      drafts: [{
        id: 'd1',
        entryId: null,
        collectionId: 'c1',
        createdAt: 100,
        updatedAt: 200,
        title: 'My Draft'
      }]
    });
    expect(inputService.getAllCollectionInputs).toHaveBeenCalledWith('c1');
  });

  it('gets drafts with mapped input data', async () => {
    const { service, draftRepo } = setup();
    const dto = await service.getDraft('d1', 'c1', 'w1');
    expect(draftRepo.getDraftForCollection).toHaveBeenCalledWith('d1', 'c1');
    expect(dto.toJSON()).toEqual({
      id: 'd1',
      entryId: null,
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: [{ entryId: null, inputId: 'i1', data: 'Draft' }]
    });

    draftRepo.getDraftForCollection.mockResolvedValue(null);
    await expect(service.getDraft('missing', 'c1', 'w1')).rejects.toThrow('Draft not found');
  });

  it('creates drafts with key validation, existing entry check, and hooks', async () => {
    const { service, draftRepo, entryService, time } = setup();
    const events: string[] = [];
    HookRegistry.set('afterCollectionEntryDraftCreateHook', [() => { events.push('after'); }]);
    HookRegistry.set('beforeCollectionEntryDraftCreateHook', [({ collectionEntryDraft }: any) => {
      events.push('before');
      // eslint-disable-next-line no-param-reassign
      collectionEntryDraft.data = { title: 'Changed' };
    }]);
    const data = CreateUpdateCollectionEntryDraftDTO.fromJSON({ data: { title: 'Draft' } });

    const id = await service.create('c1', 'w1', data, 'e1');
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(entryService.entryExists).toHaveBeenCalledWith('e1', 'c1', 'w1');
    expect(time.timestampSec).toHaveBeenCalled();
    expect(draftRepo.create).toHaveBeenCalled();
    expect(events).toEqual(['before', 'after']);
    expect(draftRepo.create.mock.calls[0][0].getData()).toEqual({ title: 'Changed' });

    await expect(service.create('c1', 'w1', CreateUpdateCollectionEntryDraftDTO.fromJSON({
      data: { unknown: 'x' }
    }))).rejects.toThrow('do not reference');

    entryService.entryExists.mockResolvedValue(false);
    await expect(service.create('c1', 'w1', data, 'missing-entry'))
      .rejects.toThrow('Collection Entry with that ID not found');
  });

  it('updates scoped drafts and validates keys', async () => {
    const { service, draftRepo, collectionService } = setup();
    const before = vi.fn();
    HookRegistry.set('beforeCollectionEntryDraftModifyHook', [before]);
    const data = CreateUpdateCollectionEntryDraftDTO.fromJSON({ data: { title: 'Updated' } });

    await service.update('d1', 'c1', 'w1', data);
    expect(draftRepo.getDraftForCollection).toHaveBeenCalledWith('d1', 'c1');
    expect(before).toHaveBeenCalledWith({
      collectionEntryDraft: expect.objectContaining({ id: 'd1', data: { title: 'Updated' } })
    });
    expect(draftRepo.update).toHaveBeenCalled();

    collectionService.getCollection.mockResolvedValue(collectionDto('c1', 'w2'));
    await expect(service.update('d1', 'c1', 'w1', data)).rejects.toThrow('Collection not found');
    collectionService.getCollection.mockResolvedValue(collectionDto());

    draftRepo.getDraftForCollection.mockResolvedValue(null);
    await expect(service.update('missing', 'c1', 'w1', data))
      .rejects.toThrow('Collection Entry Draft not found');
  });

  it('deletes scoped drafts with hooks', async () => {
    const { service, draftRepo } = setup();
    const events: string[] = [];
    HookRegistry.set('beforeCollectionEntryDraftDeleteHook', [() => { events.push('before'); }]);
    HookRegistry.set('afterCollectionEntryDraftDeleteHook', [() => { events.push('after'); }]);

    await service.delete('d1', 'c1', 'w1');
    expect(draftRepo.getDraftForCollection).toHaveBeenCalledWith('d1', 'c1');
    expect(draftRepo.delete).toHaveBeenCalledWith('d1', 'c1');
    expect(events).toEqual(['before', 'after']);

    draftRepo.getDraftForCollection.mockResolvedValue(null);
    await expect(service.delete('missing', 'c1', 'w1')).rejects.toThrow('Draft not found');
  });
});
