import { describe, expect, it, vi } from 'vitest';
import UploadMediaDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaDTO';
import ConfirmMediaUploadDTO from '@binaryfrost/snowcms-client/dto/media/ConfirmMediaUploadDTO';
import MediaService from '../../../../src/server/modules/media/MediaService';
import { HookRegistry } from '../../../../src/server/plugins/hooks';
import { mediaModel } from '../../helpers/builders';
import { paged } from '../../helpers/mocks';

function setup() {
  const mediaRepo = {
    getAllMedia: vi.fn(),
    getMediaForWebsite: vi.fn(),
    getUsedStorage: vi.fn().mockResolvedValue(0),
    exists: vi.fn().mockResolvedValue(false),
    createMedia: vi.fn().mockResolvedValue(undefined),
    deleteMedia: vi.fn().mockResolvedValue(undefined),
    deleteAllMediaForWebsite: vi.fn().mockResolvedValue(undefined),
    withTransaction: vi.fn()
  };
  const config = {
    getMaxSize: vi.fn(() => 1000),
    getMaxStorage: vi.fn(() => 5000),
    getS3PublicUrl: vi.fn(() => 'https://cdn.example.com')
  };
  const s3 = {
    createPreSignedUrl: vi.fn().mockResolvedValue('https://upload.example.com/signed'),
    deleteFile: vi.fn().mockResolvedValue(undefined),
    deleteFolder: vi.fn().mockResolvedValue(undefined)
  };
  const encrypt = {
    hmac: vi.fn(async (payload: string) => `hmac:${payload}`),
    secureCompare: vi.fn(async (a: string, b: string) => a === b)
  };
  const time = { timestampSec: vi.fn(() => 999) };
  const mediaSettings = { isMimeTypeAllowed: vi.fn().mockResolvedValue(true) };
  const transaction = { run: vi.fn(async (cb: any) => cb('trx')) };
  mediaRepo.withTransaction.mockReturnValue(mediaRepo);
  const service = new MediaService(
    mediaRepo as any,
    config as any,
    s3 as any,
    encrypt as any,
    time as any,
    mediaSettings as any,
    transaction as any
  );
  return { service, mediaRepo, config, s3, encrypt, time, mediaSettings, transaction };
}

function upload(overrides: Record<string, any> = {}) {
  return UploadMediaDTO.fromJSON({
    name: 'photo.png', size: 120, type: 'image/png', thumbnail: null, ...overrides
  });
}

