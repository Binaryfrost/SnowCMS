import type { Request, Response } from 'express';
import CreateUpdateCollectionInputDTO from '@binaryfrost/snowcms-client/dto/collection/input/CreateUpdateCollectionInputDTO';
import CreateCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/CreateCollectionInputResponseDTO';
import UpdateCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/UpdateCollectionInputResponseDTO';
import ReorderCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/ReorderCollectionInputResponseDTO';
import DeleteCollectionInputResponseDTO from '@binaryfrost/snowcms-client/dto/collection/input/DeleteCollectionInputResponseDTO';
import BadRequestError from '../../../../common/errors/base/BadRequestError';
import { CollectionRequestContext } from '../../../../common/RequestContext';
import Controller from '../../Controller';
import CollectionInputService from './CollectionInputService';

export default class CollectionInputController extends Controller {
  private collectionInputService: CollectionInputService;

  constructor(collectionInputService: CollectionInputService) {
    super();
    this.collectionInputService = collectionInputService;
  }

  async getAll(req: Request, res: Response) {
    const dto = await this.collectionInputService.getAllCollectionInputs(
      req.params.collectionId,
      req.params.websiteId
    );
    res.json(dto.toJSON());
  }

  async create(req: Request, res: Response) {
    const { websiteId, collectionId } = req.params;
    const input = CreateUpdateCollectionInputDTO.fromJSON(req.body);
    const context = new CollectionRequestContext(req, { websiteId, collectionId });

    const id = await this.collectionInputService.create(collectionId, input, websiteId, context);

    res.json(new CreateCollectionInputResponseDTO('Collection Input created', id).toJSON());
  }

  async update(req: Request, res: Response) {
    const { websiteId, collectionId, id } = req.params;
    const input = CreateUpdateCollectionInputDTO.fromJSON(req.body);
    const context = new CollectionRequestContext(req, { websiteId, collectionId });

    await this.collectionInputService.update(id, collectionId, input, websiteId, context);

    res.json(new UpdateCollectionInputResponseDTO('Collection Input edited').toJSON());
  }

  async reorder(req: Request, res: Response) {
    const { websiteId, collectionId, id } = req.params;
    const { order } = req.body;

    const orderNum = parseInt(order, 10);
    if (Number.isNaN(orderNum)) {
      throw new BadRequestError('Order is required and must be a number');
    }

    await this.collectionInputService.reorder(id, collectionId, websiteId, orderNum);

    res.json(new ReorderCollectionInputResponseDTO(`Moved input to position ${order}`).toJSON());
  }

  async delete(req: Request, res: Response) {
    const { websiteId, collectionId, id } = req.params;
    await this.collectionInputService.delete(id, collectionId, websiteId);

    res.json(new DeleteCollectionInputResponseDTO('Collection Input deleted').toJSON());
  }
}
