import { describe, expect, it } from 'vitest';
import DisabledMediaService from '../../../../src/server/modules/media/DisabledMediaService';
import DisabledS3Service from '../../../../src/server/modules/media/DisabledS3Service';
import NotImplementedError from '../../../../src/common/errors/base/NotImplementedError';

describe('DisabledMediaService', () => {
  it('reports itself disabled and throws for every operation', async () => {
    const service = new DisabledMediaService();
    expect(service.isEnabled()).toBe(false);

    const calls: Array<() => Promise<any>> = [
      () => service.getAllMedia(),
      () => service.getMedia(),
      () => service.getMediaConfig(),
      () => service.uploadMedia(),
      () => service.confirmUploadMedia(),
      () => service.deleteMedia(),
      () => service.deleteAllMediaFilesForWebsite()
    ];
    for (const call of calls) {
      // eslint-disable-next-line no-await-in-loop
      await expect(call()).rejects.toBeInstanceOf(NotImplementedError);
    }
    await expect(service.getMedia()).rejects.toThrow('Media features are disabled');
  });
});

describe('DisabledS3Service', () => {
  it('throws for every S3 operation', async () => {
    const service = new DisabledS3Service();
    await expect(async () => service.createPreSignedUrl())
      .rejects.toBeInstanceOf(NotImplementedError);
    await expect(async () => service.deleteFile()).rejects.toBeInstanceOf(NotImplementedError);
    await expect(async () => service.deleteFolder()).rejects.toBeInstanceOf(NotImplementedError);
    await expect(async () => service.deleteFolder()).rejects.toThrow('S3 features disabled');
  });
});
