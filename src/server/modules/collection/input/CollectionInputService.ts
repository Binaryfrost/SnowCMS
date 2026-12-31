import { v7 as uuid } from 'uuid';
import type { Knex } from 'knex';
import CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import CollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputDTO';
import CollectionInputListDTO from '@binaryfrost/snowcms-client/dto/collection/input/CollectionInputListDTO';
import CreateUpdateCollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CreateUpdateCollectionInputDTO';
import ForbiddenError from '../../../../common/errors/base/ForbiddenError';
import NotFoundError from '../../../../common/errors/base/NotFoundError';
import InputRegistry from '../../../../common/InputRegistry';
import { CollectionRequestContext } from '../../../../common/RequestContext';
import { WebsiteHookCallReasons, WebsiteHookCallTargets } from '../../../plugins/hooks';
import DatabaseTransactionService from '../../common/DatabaseTransactionService';
import Service from '../../Service';
import WebsiteService from '../../website/WebsiteService';
import CollectionService from '../CollectionService';
import CollectionInputRepository from './CollectionInputRepository';
import { CollectionInputModelWithoutOrder } from './CollectionInputModel';
import SecurityService from '../../common/SecurityService';

export default class CollectionInputService extends Service {
  private collectionService: CollectionService;
  private collectionInputRepo: CollectionInputRepository;
  private websiteService: WebsiteService;
  private transactionService: DatabaseTransactionService;
  private securityService: SecurityService;

  constructor(
    collectionService: CollectionService,
    collectionInputRepo: CollectionInputRepository,
    websiteService: WebsiteService,
    transactionService: DatabaseTransactionService,
    securityService: SecurityService
  ) {
    super();
    this.collectionService = collectionService;
    this.collectionInputRepo = collectionInputRepo;
    this.websiteService = websiteService;
    this.transactionService = transactionService;
    this.securityService = securityService;
  }

  async getAllCollectionInputs(
    collectionId: string,
    websiteId?: string
  ): Promise<CollectionInputListDTO> {
    if (websiteId) {
      // The Collection must be loaded to verify the subtree; child rows have no
      // websiteId column.
      const collection = await this.collectionService.getCollection(collectionId);
      if (!collection || collection.websiteId !== websiteId) {
        throw new NotFoundError('Collection not found');
      }
    }

    const inputs = await this.collectionInputRepo.getAllCollectionInputs(collectionId);
    return new CollectionInputListDTO(
      inputs.map((input) => this.adaptInput(input))
    );
  }

  async getCollectionInput(id: string, collectionId?: string): Promise<CollectionInputDTO> {
    const input = collectionId ?
      await this.collectionInputRepo.getCollectionInputForCollection(id, collectionId) :
      await this.collectionInputRepo.getCollectionInput(id);
    if (!input) {
      throw new NotFoundError('Collection Input not found');
    }
    return this.adaptInput(input);
  }

  private adaptInput(input: { getId(): string, getCollectionId(): string, getInput(): string,
    getName(): string, getFieldName(): string, getDescription(): string, isRequired(): boolean,
    getInputConfig(): Record<string, any> }): CollectionInputDTO {
    return new CollectionInputDTO(
      input.getId(),
      input.getCollectionId(),
      input.getInput(),
      input.getName(),
      input.getFieldName(),
      input.getDescription(),
      input.isRequired(),
      input.getInputConfig()
    );
  }

  private async getMergedSettingsIfInputAllowed(
    input: string,
    inputConfig: Record<string, any>,
    websiteId: string,
    collection: CollectionDTO,
    req: CollectionRequestContext
  ): Promise<Record<string, any>> {
    const registryInput = InputRegistry.getInput(input);
    if (!registryInput) {
      throw new NotFoundError('Provided Input does not exist in Input Registry');
    }

    const website = await this.websiteService.getWebsite(websiteId);
    if (!website) {
      throw new NotFoundError('Website not found');
    }

    if ('isAllowed' in registryInput && !registryInput.isAllowed(website, collection)) {
      throw new ForbiddenError('Website or collection does not have permission to use Input');
    }

    const merged = {
      ...(registryInput.defaultSettings || {}),
      ...inputConfig
    };

    await registryInput.validateSettings?.(merged, req);

    return merged;
  }

  async create(
    collectionId: string,
    collectionInput: CreateUpdateCollectionInputDTO,
    websiteId: string,
    req: CollectionRequestContext
  ): Promise<string> {
    // The Collection must be loaded for input settings. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const mergedConfig = await this.getMergedSettingsIfInputAllowed(
      collectionInput.input,
      collectionInput.inputConfig,
      websiteId,
      collection,
      req
    );

    const id = uuid();
    const dto = new CollectionInputDTO(
      id,
      collectionId,
      collectionInput.input,
      collectionInput.name,
      collectionInput.fieldName,
      collectionInput.description || '',
      collectionInput.required,
      mergedConfig
    );

