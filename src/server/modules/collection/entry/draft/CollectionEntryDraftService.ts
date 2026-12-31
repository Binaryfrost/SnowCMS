import type { Knex } from 'knex';
import CollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftDTO';
import CollectionEntryDraftListDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftListDTO';
import CollectionEntryDraftSummaryDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftSummaryDTO';
import CollectionEntryDraftWithDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftWithDataDTO';
import CreateUpdateCollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CreateUpdateCollectionEntryDraftDTO';
import CollectionEntryInputDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryInputDTO';
import NotFoundError from '../../../../../common/errors/base/NotFoundError';
import BadRequestError from '../../../../../common/errors/base/BadRequestError';
import TimeService from '../../../common/TimeService';
import DatabaseTransactionService from '../../../common/DatabaseTransactionService';
import Service from '../../../Service';
import CollectionService from '../../CollectionService';
import CollectionInputService from '../../input/CollectionInputService';
import CollectionEntryDraftModel from './CollectionEntryDraftModel';
import CollectionEntryDraftRepository from './CollectionEntryDraftRepository';
import CollectionEntryService from '../CollectionEntryService';

export default class CollectionEntryDraftService extends Service {
  private draftRepo: CollectionEntryDraftRepository;
  private collectionService: CollectionService;
  private collectionInputService: CollectionInputService;
  private collectionEntryService: CollectionEntryService;
  private time: TimeService;
  private transactionService: DatabaseTransactionService;

  constructor(
    draftRepo: CollectionEntryDraftRepository,
    collectionService: CollectionService,
    collectionInputService: CollectionInputService,
    collectionEntryService: CollectionEntryService,
    time: TimeService,
    transactionService: DatabaseTransactionService
  ) {
    super();
    this.draftRepo = draftRepo;
    this.collectionService = collectionService;
    this.collectionInputService = collectionInputService;
    this.collectionEntryService = collectionEntryService;
    this.time = time;
    this.transactionService = transactionService;
  }

  async getAllDrafts(
    collectionId: string,
    websiteId: string,
    search?: string,
    entryId?: string,
    opts?: { limit?: number, page?: number, sort?: 'asc' | 'desc' }
  ): Promise<CollectionEntryDraftListDTO> {
    // The Collection must be loaded to verify the subtree; child rows have no
    // websiteId column.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const titleFieldName = await this.getTitleFieldName(collectionId);
    const query = await this.draftRepo.getAllDrafts(
      collectionId, search, titleFieldName, entryId, opts
    );
    const { pages } = await query.metadata();
    const drafts = await query.getPage(opts?.page || 1);

    return new CollectionEntryDraftListDTO(
      opts?.page || 1,
      pages,
      drafts.map((draft) => new CollectionEntryDraftSummaryDTO(
        draft.getId(),
        draft.getEntryId(),
        draft.getCollectionId(),
        draft.getCreatedAt(),
        draft.getUpdatedAt(),
        draft.getTitle()
      ))
    );
  }

  async getDraft(
    id: string,
    collectionId: string,
    websiteId: string
  ): Promise<CollectionEntryDraftWithDataDTO> {
    // The Collection must be loaded for input settings. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const draft = await this.draftRepo.getDraftForCollection(id, collectionId);
    if (!draft) {
      throw new NotFoundError('Draft not found');
    }

    const inputs = await this.collectionInputService.getAllCollectionInputs(collectionId);
    const data = inputs.inputs.map((input) => new CollectionEntryInputDTO(
      null,
      input.id,
      draft.getData()[input.fieldName] || null
    ));

    return new CollectionEntryDraftWithDataDTO(
      draft.getId(),
      draft.getEntryId(),
      draft.getCollectionId(),
      draft.getCreatedAt(),
      draft.getUpdatedAt(),
      data
    );
  }

  private async getTitleFieldName(collectionId: string): Promise<string | undefined> {
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection?.title) return undefined;

