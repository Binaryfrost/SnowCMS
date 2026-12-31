import { basename, extname } from 'path';
import type { Knex } from 'knex';
import slug from 'slug';
import ConfirmMediaUploadDTO from '@binaryfrost/snowcms-client/dto/media/ConfirmMediaUploadDTO';
import MediaConfigDTO from '@binaryfrost/snowcms-client/dto/media/MediaConfigDTO';
import MediaCreateDTO from '@binaryfrost/snowcms-client/dto/media/MediaCreateDTO';
import MediaDTO from '@binaryfrost/snowcms-client/dto/media/MediaDTO';
import MediaListDTO from '@binaryfrost/snowcms-client/dto/media/MediaListDTO';
import MediaWithUrlsDTO from '@binaryfrost/snowcms-client/dto/media/MediaWithUrlsDTO';
import UploadMediaDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaDTO';
import UploadMediaResponseDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaResponseDTO';
import NotFoundError from '../../../common/errors/base/NotFoundError';
import PaginatedQuery, { PaginatedQueryOpts } from '../../database/PaginatedQuery';
import Service from '../Service';
import DatabaseTransactionService from '../common/DatabaseTransactionService';
import MediaModel from './MediaModel';
import MediaRepository from './MediaRepository';
import type MediaSettingsService from './MediaSettingsService';
import EncryptionService from '../common/EncryptionService';
import MediaConfigProvider from '../config/MediaConfigProvider';
import { BLOCKED_MIME_TYPES } from '../../../common/blocked-mime-types';
import TimeService from '../common/TimeService';
import BadRequestError from '../../../common/errors/base/BadRequestError';
import InvalidHmacError from '../../../common/errors/InvalidHmacError';
import type { IS3Service } from './S3Service';

export interface IMediaService {
  isEnabled(): boolean
  getAllMedia(
    websiteId: string,
    search?: string,
    mime?: string,
    opts?: PaginatedQueryOpts
  ): Promise<MediaListDTO>;
  getMedia(id: string, websiteId: string): Promise<MediaWithUrlsDTO>
  getMediaConfig(websiteId: string): Promise<MediaConfigDTO>
  uploadMedia(websiteId: string, upload: UploadMediaDTO): Promise<UploadMediaResponseDTO>
  confirmUploadMedia(websiteId: string, confirm: ConfirmMediaUploadDTO): Promise<string>
  deleteMedia(websiteId: string, id: string): Promise<void>
  deleteMediaInTransaction(trx: Knex.Transaction, websiteId: string, id: string): Promise<MediaDTO>
  deleteAllMediaForWebsiteInTransaction(trx: Knex.Transaction, websiteId: string): Promise<void>
  deleteAllMediaFilesForWebsite(websiteId: string): Promise<void>
}

export default class MediaService extends Service implements IMediaService {
  private mediaRepo: MediaRepository;
  private config: MediaConfigProvider;
  private s3: IS3Service;
  private encrypt: EncryptionService;
  private time: TimeService;
  private mediaSettings: MediaSettingsService;
  private transactionService: DatabaseTransactionService;

  constructor(
    mediaRepo: MediaRepository,
    config: MediaConfigProvider,
    s3: IS3Service,
    encrypt: EncryptionService,
    time: TimeService,
    mediaSettings: MediaSettingsService,
    transactionService: DatabaseTransactionService
  ) {
    super();
    this.mediaRepo = mediaRepo;
    this.config = config;
    this.s3 = s3;
    this.encrypt = encrypt;
    this.time = time;
    this.mediaSettings = mediaSettings;
    this.transactionService = transactionService;
  }

  isEnabled(): boolean {
    return true;
  }

  async getAllMedia(
    websiteId: string,
    search?: string,
    mime?: string,
    opts?: PaginatedQueryOpts
  ): Promise<MediaListDTO> {
    const media = await this.mediaRepo.getAllMedia(websiteId, search, mime, opts);
    return this.adaptMedia(opts?.page || 1, media);
  }

  async getMedia(id: string, websiteId: string): Promise<MediaWithUrlsDTO> {
    const media = await this.mediaRepo.getMediaForWebsite(id, websiteId);
    if (!media) {
      throw new NotFoundError('Media not found');
    }
    return this.adaptMediumWithUrls(media);
  }

