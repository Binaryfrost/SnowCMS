import { describe, expect, it, vi } from 'vitest';
import MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import UpdateMediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/UpdateMediaSettingsDTO';
import UploadMediaDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaDTO';
import MediaSettingsModel from '../../../../src/server/modules/media/MediaSettingsModel';
import MediaSettingsService from '../../../../src/server/modules/media/MediaSettingsService';
import MediaService from '../../../../src/server/modules/media/MediaService';
import { mimeTypeMatch } from '../../../../src/common/util';

function setupSettings() {
  const settingsRepo = {
    getMediaSettingsForWebsite: vi.fn().mockResolvedValue(null),
    saveMediaSettings: vi.fn().mockResolvedValue(undefined),
    deleteMediaSettingsForWebsite: vi.fn().mockResolvedValue(undefined),
    withTransaction: vi.fn()
  };
  settingsRepo.withTransaction.mockReturnValue(settingsRepo);
  const service = new MediaSettingsService(settingsRepo as any);
  return { service, settingsRepo };
}

describe('MediaSettingsService', () => {
  it('returns default settings when none are stored', async () => {
    const { service } = setupSettings();
    const dto = await service.getMediaSettings('w1');
    expect(dto.toJSON()).toEqual({
      websiteId: 'w1',
      mediaFilter: null
    });
  });

  it('saves and returns media filter settings', async () => {
    const { service, settingsRepo } = setupSettings();
    const update = UpdateMediaSettingsDTO.fromJSON({
      mediaFilter: { type: 'allow', mimeTypes: ['image/*', 'application/pdf'] }
    });

    await service.updateMediaSettings('w1', update);

    expect(settingsRepo.saveMediaSettings).toHaveBeenCalledTimes(1);
    const saved = settingsRepo.saveMediaSettings.mock.calls[0][0] as MediaSettingsModel;
    expect(saved.getWebsiteId()).toBe('w1');
    expect(saved.getMediaFilter()).toEqual({
      type: 'allow',
      mimeTypes: ['image/*', 'application/pdf']
    });

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(saved);
    const dto = await service.getMediaSettings('w1');
    expect(dto.toJSON()).toEqual({
      websiteId: 'w1',
      mediaFilter: { type: 'allow', mimeTypes: ['image/*', 'application/pdf'] }
    });
  });

  it('applies allow, block, wildcard, empty, and built-in filter rules', async () => {
    const { service, settingsRepo } = setupSettings();

    await expect(service.isMimeTypeAllowed('w1', 'image/png')).resolves.toBe(true);
    await expect(service.isMimeTypeAllowed('w1', 'text/html')).resolves.toBe(false);

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(
      new MediaSettingsModel('w1', { type: 'allow', mimeTypes: ['image/*'] })
    );
    await expect(service.isMimeTypeAllowed('w1', 'image/png')).resolves.toBe(true);
    await expect(service.isMimeTypeAllowed('w1', 'application/pdf')).resolves.toBe(false);
    await expect(service.isMimeTypeAllowed('w1', 'text/html')).resolves.toBe(false);

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(
      new MediaSettingsModel('w1', { type: 'allow', mimeTypes: ['text/html'] })
    );
    await expect(service.isMimeTypeAllowed('w1', 'text/html')).resolves.toBe(false);

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(
      new MediaSettingsModel('w1', { type: 'block', mimeTypes: ['image/*'] })
    );
    await expect(service.isMimeTypeAllowed('w1', 'image/png')).resolves.toBe(false);
    await expect(service.isMimeTypeAllowed('w1', 'imagefoo/png')).resolves.toBe(true);
    await expect(service.isMimeTypeAllowed('w1', 'application/pdf')).resolves.toBe(true);

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(
      new MediaSettingsModel('w1', { type: 'block', mimeTypes: ['application/pdf'] })
    );
    await expect(service.isMimeTypeAllowed('w1', 'application/PDF')).resolves.toBe(false);
    await expect(
      service.isMimeTypeAllowed('w1', 'application/pdf; charset=binary')
    ).resolves.toBe(false);
    await expect(service.isMimeTypeAllowed('w1', 'application/json')).resolves.toBe(true);

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(
      new MediaSettingsModel('w1', { type: 'allow', mimeTypes: ['application/pdf'] })
    );
    await expect(service.isMimeTypeAllowed('w1', 'application/PDF')).resolves.toBe(true);
    await expect(
      service.isMimeTypeAllowed('w1', 'text/html; charset=utf-8')
    ).resolves.toBe(false);

    settingsRepo.getMediaSettingsForWebsite.mockResolvedValue(
      new MediaSettingsModel('w1', { type: 'allow', mimeTypes: [] })
    );
    await expect(service.isMimeTypeAllowed('w1', 'application/pdf')).resolves.toBe(true);
  });

  it('normalizes MIME values and respects wildcard boundaries', () => {
    expect(mimeTypeMatch('image/png', 'image/*')).toBe(true);
    expect(mimeTypeMatch('imagefoo/png', 'image/*')).toBe(false);
    expect(mimeTypeMatch('image/', 'image/*')).toBe(false);
    expect(mimeTypeMatch('application/PDF', 'application/pdf')).toBe(true);
    expect(mimeTypeMatch('application/pdf; charset=binary', 'application/pdf')).toBe(true);
  });

  it('validates filter types and mime types in DTOs', () => {
    expect(() => new MediaFilterDTO('invalid' as any, [])).toThrow();
    expect(() => new MediaFilterDTO('allow', ['invalid'])).toThrow();
    expect(() => new MediaFilterDTO('allow', ['image/ '])).toThrow();
    expect(() => new MediaFilterDTO('allow', ['image//png'])).toThrow();
    expect(() => new MediaFilterDTO('allow', ['application/pdf'])).not.toThrow();
    expect(new MediaFilterDTO('block', ['image/*']).toJSON()).toEqual({
      type: 'block',
      mimeTypes: ['image/*']
    });
    expect(UpdateMediaSettingsDTO.fromJSON({}).toJSON()).toEqual({
      mediaFilter: null
    });
  });
});

describe('MediaService media filter enforcement', () => {
  it('rejects uploads disallowed by the website media filter', async () => {
    const mediaRepo = {
      getUsedStorage: vi.fn().mockResolvedValue(0),
      createMedia: vi.fn()
    };
    const config = {
      getMaxSize: vi.fn(() => 1000),
      getMaxStorage: vi.fn(() => 5000)
    };
    const settings = {
      isMimeTypeAllowed: vi.fn().mockResolvedValue(false)
    };
    const transaction = { run: vi.fn(async (cb: any) => cb('trx')) };
    const service = new MediaService(
      mediaRepo as any,
      config as any,
      {} as any,
      {} as any,
      {} as any,
      settings as any,
      transaction as any
    );

    const upload = UploadMediaDTO.fromJSON({
      name: 'photo.png', size: 120, type: 'image/png', thumbnail: null
    });

    await expect(service.uploadMedia('w1', upload)).rejects.toThrow('not allowed');
    expect(settings.isMimeTypeAllowed).toHaveBeenCalledWith('w1', 'image/png');
  });
});
