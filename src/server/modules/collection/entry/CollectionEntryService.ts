import type { Knex } from 'knex';
import CollectionEntryInputDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryInputDTO';
import CollectionEntryListDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryListDTO';
import CollectionEntryWithDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithDataDTO';
import CollectionEntryWithMetadataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithMetadataDTO';
import CollectionEntryWithRenderedDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithRenderedDataDTO';
import CreateUpdateCollectionEntryDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CreateUpdateCollectionEntryDTO';
import CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import { WebsiteHookCallReasons, WebsiteHookCallTargets } from '../../../plugins/hooks';
import { CollectionRequestContext } from '../../../../common/RequestContext';
import InputRegistry from '../../../../common/InputRegistry';
import NotFoundError from '../../../../common/errors/base/NotFoundError';
import BadRequestError from '../../../../common/errors/base/BadRequestError';
import TimeService from '../../common/TimeService';
import DatabaseTransactionService from '../../common/DatabaseTransactionService';
import Service from '../../Service';
import WebsiteService from '../../website/WebsiteService';
import CollectionService from '../CollectionService';
import CollectionEntryModel, { CollectionEntryInputModel } from './CollectionEntryModel';
import CollectionEntryRepository from './CollectionEntryRepository';
import CollectionEntryDraftRepository from './draft/CollectionEntryDraftRepository';
import CollectionInputService from '../input/CollectionInputService';
import SecurityService from '../../common/SecurityService';

interface PreparedData {
  entry: CollectionEntryModel
  inputs: CollectionEntryInputModel[]
}

export default class CollectionEntryService extends Service {
  private collectionEntryRepo: CollectionEntryRepository;
  private collectionService: CollectionService;
  private collectionInputService: CollectionInputService;
  private websiteService: WebsiteService;
  private time: TimeService;
  private collectionEntryDraftRepo: CollectionEntryDraftRepository;
  private transactionService: DatabaseTransactionService;
  private securityService: SecurityService;

  /*
   * The Entry Draft repository is used to delete an Entry's drafts atomically
   * with the Entry. It is an external repository, but importing it here keeps
   * the cascade in one transaction.
   */
  constructor(
    collectionEntryRepo: CollectionEntryRepository,
    collectionService: CollectionService,
    collectionInputService: CollectionInputService,
    websiteService: WebsiteService,
    time: TimeService,
    collectionEntryDraftRepo: CollectionEntryDraftRepository,
    transactionService: DatabaseTransactionService,
    securityService: SecurityService
  ) {
    super();
    this.collectionEntryRepo = collectionEntryRepo;
    this.collectionService = collectionService;
    this.collectionInputService = collectionInputService;
    this.websiteService = websiteService;
    this.time = time;
    this.collectionEntryDraftRepo = collectionEntryDraftRepo;
    this.transactionService = transactionService;
    this.securityService = securityService;
  }

  async getAllEntries(
    collectionId: string,
    websiteId: string,
    search?: string,
    opts?: { limit?: number, page?: number, sort?: 'asc' | 'desc' }
  ): Promise<CollectionEntryListDTO> {
    // The Collection must be loaded to verify the subtree; child rows have no
    // websiteId column.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const query = await this.collectionEntryRepo.getAllEntries(collectionId, search, opts);
    const { pages } = await query.metadata();
    const entries = await query.getPage(opts?.page || 1);

    return new CollectionEntryListDTO(
      opts?.page || 1,
      pages,
      entries.map((entry) => new CollectionEntryWithMetadataDTO(
        entry.getId(),
        entry.getCollectionId(),
        entry.getCreatedAt(),
        entry.getUpdatedAt(),
        entry.getTitle(),
        entry.getSlug()
      ))
    );
  }

  async entryExists(
    id: string,
    collectionId: string,
    websiteId: string,
  ): Promise<boolean> {
    // The Collection must be loaded to verify the subtree; child rows have no
    // websiteId column.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      return false;
    }