describe('MediaService', () => {
  it('lists media and returns media config', async () => {
    const { service, mediaRepo } = setup();
    mediaRepo.getAllMedia.mockResolvedValue(paged([mediaModel()], 2));
    const list = await service.getAllMedia('w1', 'search', 'image/*', { page: 2 });
    expect(mediaRepo.getAllMedia).toHaveBeenCalledWith('w1', 'search', 'image/*', { page: 2 });
    expect(list.toJSON()).toEqual({
      _metadata: { page: 2, pages: 2 },
      media: [{
        id: 'm1',
        websiteId: 'w1',
        origFileName: 'file.txt',
        fileName: '2026/01/abc-file.txt',
        fileSize: 12,
        fileType: 'text/plain',
        thumbName: null,
        timestamp: 1234,
        url: 'https://cdn.example.com/media/w1/2026/01/abc-file.txt',
        thumbUrl: null
      }]
    });

    mediaRepo.getUsedStorage.mockResolvedValue(300);
    await expect(service.getMediaConfig('w1')).resolves.toMatchObject({ maxSize: 1000, maxStorage: 5000, usedStorage: 300 });
    expect(service.isEnabled()).toBe(true);
  });

  it('gets scoped media with URLs and rejects missing media', async () => {
    const { service, mediaRepo } = setup();
    mediaRepo.getMediaForWebsite.mockResolvedValue(mediaModel({ thumbName: 'thumb.txt' }));
    const dto = await service.getMedia('m1', 'w1');
    expect(mediaRepo.getMediaForWebsite).toHaveBeenCalledWith('m1', 'w1');
    expect(dto.toJSON()).toMatchObject({
      url: 'https://cdn.example.com/media/w1/2026/01/abc-file.txt',
      thumbUrl: 'https://cdn.example.com/media/w1/thumb.txt'
    });

    mediaRepo.getMediaForWebsite.mockResolvedValue(null);
    await expect(service.getMedia('missing', 'w1')).rejects.toThrow('Media not found');
  });

  it('validates upload size, storage, and MIME type', async () => {
    const { service, mediaRepo } = setup();
    await expect(service.uploadMedia('w1', upload({ size: 2000 }))).rejects.toThrow('File is too big');
    await expect(service.uploadMedia('w1', upload({
      size: 10, thumbnail: { size: 2000, type: 'image/png' }
    }))).rejects.toThrow('File is too big');

    mediaRepo.getUsedStorage.mockResolvedValue(4990);
    await expect(service.uploadMedia('w1', upload({ size: 20 }))).rejects.toThrow('exceed allocated storage');

    mediaRepo.getUsedStorage.mockResolvedValue(0);
    await expect(service.uploadMedia('w1', upload({ type: 'text/html' }))).rejects.toThrow('not allowed');
  });

  it('uploads media through hooks, HMACs metadata, and returns presigned URLs', async () => {
    const { service, config, s3, encrypt } = setup();
    config.getMaxSize();
    const events: string[] = [];
    HookRegistry.set('beforeMediaCreateHook', [() => { events.push('before'); }]);
    HookRegistry.set('afterMediaCreateHook', [() => { events.push('after'); }]);

    const result = await service.uploadMedia('w1', upload());

    expect(events).toEqual(['before', 'after']);
    expect(s3.createPreSignedUrl).toHaveBeenCalledWith(expect.stringMatching(/^media\/w1\/\d{4}\/\d{2}\/.+photo\.png$/), 'image/png', 120);
    expect(encrypt.hmac).toHaveBeenCalledWith(expect.stringContaining('.w1.photo.png.'));
    expect(result.toJSON()).toMatchObject({
      id: expect.any(String),
      image: { origFileName: 'photo.png', url: 'https://upload.example.com/signed' },
      thumbnail: null,
      hmac: expect.stringContaining('hmac:')
    });
  });

  it('uploads thumbnails with their own presigned URL', async () => {
    const { service, s3, encrypt } = setup();
    const result = await service.uploadMedia('w1', upload({
      thumbnail: { size: 20, type: 'image/png' }
    }));
    expect(s3.createPreSignedUrl).toHaveBeenCalledTimes(2);
    expect(result.toJSON().thumbnail).toMatchObject({
      name: expect.stringContaining('thumb-'),
      url: 'https://upload.example.com/signed'
    });
    expect(encrypt.hmac.mock.calls[0][0]).toMatch(/thumb-/);
  });

  it('confirms valid uploads once and is idempotent for existing media', async () => {
    const { service, mediaRepo, encrypt } = setup();
    const after = vi.fn();
    HookRegistry.set('afterMediaConfirmHook', [after]);
    const hmac = 'valid-hmac';
    encrypt.secureCompare.mockResolvedValue(true);
    const confirm = ConfirmMediaUploadDTO.fromJSON({
      id: 'm1',
      hmac,
      data: {
        image: { name: 'photo.png', s3Name: '2026/01/abc-photo.png', size: 120, type: 'image/png' }
      }
    });

    await expect(service.confirmUploadMedia('w1', confirm)).resolves.toBe('m1');
    expect(mediaRepo.createMedia).toHaveBeenCalled();
    expect(after).toHaveBeenCalledWith({ media: expect.objectContaining({ id: 'm1', websiteId: 'w1' }) });
    expect(mediaRepo.createMedia.mock.calls[0][0].getWebsiteId()).toBe('w1');
    expect(encrypt.hmac.mock.calls[0][0]).toContain('m1.w1.photo.png.2026/01/abc-photo.png.120.image/png.');

    mediaRepo.exists.mockResolvedValue(true);
    mediaRepo.createMedia.mockClear();
    after.mockClear();
    await expect(service.confirmUploadMedia('w1', confirm)).resolves.toBe('m1');
    expect(mediaRepo.createMedia).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it('rejects confirmations with invalid HMACs', async () => {
    const { service, encrypt, mediaRepo } = setup();
    encrypt.secureCompare.mockResolvedValue(false);
    const confirm = ConfirmMediaUploadDTO.fromJSON({
      id: 'm1',
      hmac: 'bad',
      data: { image: { name: 'photo.png', s3Name: 's3', size: 1, type: 'image/png' } }
    });
    await expect(service.confirmUploadMedia('w1', confirm)).rejects.toThrow('Invalid HMAC');
    expect(mediaRepo.createMedia).not.toHaveBeenCalled();
  });

  it('deletes media after DB removal and logs S3 cleanup failures', async () => {
    const { service, mediaRepo, s3 } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const events: string[] = [];
    mediaRepo.getMediaForWebsite.mockResolvedValue(mediaModel({ thumbName: 'thumb.txt' }));
    HookRegistry.set('beforeMediaDeleteHook', [() => { events.push('before'); }]);
    HookRegistry.set('afterMediaDeleteHook', [() => { events.push('after'); }]);

    await service.deleteMedia('w1', 'm1');

    expect(mediaRepo.getMediaForWebsite).toHaveBeenCalledWith('m1', 'w1');
    expect(events).toEqual(['before', 'after']);
    expect(mediaRepo.deleteMedia).toHaveBeenCalledWith('m1', 'w1');
    expect(s3.deleteFile).toHaveBeenCalledWith('media/w1/2026/01/abc-file.txt');
    expect(s3.deleteFile).toHaveBeenCalledWith('media/w1/thumb.txt');
    expect(mediaRepo.deleteMedia.mock.invocationCallOrder[0])
      .toBeLessThan(s3.deleteFile.mock.invocationCallOrder[0]);

    s3.deleteFile.mockRejectedValue(new Error('S3 down'));
    await expect(service.deleteMedia('w1', 'm1')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[MediaService]', expect.stringContaining('Failed to delete media files for media m1: Error: S3 down'));
  });

  it('rejects deleting missing media and deletes website media folders', async () => {
    const { service, mediaRepo, s3 } = setup();
    mediaRepo.getMediaForWebsite.mockResolvedValue(null);
    await expect(service.deleteMedia('w1', 'missing')).rejects.toThrow('Media not found');
    await service.deleteAllMediaFilesForWebsite('w1');
    expect(s3.deleteFolder).toHaveBeenCalledWith('media/w1/');
  });
});