    await this.callHook('beforeCollectionInputCreateHook', { collectionInput: dto });

    await this.collectionInputRepo.create(this.toModel(dto));

    await this.callHook('afterCollectionInputCreateHook', { collectionInput: dto });

    return dto.id;
  }

  private toModel(dto: CollectionInputDTO): CollectionInputModelWithoutOrder {
    return new CollectionInputModelWithoutOrder(
      dto.id,
      dto.collectionId,
      dto.input,
      dto.name,
      dto.fieldName,
      dto.description,
      dto.required,
      dto.inputConfig
    );
  }

  async update(
    inputId: string,
    collectionId: string,
    collectionInput: CreateUpdateCollectionInputDTO,
    websiteId: string,
    req: CollectionRequestContext
  ): Promise<void> {
    // The Collection must be loaded for input settings and hook payloads.
    // Child rows have no websiteId column, so the Collection verifies the subtree.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const existing = await this.collectionInputRepo.getCollectionInputForCollection(
      inputId, collectionId
    );
    if (!existing) {
      throw new NotFoundError('Collection Input not found');
    }

    const mergedConfig = await this.getMergedSettingsIfInputAllowed(
      collectionInput.input,
      collectionInput.inputConfig,
      websiteId,
      collection,
      req
    );

    const dto = new CollectionInputDTO(
      inputId,
      collectionId,
      collectionInput.input,
      collectionInput.name,
      collectionInput.fieldName,
      collectionInput.description || '',
      collectionInput.required,
      mergedConfig
    );

    await this.callHook('beforeCollectionInputModifyHook', { collectionInput: dto });

    await this.collectionInputRepo.update(this.toModel(dto));

    await this.callHook('afterCollectionInputModifyHook', { collectionInput: dto });

    const website = await this.websiteService.getWebsite(websiteId);
    if (website) {
      await this.callHttpHook(this.securityService, website, collection, {
        reason: WebsiteHookCallReasons.COLLECTION_INPUT_MODIFIED,
        target: {
          id: dto.id,
          type: WebsiteHookCallTargets.COLLECTION_INPUT
        }
      });
    }
  }

  async reorder(
    inputId: string,
    collectionId: string,
    websiteId: string,
    newPosition: number
  ): Promise<void> {
    // The Collection must be loaded to verify the subtree; child rows have no
    // websiteId column.
    const collection = await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    await this.collectionInputRepo.reorder(inputId, collectionId, newPosition);
  }

  async delete(inputId: string, collectionId: string, websiteId: string): Promise<void> {
    const { collection, dto } = await this.prepareDelete(
      inputId,
      collectionId,
      websiteId
    );
    const deleted = await this.transactionService.run(
      (trx) => this.deleteInTransaction(trx, inputId, collectionId, websiteId, dto)
    );

    await this.callHook('afterCollectionInputDeleteHook', { collectionInput: deleted });

    const website = await this.websiteService.getWebsite(websiteId);
    if (website) {
      await this.callHttpHook(this.securityService, website, collection, {
        reason: WebsiteHookCallReasons.COLLECTION_INPUT_DELETED,
        target: {
          id: inputId,
          type: WebsiteHookCallTargets.COLLECTION_INPUT
        }
      });
    }
  }

  private async prepareDelete(
    inputId: string,
    collectionId: string,
    websiteId: string,
    trx?: Knex.Transaction
  ): Promise<{ collection: CollectionDTO, dto: CollectionInputDTO }> {
    // The Collection must be loaded for hook payloads. Child rows have no
    // websiteId column, so the Collection verifies the subtree.
    const collection = trx ?
      await this.collectionService.getCollectionInTransaction(trx, collectionId) :
      await this.collectionService.getCollection(collectionId);
    if (!collection || collection.websiteId !== websiteId) {
      throw new NotFoundError('Collection not found');
    }

    const collectionInputRepo = trx ?
      this.collectionInputRepo.withTransaction(trx) :
      this.collectionInputRepo;
    const input = await collectionInputRepo.getCollectionInputForCollection(
      inputId, collectionId
    );
    if (!input) {
      throw new NotFoundError('Collection Input not found');
    }
    const dto = this.adaptInput(input);

    await this.callHook('beforeCollectionInputDeleteHook', { collectionInput: dto });
    return { collection, dto };
  }

  async deleteInTransaction(
    trx: Knex.Transaction,
    inputId: string,
    collectionId: string,
    websiteId: string,
    prepared?: CollectionInputDTO
  ): Promise<CollectionInputDTO> {
    const dto = prepared ?? (await this.prepareDelete(
      inputId,
      collectionId,
      websiteId,
      trx
    )).dto;

    await this.collectionService.removeInputReferencesInTransaction(trx, inputId);
    await this.collectionInputRepo.withTransaction(trx).delete(inputId, collectionId);
    return dto;
  }
}