  async getMediaConfig(websiteId: string): Promise<MediaConfigDTO> {
    return new MediaConfigDTO(
      this.config.getMaxSize(),
      this.config.getMaxStorage(),
      await this.mediaRepo.getUsedStorage(websiteId)
    );
  }

  private generateMediaUrl(websiteId: string, fileName: string): string {
    const publicUrl = this.config.getS3PublicUrl();
    return new URL(`/media/${websiteId}/${fileName}`, publicUrl).toString();
  }

  private adaptMediumWithUrls(media: MediaModel): MediaWithUrlsDTO {
    return new MediaWithUrlsDTO(
      media.getId(),
      media.getWebsiteId(),
      media.getOrigFileName(),
      media.getFileName(),
      media.getFileSize(),
      media.getFileType(),
      media.getThumbName(),
      media.getTimestamp(),
      this.generateMediaUrl(media.getWebsiteId(), media.getFileName()),
      media.getThumbName() ?
        this.generateMediaUrl(media.getWebsiteId(), media.getThumbName()!) : null
    );
  }

  private adaptMedium(media: MediaModel): MediaDTO {
    return new MediaDTO(
      media.getId(),
      media.getWebsiteId(),
      media.getOrigFileName(),
      media.getFileName(),
      media.getFileSize(),
      media.getFileType(),
      media.getThumbName(),
      media.getTimestamp()
    );
  }

  private async adaptMedia(
    page: number,
    paginatedClient: PaginatedQuery<MediaModel>
  ): Promise<MediaListDTO> {
    const { pages } = await paginatedClient.metadata();
    const media = await paginatedClient.getPage(page);

    return new MediaListDTO(
      page,
      pages,
      media.map((medium) => this.adaptMediumWithUrls(medium))
    );
  }

  private getUrlTimePart(): string {
    const date = new Date();
    const year = date.getUTCFullYear();
    // Month starts at 0
    const month = date.getUTCMonth() + 1;

    return `${year}/${month.toString().padStart(2, '0')}`;
  }

  private generateMediaUrlPath(websiteId: string, fileName: string): string {
    return `media/${websiteId}/${fileName}`;
  }

  private async generateHmac(
    id: string,
    websiteId: string,
    origFileName: string,
    newFileName: string,
    size: number,
    type: string,
    thumbnailName: string | null | undefined): Promise<string> {
    return this.encrypt.hmac([
      id, websiteId, origFileName, newFileName, size, type, thumbnailName
    ].join('.'));
  }

  async uploadMedia(websiteId: string, upload: UploadMediaDTO): Promise<UploadMediaResponseDTO> {
    const maxSize = this.config.getMaxSize();
    const maxStorage = this.config.getMaxStorage();
    const usedStorage = await this.mediaRepo.getUsedStorage(websiteId);
    if ((upload.size > maxSize) || ((upload.thumbnail?.size || 0) > maxSize)) {
      throw new BadRequestError('File is too big');
    }

    if (usedStorage + upload.size > maxStorage) {
      throw new BadRequestError('Uploading file would exceed allocated storage');
    }

    if (BLOCKED_MIME_TYPES.includes(upload.type)) {
      throw new BadRequestError(`File type ${upload.type} is not allowed`);
    }

    if (!(await this.mediaSettings.isMimeTypeAllowed(websiteId, upload.type))) {
      throw new BadRequestError(`File type ${upload.type} is not allowed`);
    }

    const id = MediaModel.generateId();
    const shortId = id.split('-').reverse()[0];
    const extension = extname(upload.name).toLowerCase();
    const imgSlug = slug(basename(upload.name, extension)).substring(0, 48);
    const imgBaseName = `${shortId}-${imgSlug}${extension}`;
    const newFileName = `${this.getUrlTimePart()}/${imgBaseName}`;
    const thumbName = upload.thumbnail ?
      `${this.getUrlTimePart()}/thumb-${imgBaseName}` : null;

    const media = new MediaCreateDTO(
      id,
      websiteId,
      upload.name,
      newFileName,
      upload.size,
      upload.type,
      thumbName
    );

    await this.callHook('beforeMediaCreateHook', { media });

    // Re-read the DTO after the before-hook so hook modifications take effect.
    // A thumbnail is only usable if the upload included thumbnail metadata.
    const hasThumbnail = !!media.thumbName && !!upload.thumbnail;

    const hmac = await this.generateHmac(
      media.id,
      websiteId,
      media.origFileName,
      media.fileName,
      media.fileSize,
      media.fileType,
      hasThumbnail ? media.thumbName : null
    );

    const response = new UploadMediaResponseDTO(
      media.id,
      {
        name: media.fileName,
        origFileName: media.origFileName,
        url: await this.s3.createPreSignedUrl(
          this.generateMediaUrlPath(websiteId, media.fileName),
          media.fileType,
          media.fileSize
        )
      },
      hasThumbnail ? {
        name: media.thumbName!,
        url: await this.s3.createPreSignedUrl(
          this.generateMediaUrlPath(websiteId, media.thumbName!),
          upload.thumbnail!.type,
          upload.thumbnail!.size
        )
      } : null,
      hmac
    );

    await this.callHook('afterMediaCreateHook', { media });

    return response;
  }

