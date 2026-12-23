import type { Request, Response } from 'express';
import CreateUpdateWebsiteDTO from '@binaryfrost/snowcms-client/dto/website/CreateUpdateWebsiteDTO';
import CreateWebsiteResponseDTO from '@binaryfrost/snowcms-client/dto/website/CreateWebsiteResponseDTO';
import UpdateWebsiteResponseDTO from '@binaryfrost/snowcms-client/dto/website/UpdateWebsiteResponseDTO';
import DeleteWebsiteResponseDTO from '@binaryfrost/snowcms-client/dto/website/DeleteWebsiteResponseDTO';
import NotFoundError from '../../../common/errors/base/NotFoundError';
import Controller from '../Controller';
import WebsiteService from './WebsiteService';

export default class WebsiteController extends Controller {
  private websiteService: WebsiteService;

  constructor(websiteService: WebsiteService) {
    super();
    this.websiteService = websiteService;
  }

  async getAll(req: Request, res: Response) {
    const dto = await this.websiteService.getAllWebsitesAccessibleBy(
      req.user,
      this.getPaginationOpts(req)
    );
    res.json(dto.toJSON());
  }

  async create(req: Request, res: Response) {
    const website = CreateUpdateWebsiteDTO.fromJSON(req.body);
    const id = await this.websiteService.create(website);

    res.json(new CreateWebsiteResponseDTO('Website created', id).toJSON());
  }

  async get(req: Request, res: Response) {
    const website = await this.websiteService.getWebsite(req.params.id);
    if (!website) throw new NotFoundError('Website not found');

    res.json(website.toJSON());
  }

  async update(req: Request, res: Response) {
    const website = CreateUpdateWebsiteDTO.fromJSON(req.body);
    await this.websiteService.update(req.params.id, website);

    res.json(new UpdateWebsiteResponseDTO('Website edited').toJSON());
  }

  async delete(req: Request, res: Response) {
    await this.websiteService.delete(req.params.id);

    res.json(new DeleteWebsiteResponseDTO('Website deleted').toJSON());
  }
}
