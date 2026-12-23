import MediaConfigDTO from '@binaryfrost/snowcms-client/dto/media/MediaConfigDTO';
import MediaListDTO from '@binaryfrost/snowcms-client/dto/media/MediaListDTO';
import MediaWithUrlsDTO from '@binaryfrost/snowcms-client/dto/media/MediaWithUrlsDTO';
import UploadMediaResponseDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaResponseDTO';
import NotImplementedError from '../../../common/errors/base/NotImplementedError';
import Service from '../Service';
import type { IMediaService } from './MediaService';

export default class DisabledMediaService extends Service implements IMediaService {
  isEnabled(): boolean {
    return false;
  }

  async getAllMedia(): Promise<MediaListDTO> {
    throw this.error();
  }

  async getMedia(): Promise<MediaWithUrlsDTO> {
    throw this.error();
  }

  async getMediaConfig(): Promise<MediaConfigDTO> {
    throw this.error();
  }

  async uploadMedia(): Promise<UploadMediaResponseDTO> {
    throw this.error();
  }

  async confirmUploadMedia(): Promise<string> {
    throw this.error();
  }

  async deleteMedia(): Promise<void> {
    throw this.error();
  }

  async deleteAllMediaFilesForWebsite(): Promise<void> {
    throw this.error();
  }

  private error(): NotImplementedError {
    return new NotImplementedError('Media features are disabled');
  }
}
