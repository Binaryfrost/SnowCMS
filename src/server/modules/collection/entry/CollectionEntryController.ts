import type { Request, Response } from 'express';
import CreateUpdateCollectionEntryDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CreateUpdateCollectionEntryDTO';
import CreateCollectionEntryResponseDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CreateCollectionEntryResponseDTO';
import UpdateCollectionEntryResponseDTO from '@binaryfrost/snowcms-client/dto/collection/entry/UpdateCollectionEntryResponseDTO';
import DeleteCollectionEntryResponseDTO from '@binaryfrost/snowcms-client/dto/collection/entry/DeleteCollectionEntryResponseDTO';
import { CollectionRequestContext } from '../../../../common/RequestContext';
import Controller from '../../Controller';
import CollectionEntryService from './CollectionEntryService';

export default class CollectionEntryController extends Controller {
  private collectionEntryService: CollectionEntryService;

  constructor(collectionEntryService: CollectionEntryService) {
    super();
    this.collectionEntryService = collectionEntryService;
  }

  async getAll(req: Request, res: Response) {
    const { collectionId } = req.params;
    const { search } = req.query;
    const dto = await this.collectionEntryService.getAllEntries(
      collectionId,
      req.params.websiteId,
      search as string,
      this.getPaginationOpts(req)
    );
    res.json(dto.toJSON());
  }

  async get(req: Request, res: Response) {
    const { collectionId, id } = req.params;
    const { render } = req.query;
    const context = new CollectionRequestContext(req, {
      websiteId: req.params.websiteId,
      collectionId
    });

    const dto = await this.collectionEntryService.getEntry(
      id, collectionId, req.params.websiteId, context, render !== undefined && render !== 'false'
    );
    res.json(dto.toJSON());
  }

  async getBySlug(req: Request, res: Response) {
    const { collectionId } = req.params;
    const slug = req.params[0];
    const { render } = req.query;
    const context = new CollectionRequestContext(req, {
      websiteId: req.params.websiteId,
      collectionId
    });

    const dto = await this.collectionEntryService.getEntryBySlug(
      collectionId, req.params.websiteId, slug, context, render !== undefined && render !== 'false'
    );
    res.json(dto.toJSON());
  }

  async create(req: Request, res: Response) {
    const { websiteId, collectionId } = req.params;
    const { createdAt } = req.query;
    const data = CreateUpdateCollectionEntryDTO.fromJSON(req.body);
    const context = new CollectionRequestContext(req, { websiteId, collectionId });

    const id = await this.collectionEntryService.create(
      collectionId, websiteId, data, createdAt as string, context
    );

    res.json(new CreateCollectionEntryResponseDTO('Collection Entry created', id).toJSON());
  }

  async update(req: Request, res: Response) {
    const { websiteId, collectionId, id } = req.params;
    const data = CreateUpdateCollectionEntryDTO.fromJSON(req.body);
    const context = new CollectionRequestContext(req, { websiteId, collectionId });

    await this.collectionEntryService.update(id, collectionId, websiteId, data, context);

    res.json(new UpdateCollectionEntryResponseDTO('Collection Entry edited').toJSON());
  }

  async delete(req: Request, res: Response) {
    const { websiteId, collectionId, id } = req.params;
    await this.collectionEntryService.delete(id, collectionId, websiteId);

    res.json(new DeleteCollectionEntryResponseDTO('Collection Entry deleted').toJSON());
  }
}