    const inputs = await this.collectionInputService.getAllCollectionInputs(collectionId);
    return inputs.inputs.find((input) => input.id === collection.title)?.fieldName;
  }

  private async validateDataKeys(
    collectionId: string,
    data: Record<string, string>
  ): Promise<void> {
    const inputs = await this.collectionInputService.getAllCollectionInputs(collectionId);
    const fieldNames = inputs.inputs.map((input) => input.fieldName);

    if (!Object.keys(data).every((d) => fieldNames.includes(d))) {
      throw new BadRequestError(
        'One or more properties do not reference a Collection Input\'s field name'
      );
    }
  }

  async create(
    collectionId: string,
    websiteId: string,
    data: CreateUpdateCollectionEntryDraftDTO,
    existingEntryId?: string
  ): Promise<string> {
    // The Collection must be loaded for input settings and hook payloads.
    // Child rows have no websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    await this.validateDataKeys(collectionId, data.data);

    if (existingEntryId) {
      const entryExists = await this.collectionEntryService.entryExists(
        existingEntryId, collection.id, websiteId
      );
      if (!entryExists) {
        throw new NotFoundError('Collection Entry with that ID not found');
      }
    }

    const timestamp = this.time.timestampSec();
    const draft = new CollectionEntryDraftModel(
      CollectionEntryDraftModel.generateId(),
      existingEntryId || null,
      collectionId,
      timestamp,
      timestamp,
      data.data
    );

    const dto = this.adaptToDTO(draft);
    await this.callHook('beforeCollectionEntryDraftCreateHook', { collectionEntryDraft: dto });
    await this.draftRepo.create(this.toModel(dto));
    await this.callHook('afterCollectionEntryDraftCreateHook', { collectionEntryDraft: dto });

    return dto.id;
  }

  async update(
    draftId: string,
    collectionId: string,
    websiteId: string,
    data: CreateUpdateCollectionEntryDraftDTO
  ): Promise<void> {
    // The Collection must be loaded for input settings and hook payloads.
    // Child rows have no websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    await this.validateDataKeys(collectionId, data.data);

    const existing = await this.draftRepo.getDraftForCollection(draftId, collectionId);
    if (!existing) {
      throw new NotFoundError('Collection Entry Draft not found');
    }

    const dto = new CollectionEntryDraftDTO(
      existing.getId(),
      existing.getEntryId(),
      existing.getCollectionId(),
      existing.getCreatedAt(),
      this.time.timestampSec(),
      data.data
    );

    await this.callHook('beforeCollectionEntryDraftModifyHook', { collectionEntryDraft: dto });
    await this.draftRepo.update(this.toModel(dto));
    await this.callHook('afterCollectionEntryDraftModifyHook', { collectionEntryDraft: dto });
  }

  private toModel(dto: CollectionEntryDraftDTO): CollectionEntryDraftModel {
    return new CollectionEntryDraftModel(
      dto.id,
      dto.entryId,
      dto.collectionId,
      dto.createdAt,
      dto.updatedAt,
      dto.data
    );
  }

  async delete(draftId: string, collectionId: string, websiteId: string): Promise<void> {
    const dto = await this.prepareDelete(draftId, collectionId, websiteId);
    const deleted = await this.transactionService.run(
      (trx) => this.deleteInTransaction(trx, draftId, collectionId, websiteId, dto)
    );
    await this.callHook('afterCollectionEntryDraftDeleteHook', { collectionEntryDraft: deleted });
  }

  private async prepareDelete(
    draftId: string,
    collectionId: string,
    websiteId: string,
    trx?: Knex.Transaction
  ): Promise<CollectionEntryDraftDTO> {
    // The Collection must be loaded for hook payloads. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = trx ?
      await this.collectionService.getCollectionInTransaction(trx, collectionId) :
      await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const draftRepo = trx ? this.draftRepo.withTransaction(trx) : this.draftRepo;
    const draft = await draftRepo.getDraftForCollection(draftId, collectionId);
    if (!draft) {
      throw new NotFoundError('Draft not found');
    }

    const dto = this.adaptToDTO(draft);
    await this.callHook('beforeCollectionEntryDraftDeleteHook', { collectionEntryDraft: dto });
    return dto;
  }

  async deleteInTransaction(
    trx: Knex.Transaction,
    draftId: string,
    collectionId: string,
    websiteId: string,
    prepared?: CollectionEntryDraftDTO
  ): Promise<CollectionEntryDraftDTO> {
    const dto = prepared ?? await this.prepareDelete(draftId, collectionId, websiteId, trx);
    const draftRepo = this.draftRepo.withTransaction(trx);
    if (prepared) {
      const existing = await draftRepo.getDraftForCollection(draftId, collectionId);
      if (!existing) {
        throw new NotFoundError('Draft not found');
      }
    }

    await draftRepo.delete(draftId, collectionId);
    return dto;
  }

  private adaptToDTO(draft: CollectionEntryDraftModel): CollectionEntryDraftDTO {
    return new CollectionEntryDraftDTO(
      draft.getId(),
      draft.getEntryId(),
      draft.getCollectionId(),
      draft.getCreatedAt(),
      draft.getUpdatedAt(),
      draft.getData()
    );
  }
}
