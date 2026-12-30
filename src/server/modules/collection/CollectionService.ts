import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CollectionListDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionListDTO';
import CreateCollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CreateCollectionDTO';
import UpdateCollectionDTO from '@binaryfrost/snowcms-client/dto/collection/UpdateCollectionDTO';
import type { Knex } from 'knex';
import NotFoundError from '../../../common/errors/base/NotFoundError';
import PaginatedQuery, { PaginatedQueryOpts } from '../../database/PaginatedQuery';
import DatabaseTransactionService from '../common/DatabaseTransactionService';
import Service from '../Service';
import CollectionModel from './CollectionModel';
import CollectionRepository from './CollectionRepository';
import CollectionInputRepository from './input/CollectionInputRepository';
import CollectionEntryRepository from './entry/CollectionEntryRepository';
import CollectionEntryDraftRepository from './entry/draft/CollectionEntryDraftRepository';

export default class CollectionService extends Service {
  private collectionRepo: CollectionRepository;
  private collectionInputRepo: CollectionInputRepository;
  private collectionEntryRepo: CollectionEntryRepository;
  private collectionEntryDraftRepo: CollectionEntryDraftRepository;
  private transactionService: DatabaseTransactionService;

  /*
   * The Input, Entry, and Entry Draft repositories are used to delete a
   * Collection's related data atomically. They are external repositories, but
   * importing them here is required to keep the cascade in one transaction.
   */
  constructor(
    collectionRepo: CollectionRepository,
    collectionInputRepo: CollectionInputRepository,
    collectionEntryRepo: CollectionEntryRepository,
    collectionEntryDraftRepo: CollectionEntryDraftRepository,
    transactionService: DatabaseTransactionService
  ) {
    super();
    this.collectionRepo = collectionRepo;
    this.collectionInputRepo = collectionInputRepo;
    this.collectionEntryRepo = collectionEntryRepo;
    this.collectionEntryDraftRepo = collectionEntryDraftRepo;
    this.transactionService = transactionService;
  }

  async getAllCollections(
    websiteId: string,
    opts?: PaginatedQueryOpts
  ): Promise<CollectionListDTO> {
    const query = await this.collectionRepo.getAllCollections(websiteId, opts);
    return this.adaptCollections(opts?.page || 1, query);
  }

  async getCollection(collectionId: string): Promise<CollectionDTO | null> {
    const collection = await this.collectionRepo.getCollection(collectionId);
    if (!collection) return null;
    return this.adaptCollection(collection);
  }

  async getCollectionInTransaction(
    trx: Knex.Transaction,
    collectionId: string
  ): Promise<CollectionDTO | null> {
    const collection = await this.collectionRepo.withTransaction(trx).getCollection(collectionId);
    if (!collection) return null;
    return this.adaptCollection(collection);
  }

  async getAllCollectionsInTransaction(
    trx: Knex.Transaction,
    websiteId: string,
    opts?: PaginatedQueryOpts
  ): Promise<CollectionListDTO> {
    const query = await this.collectionRepo.withTransaction(trx)
      .getAllCollections(websiteId, opts);
    return this.adaptCollections(opts?.page || 1, query);
  }

  async getCollectionForWebsite(collectionId: string, websiteId: string): Promise<CollectionDTO> {
    const collection = await this.collectionRepo.getCollectionForWebsite(collectionId, websiteId);
    if (!collection) {
      throw new NotFoundError('Collection not found');
    }
    return this.adaptCollection(collection);
  }

  private adaptCollection(collection: CollectionModel): CollectionDTO {
    return new CollectionDTO(
      collection.getId(),
      collection.getWebsiteId(),
      collection.getName(),
      collection.shouldCallHook(),
      collection.getTitle(),
      collection.getSlug(),
      collection.isBackdatingEnabled()
    );
  }

