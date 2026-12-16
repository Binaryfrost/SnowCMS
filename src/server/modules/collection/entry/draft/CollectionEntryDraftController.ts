import type { Request, Response } from 'express';
import CreateUpdateCollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CreateUpdateCollectionEntryDraftDTO';
import CreateCollectionEntryDraftResponseDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CreateCollectionEntryDraftResponseDTO';
import UpdateCollectionEntryDraftResponseDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/UpdateCollectionEntryDraftResponseDTO';
import DeleteCollectionEntryDraftResponseDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/DeleteCollectionEntryDraftResponseDTO';
import Controller from '../../../Controller';
import CollectionEntryDraftService from './CollectionEntryDraftService';

export default class CollectionEntryDraftController extends Controller {
  private draftService: CollectionEntryDraftService;

  constructor(draftService: CollectionEntryDraftService) {
    super();
    this.draftService = draftService;
  }

  async getAll(req: Request, res: Response) {
    const { collectionId } = req.params;
    const { search, entry } = req.query;

    const dto = await this.draftService.getAllDrafts(
      collectionId,
      req.params.websiteId,
      search as string,
      entry as string,
      this.getPaginationOpts(req)
    );
    res.json(dto.toJSON());
  }

  async create(req: Request, res: Response) {
    const { collectionId } = req.params;
    const { entry } = req.query;
    const data = CreateUpdateCollectionEntryDraftDTO.fromJSON(req.body);

    const id = await this.draftService.create(
      collectionId, req.params.websiteId, data, entry as string
    );

    res.json(new CreateCollectionEntryDraftResponseDTO('Draft created', id).toJSON());
  }

  async get(req: Request, res: Response) {
    const { collectionId, id } = req.params;
    const dto = await this.draftService.getDraft(id, collectionId, req.params.websiteId);
    res.json(dto.toJSON());
  }

  async update(req: Request, res: Response) {
    const { collectionId, id } = req.params;
    const data = CreateUpdateCollectionEntryDraftDTO.fromJSON(req.body);
    await this.draftService.update(id, collectionId, req.params.websiteId, data);

    res.json(new UpdateCollectionEntryDraftResponseDTO('Draft edited', id).toJSON());
  }

  async delete(req: Request, res: Response) {
    const { websiteId, collectionId, id } = req.params;
    await this.draftService.delete(id, collectionId, websiteId);

    res.json(new DeleteCollectionEntryDraftResponseDTO('Draft deleted').toJSON());
  }
}
