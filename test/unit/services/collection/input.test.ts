import { beforeEach, describe, expect, it, vi } from 'vitest';
import CreateUpdateCollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CreateUpdateCollectionInputDTO';
import CollectionInputService from '../../../../src/server/modules/collection/input/CollectionInputService';
import InputRegistry from '../../../../src/common/InputRegistry';
import { HookRegistry } from '../../../../src/server/plugins/hooks';
import { collectionDto, inputModel, websiteDto } from '../../helpers/builders';

function setup() {
  const collectionService = {
    getCollection: vi.fn().mockResolvedValue(collectionDto()),
    getCollectionInTransaction: vi.fn().mockResolvedValue(collectionDto()),
    removeInputReferencesInTransaction: vi.fn().mockResolvedValue(undefined)
  };
  const inputRepo = {
    getAllCollectionInputs: vi.fn(),
    getCollectionInput: vi.fn(),
    getCollectionInputForCollection: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    reorder: vi.fn(),
    delete: vi.fn(),
    withTransaction: vi.fn()
  };
  const websiteService = {
    getWebsite: vi.fn().mockResolvedValue(websiteDto())
  };
  const transaction = {
    run: vi.fn(async (cb: any) => cb('trx'))
  };
  const security = { shouldBlockUrl: vi.fn() };
  inputRepo.withTransaction.mockReturnValue(inputRepo);
  const service = new CollectionInputService(
    collectionService as any,
    inputRepo as any,
    websiteService as any,
    transaction as any,
    security as any
  );
  return {
    service, collectionService, inputRepo, websiteService, transaction, security
  };
}

const inputDto = {
  name: 'Title',
  description: 'Desc',
  fieldName: 'title',
  input: 'text',
  inputConfig: { maxLength: 10 },
  required: true
};

