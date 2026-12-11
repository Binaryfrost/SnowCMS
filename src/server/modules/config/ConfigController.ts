import type { Request, Response } from 'express';
import TimezonesResponseDTO from '@binaryfrost/snowcms-client/dto/config/TimezonesResponseDTO';
import Controller from '../Controller';
import TimeService from '../common/TimeService';

export default class ConfigController extends Controller {
  private timeService: TimeService;

  constructor(timeService: TimeService) {
    super();
    this.timeService = timeService;
  }

  async getTimezones(req: Request, res: Response) {
    res.json(new TimezonesResponseDTO(this.timeService.getTimezones()).toJSON());
  }
}