  private async adaptCollections(
    page: number,
    paginatedClient: PaginatedQuery<CollectionModel>
  ): Promise<CollectionListDTO> {
    const { pages } = await paginatedClient.metadata();
    const collections = await paginatedClient.getPage(page);

    return new CollectionListDTO(
      page,
      pages,
      collections.map((collection) => this.adaptCollection(collection))
    );
  }

  async create(websiteId: string, create: CreateCollectionDTO): Promise<string> {
    const dto = new CollectionDTO(
      CollectionModel.generateId(),
      websiteId,
      create.name,
      create.callHook,
      null,
      null,
      false
    );

    await this.callHook('beforeCollectionCreateHook', { collection: dto });
    await this.collectionRepo.create(this.toModel(dto));
    await this.callHook('afterCollectionCreateHook', { collection: dto });
    return dto.id;
  }

  async update(id: string, update: UpdateCollectionDTO, websiteId?: string): Promise<void> {
    // websiteId is a direct column here; writes are scoped via the repository,
    // but the model-level check stays for paths where the collection is loaded.
    const collection = await this.collectionRepo.getCollection(id);
    if (!collection || (websiteId && collection.getWebsiteId() !== websiteId)) {
      throw new NotFoundError('Collection not found');
    }
    const dto = new CollectionDTO(
      collection.getId(),
      collection.getWebsiteId(),
      update.name,
      update.callHook,
      update.title,
      update.slug,
      update.backdatingEnabled
    );

    await this.callHook('beforeCollectionModifyHook', { collection: dto });
    await this.collectionRepo.update(this.toModel(dto));
    await this.callHook('afterCollectionModifyHook', { collection: dto });
  }

  private toModel(dto: CollectionDTO): CollectionModel {
    return new CollectionModel(
      dto.id,
      dto.websiteId,
      dto.name,
      dto.callHook,
      dto.title,
      dto.slug,
      dto.backdatingEnabled
    );
  }

  async delete(id: string, websiteId?: string): Promise<void> {
    const dto = await this.transactionService.run(
      (trx) => this.deleteInTransaction(trx, id, websiteId)
    );
    await this.callHook('afterCollectionDeleteHook', { collection: dto });
  }

  async removeInputReferencesInTransaction(
    trx: Knex.Transaction,
    inputId: string
  ): Promise<void> {
    await this.collectionRepo.withTransaction(trx).removeInputReferences(inputId);
  }

  /**
   * Deletes a Collection and its related data within an existing transaction.
   * Intended for callers that delete multiple Collections atomically (e.g.
   * WebsiteService.delete).
   * @param trx Existing database transaction
   * @param id Collection ID
   * @param websiteId Expected owning website ID, if known
   */
  async deleteInTransaction(
    trx: Knex.Transaction,
    id: string,
    websiteId?: string
  ): Promise<CollectionDTO> {
    const collectionRepo = this.collectionRepo.withTransaction(trx);
    // websiteId is a direct column here; the delete is scoped via the
    // repository, but the model-level check stays for paths where the
    // collection is already loaded.
    const collection = await collectionRepo.getCollection(id);
    if (!collection || (websiteId && collection.getWebsiteId() !== websiteId)) {
      throw new NotFoundError('Collection not found');
    }

    const dto = this.adaptCollection(collection);
    await this.callHook('beforeCollectionDeleteHook', { collection: dto });

    const collectionInputRepo = this.collectionInputRepo.withTransaction(trx);
    const collectionEntryRepo = this.collectionEntryRepo.withTransaction(trx);
    const collectionEntryDraftRepo = this.collectionEntryDraftRepo.withTransaction(trx);

    await collectionEntryDraftRepo.deleteAllForCollection(id);
    await collectionEntryRepo.deleteAllForCollection(id);
    await collectionRepo.clearInputReferences(id);
    await collectionInputRepo.deleteAllForCollection(id);
    await collectionRepo.delete(id, collection.getWebsiteId());

    return dto;
  }
}