  async confirmUploadMedia(websiteId: string, confirm: ConfirmMediaUploadDTO): Promise<string> {
    const { id, data, hmac } = confirm;
    const { image, thumbnail } = data;
    const computedHmac = await this.generateHmac(
      id,
      websiteId,
      image.name,
      image.s3Name,
      image.size,
      image.type,
      thumbnail?.s3Name
    );

    if (!(await this.encrypt.secureCompare(hmac, computedHmac))) {
      throw new InvalidHmacError();
    }

    if (await this.mediaRepo.exists(id)) {
      return id;
    }

    const media = new MediaModel(
      id,
      websiteId,
      image.name,
      image.s3Name,
      image.size,
      image.type,
      this.time.timestampSec(),
      thumbnail?.s3Name
    );

    await this.mediaRepo.createMedia(media);

    await this.callHook('afterMediaConfirmHook', {
      media: this.adaptMediumWithUrls(media)
    });

    return id;
  }

  async deleteMedia(websiteId: string, id: string): Promise<void> {
    const dto = await this.prepareDelete(websiteId, id);
    const deleted = await this.transactionService.run(
      (trx) => this.deleteMediaInTransaction(trx, websiteId, id, dto)
    );

    const toDelete = [
      this.generateMediaUrlPath(websiteId, deleted.fileName),
      deleted.thumbName && this.generateMediaUrlPath(websiteId, deleted.thumbName)
    ].filter(Boolean);

    await this.callHook('afterMediaDeleteHook', { media: deleted });

    try {
      await Promise.all(
        toDelete.map((file) => this.s3.deleteFile(file!))
      );
    } catch (e) {
      this.getLogger().warn(`Failed to delete media files for media ${id}: ${e}`);
    }
  }

  private async prepareDelete(
    websiteId: string,
    id: string,
    trx?: Knex.Transaction
  ): Promise<MediaDTO> {
    const mediaRepo = trx ? this.mediaRepo.withTransaction(trx) : this.mediaRepo;
    const media = await mediaRepo.getMediaForWebsite(id, websiteId);
    if (!media) {
      throw new NotFoundError('Media not found');
    }

    const dto = this.adaptMedium(media);
    await this.callHook('beforeMediaDeleteHook', { media: dto });
    return dto;
  }

  async deleteMediaInTransaction(
    trx: Knex.Transaction,
    websiteId: string,
    id: string,
    prepared?: MediaDTO
  ): Promise<MediaDTO> {
    const dto = prepared ?? await this.prepareDelete(websiteId, id, trx);
    const mediaRepo = this.mediaRepo.withTransaction(trx);
    if (prepared) {
      const existing = await mediaRepo.getMediaForWebsite(id, websiteId);
      if (!existing) {
        throw new NotFoundError('Media not found');
      }
    }
    await mediaRepo.deleteMedia(id, websiteId);
    return dto;
  }

  async deleteAllMediaForWebsiteInTransaction(
    trx: Knex.Transaction,
    websiteId: string
  ): Promise<void> {
    await this.mediaRepo.withTransaction(trx).deleteAllMediaForWebsite(websiteId);
  }

  async deleteAllMediaFilesForWebsite(websiteId: string): Promise<void> {
    await this.s3.deleteFolder(`media/${websiteId}/`);
  }
}
