import type { Request, Response } from 'express';
import UpdateMediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/UpdateMediaSettingsDTO';
import UpdateMediaSettingsResponseDTO from '@binaryfrost/snowcms-client/dto/media/UpdateMediaSettingsResponseDTO';
import Controller from '../Controller';
import MediaSettingsService from './MediaSettingsService';

export default class MediaSettingsController extends Controller {
  private mediaSettingsService: MediaSettingsService;

  constructor(mediaSettingsService: MediaSettingsService) {
    super();
    this.mediaSettingsService = mediaSettingsService;
  }

  async get(req: Request, res: Response) {
    const dto = await this.mediaSettingsService.getMediaSettings(req.params.websiteId);
    res.json(dto.toJSON());
  }

  async update(req: Request, res: Response) {
    const settings = UpdateMediaSettingsDTO.fromJSON(req.body);
    await this.mediaSettingsService.updateMediaSettings(req.params.websiteId, settings);

    res.json(new UpdateMediaSettingsResponseDTO('Media settings updated').toJSON());
  }
}