    return !!(await this.collectionEntryRepo.getEntryForCollection(id, collectionId));
  }

  async getEntry(
    id: string,
    collectionId: string,
    websiteId: string,
    req: CollectionRequestContext,
    render: boolean
  ): Promise<CollectionEntryWithRenderedDataDTO | CollectionEntryWithDataDTO> {
    // The Collection must be loaded for rendering. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const entry = await this.collectionEntryRepo.getEntryForCollection(id, collectionId);
    if (!entry) {
      throw new NotFoundError('Collection Entry not found');
    }

    const inputs = await this.collectionEntryRepo.getEntryInputs(id);

    if (render) {
      const renderedData = await this.renderInputs(inputs, collectionId, req);
      return new CollectionEntryWithRenderedDataDTO(
        entry.getId(),
        entry.getCollectionId(),
        entry.getCreatedAt(),
        entry.getUpdatedAt(),
        renderedData
      );
    }

    return this.adaptWithData(entry, inputs);
  }

  async getEntryBySlug(
    collectionId: string,
    websiteId: string,
    slug: string,
    req: CollectionRequestContext,
    render: boolean
  ): Promise<CollectionEntryWithRenderedDataDTO | CollectionEntryWithDataDTO> {
    // The Collection must be loaded for slug lookup; child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    if (!collection.slug) {
      throw new BadRequestError('Accessing entries using a slug is not configured for this Collection');
    }

    const entryId = await this.collectionEntryRepo.getEntryIdBySlug(collection.slug, slug);
    if (!entryId) {
      throw new NotFoundError('Collection Entry not found');
    }

    return this.getEntry(entryId, collectionId, websiteId, req, render);
  }

  private async renderInputs(
    inputs: CollectionEntryInputModel[],
    collectionId: string,
    req: CollectionRequestContext
  ): Promise<Record<string, any>> {
    const list = await this.collectionInputService.getAllCollectionInputs(collectionId);
    const keyedInputs = inputs.reduce((a, c) => ({
      ...a,
      [c.getInputId()]: c.getData()
    }), {});

    const renderedInputs: (() => Promise<{ name: string, data: any }>)[] = [];

    for (const collectionInput of list.inputs) {
      const registryInput = InputRegistry.getInput(collectionInput.input);
      if (!registryInput) continue;

      const data = keyedInputs[collectionInput.id] || null;
      const settings = {
        ...(registryInput.defaultSettings || {}),
        ...collectionInput.inputConfig
      };

      renderedInputs.push(async () => ({
        name: collectionInput.fieldName,
        data: await registryInput.renderHtml(
          !registryInput.isVisualOnly ? registryInput.deserialize(data) : null,
          settings,
          req
        )
      }));
    }

    const results = await Promise.all(renderedInputs.map((promise) => promise()));
    return results.reduce((a, c) => ({
      ...a,
      [c.name]: c.data
    }), {});
  }

  private mergeSettings(input: string, settings: Record<string, any>): Record<string, any> {
    const registryInput = InputRegistry.getInput(input);
    if (!registryInput) return {};

    return {
      ...registryInput.defaultSettings,
      ...settings
    };
  }

  private async checkInputValueValidity(
    collectionInput: CollectionInputDTO,
    data: string,
    req: CollectionRequestContext
  ): Promise<void> {
    const registryInput = InputRegistry.getInput(collectionInput.input);
    if (!registryInput) return;

    if (registryInput.isVisualOnly) return;
    if (collectionInput.required && !data) {
      throw new BadRequestError(`Required input "${collectionInput.name}" does not have a value`);
    }

    await registryInput.validate?.(
      data,
      collectionInput.required,
      this.mergeSettings(collectionInput.input, collectionInput.inputConfig),
      req
    );
  }

  private async prepareData(
    data: Record<string, string>,
    collectionId: string,
    entryId: string,
    backdatedCreatedAt: string | undefined,
    req: CollectionRequestContext
  ): Promise<PreparedData> {
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection) throw new NotFoundError('Collection not found');

    const list = await this.collectionInputService.getAllCollectionInputs(collectionId);
    const collectionInputs = list.inputs.reduce((a, c) => ({
      ...a,
      [c.fieldName]: c
    }), {} as Record<string, CollectionInputDTO>);

    Object.keys(data).forEach((key) => {
      if (!(key in collectionInputs)) {
        throw new BadRequestError(`Invalid data: Input ${key} does not exist on this Collection`);
      }
    });

    const updates: CollectionEntryInputModel[] = [];
    for (const key in collectionInputs) {
      if (Object.prototype.hasOwnProperty.call(collectionInputs, key)) {
        const collectionInput = collectionInputs[key];
        // eslint-disable-next-line no-await-in-loop
        await this.checkInputValueValidity(collectionInput, data[key], req);

        const registryInput = InputRegistry.getInput(collectionInput.input);
        const originalValue = data[key];
        const transformedValue = registryInput?.transform?.(
          originalValue, collectionInput.inputConfig
        ) ?? originalValue;

        if (collection.slug && collection.slug === collectionInput.id && transformedValue) {
          // eslint-disable-next-line no-await-in-loop
          const duplicate = await this.collectionEntryRepo.hasEntryWithSlug(
            collection.slug,
            transformedValue,
            entryId
          );

          if (duplicate) {
            throw new BadRequestError('An Entry with that slug already exists');
          }
        }

        updates.push(new CollectionEntryInputModel(
          entryId,
          collectionInput.id,
          transformedValue
        ));
      }
    }

    const existingEntry = await this.collectionEntryRepo.getEntryForCollection(
      entryId, collectionId
    );

    if (!existingEntry && backdatedCreatedAt) {
      if (!collection.backdatingEnabled) {
        throw new BadRequestError('Backdating is not enabled for this Collection');
      }

      if (!backdatedCreatedAt.match(/^[0-9]+$/)) {
        throw new BadRequestError('Timestamp must be a number');
      }

      const backdatedTime = parseInt(backdatedCreatedAt, 10);
      const currentTime = Math.floor(Date.now() / 1000);
      if (backdatedTime >= currentTime) {
        throw new BadRequestError('Backdated timestamp cannot be in the future');
      }
    }

    const timestamp = this.time.timestampSec();
    const entry = new CollectionEntryModel(
      entryId,
      collectionId,
      existingEntry?.getCreatedAt() ||
        (backdatedCreatedAt ? parseInt(backdatedCreatedAt, 10) : timestamp),
      timestamp
    );

    return {
      entry,
      inputs: updates
    };
  }

  private adaptWithData(
    entry: CollectionEntryModel,
    inputs: CollectionEntryInputModel[]
  ): CollectionEntryWithDataDTO {
    return new CollectionEntryWithDataDTO(
      entry.getId(),
      entry.getCollectionId(),
      entry.getCreatedAt(),
      entry.getUpdatedAt(),
      inputs.map((input) => new CollectionEntryInputDTO(
        input.getEntryId(),
        input.getInputId(),
        input.getData()
      ))
    );
  }

  private toModels(dto: CollectionEntryWithDataDTO): PreparedData {
    const entry = new CollectionEntryModel(
      dto.id,
      dto.collectionId,
      dto.createdAt,
      dto.updatedAt
    );
    const inputs = dto.data.map((input) => new CollectionEntryInputModel(
      input.entryId || dto.id,
      input.inputId,
      input.data
    ));

    return { entry, inputs };
  }

  async create(
    collectionId: string,
    websiteId: string,
    data: CreateUpdateCollectionEntryDTO,
    backdatedCreatedAt: string | undefined,
    req: CollectionRequestContext
  ): Promise<string> {
    // The Collection must be loaded for input settings and hook payloads.
    // Child rows have no websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const id = CollectionEntryModel.generateId();
    const { entry, inputs } = await this.prepareData(
      data.data, collectionId, id, backdatedCreatedAt, req
    );
    const payload = this.adaptWithData(entry, inputs);

    await this.callHook('beforeCollectionEntryCreateHook', { collectionEntry: payload });

    const { entry: finalEntry, inputs: finalInputs } = this.toModels(payload);
    await this.collectionEntryRepo.create(finalEntry, finalInputs);

    await this.callHook('afterCollectionEntryCreateHook', { collectionEntry: payload });

    await this.callHttpHookForEntry(
      websiteId,
      collectionId,
      payload.id,
      WebsiteHookCallReasons.COLLECTION_ENTRY_CREATED,
      WebsiteHookCallTargets.COLLECTION_ENTRY
    );

    return payload.id;
  }

  async update(
    entryId: string,
    collectionId: string,
    websiteId: string,
    data: CreateUpdateCollectionEntryDTO,
    req: CollectionRequestContext
  ): Promise<void> {
    // The Collection must be loaded for hook payloads. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const existing = await this.collectionEntryRepo.getEntryForCollection(entryId, collectionId);
    if (!existing) {
      throw new NotFoundError('Collection Entry not found');
    }

    const { entry, inputs } = await this.prepareData(
      data.data, collectionId, entryId, undefined, req
    );
    const payload = this.adaptWithData(entry, inputs);

    await this.callHook('beforeCollectionEntryModifyHook', { collectionEntry: payload });

    const { entry: finalEntry, inputs: finalInputs } = this.toModels(payload);
    await this.collectionEntryRepo.update(finalEntry, finalInputs);

    await this.callHook('afterCollectionEntryModifyHook', { collectionEntry: payload });

    await this.callHttpHookForEntry(
      websiteId,
      collectionId,
      payload.id,
      WebsiteHookCallReasons.COLLECTION_ENTRY_MODIFIED,
      WebsiteHookCallTargets.COLLECTION_ENTRY
    );
  }

  async delete(entryId: string, collectionId: string, websiteId: string): Promise<void> {
    const payload = await this.prepareDelete(entryId, collectionId, websiteId);
    const deleted = await this.transactionService.run(
      (trx) => this.deleteInTransaction(trx, entryId, collectionId, websiteId, payload)
    );

    await this.callHook('afterCollectionEntryDeleteHook', { collectionEntry: deleted });

    await this.callHttpHookForEntry(
      websiteId,
      collectionId,
      entryId,
      WebsiteHookCallReasons.COLLECTION_ENTRY_DELETED,
      WebsiteHookCallTargets.COLLECTION_ENTRY
    );
  }

  private async prepareDelete(
    entryId: string,
    collectionId: string,
    websiteId: string,
    trx?: Knex.Transaction
  ): Promise<CollectionEntryWithDataDTO> {
    // The Collection must be loaded for hook payloads. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = trx ?
      await this.collectionService.getCollectionInTransaction(trx, collectionId) :
      await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const collectionEntryRepo = trx ?
      this.collectionEntryRepo.withTransaction(trx) :
      this.collectionEntryRepo;
    const existing = await collectionEntryRepo.getEntryForCollection(entryId, collectionId);
    if (!existing) {
      throw new NotFoundError('Collection Entry not found');
    }

    const inputs = await collectionEntryRepo.getEntryInputs(entryId);
    const payload = this.adaptWithData(existing, inputs);

    await this.callHook('beforeCollectionEntryDeleteHook', { collectionEntry: payload });
    return payload;
  }

  async deleteInTransaction(
    trx: Knex.Transaction,
    entryId: string,
    collectionId: string,
    websiteId: string,
    prepared?: CollectionEntryWithDataDTO
  ): Promise<CollectionEntryWithDataDTO> {
    const payload = prepared ?? await this.prepareDelete(entryId, collectionId, websiteId, trx);
    const collectionEntryRepo = this.collectionEntryRepo.withTransaction(trx);
    if (prepared) {
      const existing = await collectionEntryRepo.getEntryForCollection(entryId, collectionId);
      if (!existing) {
        throw new NotFoundError('Collection Entry not found');
      }
    }

    await this.collectionEntryDraftRepo.withTransaction(trx).deleteByEntryId(entryId);
    await collectionEntryRepo.delete(entryId, collectionId);
    return payload;
  }

  private async callHttpHookForEntry(
    websiteId: string,
    collectionId: string,
    entryId: string,
    reason: WebsiteHookCallReasons,
    targetType: WebsiteHookCallTargets
  ): Promise<void> {
    const website = await this.websiteService.getWebsite(websiteId);
    const collection = await this.collectionService.getCollection(collectionId);
    if (!website || !collection) return;

    await this.callHttpHook(this.securityService, website, collection, {
      reason,
      target: {
        id: entryId,
        type: targetType
      }
    });
  }
}
