import { beforeEach, describe, expect, it, vi } from 'vitest';

import S3Service from '../../../../src/server/modules/media/S3Service';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  getSignedUrl: vi.fn(),
  clientOptions: null as any
}));

vi.mock('@aws-sdk/client-s3', () => {
  class Command {
    input: any;
    constructor(input: any) { this.input = input; }
  }
  class S3Client {
    constructor(options: any) { mocks.clientOptions = options; }
    send(command: any) { return mocks.send(command); }
  }
  return {
    S3Client,
    PutObjectCommand: Command,
    DeleteObjectCommand: Command,
    DeleteObjectsCommand: Command,
    ListObjectsV2Command: Command
  };
});

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: mocks.getSignedUrl
}));

describe('S3Service', () => {
  const config = {
    getS3AccessKeyId: () => 'access',
    getS3SecretAccessKey: () => 'secret',
    getS3Region: () => 'us-east-1',
    getS3Endpoint: () => 'http://localhost:9000',
    getS3Bucket: () => 'bucket'
  };

  beforeEach(() => {
    mocks.getSignedUrl.mockResolvedValue('http://signed');
    mocks.send.mockResolvedValue({});
    mocks.clientOptions = null;
  });

  it('creates a presigned PUT URL', async () => {
    const service = new S3Service(config as any);
    await expect(service.createPreSignedUrl('media/a.txt', 'text/plain', 12)).resolves.toBe('http://signed');
    expect(mocks.clientOptions).toMatchObject({
      region: 'us-east-1',
      endpoint: 'http://localhost:9000',
      credentials: { accessKeyId: 'access', secretAccessKey: 'secret' }
    });
    const sentClient = mocks.getSignedUrl.mock.calls[0][0];
    expect(sentClient).toBeDefined();
    expect(mocks.getSignedUrl.mock.calls[0][1].input).toEqual({
      Bucket: 'bucket',
      Key: 'media/a.txt',
      ContentType: 'text/plain',
      ContentLength: 12
    });
    expect(mocks.getSignedUrl.mock.calls[0][2]).toEqual({ expiresIn: 300 });
  });

  it('deletes a single file', async () => {
    const service = new S3Service(config as any);
    await service.deleteFile('media/a.txt');
    expect(mocks.send.mock.calls[0][0].input).toEqual({
      Bucket: 'bucket',
      Key: 'media/a.txt'
    });
  });

  it('recursively deletes folder pages and logs object errors', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.send
      .mockResolvedValueOnce({
        KeyCount: 2,
        Contents: [{ Key: 'media/a.txt' }, { Key: 'media/b.txt' }],
        NextContinuationToken: 'next'
      })
      .mockResolvedValueOnce({
        Errors: [{ Key: 'media/a.txt', Code: 'AccessDenied' }]
      })
      .mockResolvedValueOnce({ KeyCount: 1, Contents: [{ Key: 'media/c.txt' }] })
      .mockResolvedValueOnce({ KeyCount: 0 });

    const service = new S3Service(config as any);
    await service.deleteFolder('media/');

    expect(mocks.send).toHaveBeenCalledTimes(4);
    expect(mocks.send.mock.calls[1][0].input).toEqual({
      Bucket: 'bucket',
      Delete: { Objects: [{ Key: 'media/a.txt' }, { Key: 'media/b.txt' }], Quiet: false }
    });
    expect(mocks.send.mock.calls[2][0].input.ContinuationToken).toBe('next');
    expect(log).toHaveBeenCalledWith('[S3Service]', expect.stringContaining('media/a.txt could not be deleted'));
  });

  it('does nothing for an empty folder', async () => {
    mocks.send.mockResolvedValueOnce({ KeyCount: 0 });
    const service = new S3Service(config as any);
    await expect(service.deleteFolder('media/')).resolves.toBeUndefined();
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
});