describe('CollectionInputService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists and maps collection inputs', async () => {
    const { service, inputRepo, collectionService } = setup();
    inputRepo.getAllCollectionInputs.mockResolvedValue([inputModel()]);

    const result = await service.getAllCollectionInputs('c1');
    expect(collectionService.getCollection).not.toHaveBeenCalled();
    expect(result.toJSON()).toEqual({
      inputs: [{
        id: 'i1',
        collectionId: 'c1',
        input: 'text',
        name: 'Title',
        fieldName: 'title',
        description: '',
        required: true,
        inputConfig: { maxLength: 0 }
      }]
    });

    await expect(service.getAllCollectionInputs('c1', 'w1')).resolves.toBeDefined();
    expect(collectionService.getCollection).toHaveBeenCalledWith('c1');

    collectionService.getCollection.mockResolvedValue(collectionDto('c1', 'w2'));
    await expect(service.getAllCollectionInputs('c1', 'w1')).rejects.toThrow('Collection not found');
  });

  it('gets inputs with optional collection scoping', async () => {
    const { service, inputRepo } = setup();
    inputRepo.getCollectionInputForCollection.mockResolvedValue(inputModel());
    await expect(service.getCollectionInput('i1', 'c1')).resolves.toMatchObject({ id: 'i1' });

    inputRepo.getCollectionInputForCollection.mockResolvedValue(null);
    await expect(service.getCollectionInput('i1', 'c1')).rejects.toThrow('Collection Input not found');

    inputRepo.getCollectionInput.mockResolvedValue(inputModel());
    await expect(service.getCollectionInput('i1')).resolves.toMatchObject({ id: 'i1' });
  });

  it('creates inputs with registry settings, validation, and hooks', async () => {
    const { service, inputRepo, websiteService } = setup();
    const registryInput = {
      defaultSettings: { maxLength: 5 },
      isAllowed: vi.fn(() => true),
      validateSettings: vi.fn()
    };
    const getInput = vi.spyOn(InputRegistry, 'getInput').mockReturnValue(registryInput as any);
    const events: string[] = [];
    HookRegistry.set('beforeCollectionInputCreateHook', [({ collectionInput }: any) => {
      events.push('before');
      // eslint-disable-next-line no-param-reassign
      collectionInput.name = 'Hook Changed';
    }]);
    HookRegistry.set('afterCollectionInputCreateHook', [() => { events.push('after'); }]);

    const id = await service.create(
      'c1',
      CreateUpdateCollectionInputDTO.fromJSON(inputDto),
      'w1',
      {} as any
    );

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(getInput).toHaveBeenCalledWith('text');
    expect(registryInput.isAllowed).toHaveBeenCalled();
    expect(registryInput.validateSettings).toHaveBeenCalledWith(
      { maxLength: 10 }, {}
    );
    expect(websiteService.getWebsite).toHaveBeenCalledWith('w1');
    expect(events).toEqual(['before', 'after']);
    const model = inputRepo.create.mock.calls[0][0];
    expect(model.getName()).toBe('Hook Changed');
    expect(model.getInputConfig()).toEqual({ maxLength: 10 });
  });

  it('rejects invalid registry inputs, forbidden inputs, and missing websites', async () => {
    const { service, websiteService } = setup();
    const dto = CreateUpdateCollectionInputDTO.fromJSON(inputDto);
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue(undefined);
    await expect(service.create('c1', dto, 'w1', {} as any)).rejects.toThrow('does not exist');

    const forbidden = { defaultSettings: {}, isAllowed: vi.fn(() => false) };
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue(forbidden as any);
    await expect(service.create('c1', dto, 'w1', {} as any)).rejects.toThrow('permission');

    vi.spyOn(InputRegistry, 'getInput').mockReturnValue({ defaultSettings: {}, isAllowed: () => true } as any);
    websiteService.getWebsite.mockResolvedValue(null);
    await expect(service.create('c1', dto, 'w1', {} as any)).rejects.toThrow('Website not found');
  });

  it('updates scoped inputs and rejects missing ones before hooks', async () => {
    const { service, inputRepo } = setup();
    vi.spyOn(InputRegistry, 'getInput').mockReturnValue({ defaultSettings: {} } as any);
    inputRepo.getCollectionInputForCollection.mockResolvedValue(inputModel());
    const before = vi.fn();
    HookRegistry.set('beforeCollectionInputModifyHook', [before]);
    const dto = CreateUpdateCollectionInputDTO.fromJSON(inputDto);

    await service.update('i1', 'c1', dto, 'w1', {} as any);

    expect(inputRepo.getCollectionInputForCollection).toHaveBeenCalledWith('i1', 'c1');
    expect(before).toHaveBeenCalledWith({ collectionInput: expect.objectContaining({ id: 'i1' }) });
    expect(inputRepo.update).toHaveBeenCalled();

    inputRepo.getCollectionInputForCollection.mockResolvedValue(null);
    await expect(service.update('i1', 'c1', dto, 'w1', {} as any))
      .rejects.toThrow('Collection Input not found');
  });

  it('reorders inputs after verifying the collection and delegates scoping to the repo', async () => {
    const { service, inputRepo, collectionService } = setup();
    await service.reorder('i1', 'c1', 'w1', 2);
    expect(inputRepo.reorder).toHaveBeenCalledWith('i1', 'c1', 2);

    collectionService.getCollection.mockResolvedValue(collectionDto('c1', 'w2'));
    await expect(service.reorder('i1', 'c1', 'w1', 1)).rejects.toThrow('Collection not found');
  });

  it('deletes input references and inputs in one transaction and fires hooks', async () => {
    const { service, inputRepo, collectionService } = setup();
    inputRepo.getCollectionInputForCollection.mockResolvedValue(inputModel());
    inputRepo.withTransaction.mockReturnValue(inputRepo);
    const events: string[] = [];
    HookRegistry.set('beforeCollectionInputDeleteHook', [() => { events.push('before'); }]);
    HookRegistry.set('afterCollectionInputDeleteHook', [() => { events.push('after'); }]);

    await service.delete('i1', 'c1', 'w1');

    expect(inputRepo.getCollectionInputForCollection).toHaveBeenCalledWith('i1', 'c1');
    expect(collectionService.removeInputReferencesInTransaction).toHaveBeenCalledWith('trx', 'i1');
    expect(inputRepo.delete).toHaveBeenCalledWith('i1', 'c1');
    expect(events).toEqual(['before', 'after']);
  });

  it('rejects deleting or updating with a mismatched collection', async () => {
    const { service, inputRepo } = setup();
    inputRepo.getCollectionInputForCollection.mockResolvedValue(null);
    const dto = CreateUpdateCollectionInputDTO.fromJSON(inputDto);
    await expect(service.delete('i1', 'c1', 'w1')).rejects.toThrow('Collection Input not found');
    await expect(service.update('i1', 'c1', dto, 'w1', {} as any))
      .rejects.toThrow('Collection Input not found');
  });
});
