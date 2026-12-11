import type { Request, Response } from 'express';
import CreateCollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CreateCollectionDTO';
import UpdateCollectionDTO from '@binaryfrost/snowcms-client/dto/collection/UpdateCollectionDTO';
import CreateCollectionResponseDTO from '@binaryfrost/snowcms-client/dto/collection/CreateCollectionResponseDTO';
import UpdateCollectionResponseDTO from '@binaryfrost/snowcms-client/dto/collection/UpdateCollectionResponseDTO';
import DeleteCollectionResponseDTO from '@binaryfrost/snowcms-client/dto/collection/DeleteCollectionResponseDTO';
import Controller from '../Controller';
import CollectionService from './CollectionService';

export default class CollectionController extends Controller {
  private collectionService: CollectionService;

  constructor(collectionService: CollectionService) {
    super();
    this.collectionService = collectionService;
  }

  async getAll(req: Request, res: Response) {
    const dto = await this.collectionService.getAllCollections(
      req.params.websiteId,
      this.getPaginationOpts(req)
    );
    res.json(dto.toJSON());
  }

  async create(req: Request, res: Response) {
    const collection = CreateCollectionDTO.fromJSON(req.body);
    const id = await this.collectionService.create(req.params.websiteId, collection);

    res.json(new CreateCollectionResponseDTO('Collection created', id).toJSON());
  }

  async get(req: Request, res: Response) {
    const collection = await this.collectionService.getCollectionForWebsite(
      req.params.id,
      req.params.websiteId
    );

    res.json(collection.toJSON());
  }

  async update(req: Request, res: Response) {
    const collection = UpdateCollectionDTO.fromJSON(req.body);
    await this.collectionService.update(req.params.id, collection, req.params.websiteId);

    res.json(new UpdateCollectionResponseDTO('Collection edited').toJSON());
  }

  async delete(req: Request, res: Response) {
    await this.collectionService.delete(req.params.id, req.params.websiteId);

    res.json(new DeleteCollectionResponseDTO('Collection deleted').toJSON());
  }
}
