import { Box, Modal, Progress, Stack, Text, rem } from '@mantine/core';
import { Dropzone, MIME_TYPES } from '@mantine/dropzone';
import { IconFileUpload, IconUpload, IconX } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import UploadMediaResponseDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaResponseDTO';
import UploadMediaDTO from '@binaryfrost/snowcms-client/dto/media/UploadMediaDTO';
import ConfirmMediaUploadDTO from '@binaryfrost/snowcms-client/dto/media/ConfirmMediaUploadDTO';
import ConfirmMediaUploadResponseDTO from '@binaryfrost/snowcms-client/dto/media/ConfirmMediaUploadResponseDTO';
import type MediaConfigDTO from '@binaryfrost/snowcms-client/dto/media/MediaConfigDTO';
import type MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import { bytesToReadableUnits, generateThumbnail } from '../../util/media';
import { postDTO, s3Upload } from '../../util/api';
import { handleFormResponseNotification } from '../../util/form';
import {
  isMimeTypeAllowedByMediaFilter,
  isMimeTypeBlocked,
  mimeTypeMatch
} from '../../../common/util';
import MediaStorageUsage from '../MediaStorageUsage';

export interface MediaUploadFormProps {
  websiteId: string
  config: MediaConfigDTO
  opened: boolean
  mimeTypes?: string[]
  mediaFilter?: MediaFilterDTO | null
  close: () => void
}

/**
 * Can contain either the bytes or upload percentage
 */
interface UploadMetadata {
  file: number
  thumbnail: number
}

function calculateUploadProgress(
  uploadBytes: UploadMetadata, uploadProgress: UploadMetadata
) {
  if (!uploadBytes || !uploadProgress) return 0;
  const fileSize = uploadBytes.file || 0;
  const thumbnailSize = uploadBytes.thumbnail || 0;
  const uploadFileBytes = uploadProgress.file || 0;
  const uploadThumbnailBytes = uploadProgress.thumbnail || 0;

  const combinedSize = fileSize + thumbnailSize;
  const calculatePercentage = (file: number, progress: number) => Math.min((file / combinedSize) * progress, 1);
  const fileSizePercentage = calculatePercentage(fileSize, uploadFileBytes);
  const thumbnailSizePercentage = calculatePercentage(thumbnailSize, uploadThumbnailBytes);
  return Math.min(fileSizePercentage + thumbnailSizePercentage, 1) * 100;
}

export default function MediaUploadForm({
  websiteId, config, opened, mimeTypes, mediaFilter, close
}: MediaUploadFormProps) {
  const [usedStorage, setUsedStorage] = useState(config.usedStorage);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadMetadata>(null);
  const uploadBytes = useRef<UploadMetadata>(null);

  const hasMimeTypeSettings = !!mimeTypes && mimeTypes.length > 0;
  let accept: string[] | undefined;
  if (hasMimeTypeSettings) {
    accept = mimeTypes;
  } else if (mediaFilter?.type === 'allow' && mediaFilter.mimeTypes.length > 0) {
    accept = mediaFilter.mimeTypes;
  }

  /*
   * Browsers only accept some wildcard mime types. This causes UX issues if other mime
   * types (e.g. `application/*` are used). Since the accept filter is purely client-side
   * UX instead of validation (which is performed on drop and on server), we unset the
   * accept filter to allow the file selector dialog to show all files.
   */
  const BROWSER_ALLOWED_WILDCARDS = ['image/*', 'audio/*', 'video/*'];
  if (accept) {
    const acceptHasUnallowedWildcard = accept.some((mime) => (
      mime.endsWith('/*') && !BROWSER_ALLOWED_WILDCARDS.includes(mime)
    ));
    if (acceptHasUnallowedWildcard) accept = undefined;
  }

  return (
    <Modal opened={opened} title="Upload Media" zIndex={300}
      closeOnClickOutside={!uploading} closeOnEscape={!uploading} withCloseButton={!uploading}
      onClose={close}>
      <Stack>
        <MediaStorageUsage config={{
          ...config,
          usedStorage
        }} />
        {error && <Text c="red">{error}</Text>}
        <Dropzone
          multiple={false} loading={uploading} accept={accept}
          onDrop={async (files) => {
            try {
              const file = files[0];
              const fileType = file.type || 'application/octet-stream';

              if (usedStorage + file.size > config.maxStorage) {
                throw new Error('Unable to upload file without exceeding allocated storage');
              }

              const mimeTypeAllowed = hasMimeTypeSettings ?
                !isMimeTypeBlocked(fileType) &&
                  mimeTypes.some((type) => mimeTypeMatch(fileType, type)) :
                isMimeTypeAllowedByMediaFilter(fileType, mediaFilter);
              if (!mimeTypeAllowed) {
                throw new Error(`File type ${fileType} is not allowed`);
              }

              setError(null);
              setUploadProgress(null);
              setUploading(true);

              const generateThumbnailFor = [
                MIME_TYPES.jpeg,
                MIME_TYPES.png,
                MIME_TYPES.gif
              ];
              const thumbnail = generateThumbnailFor.includes(fileType as any) &&
                await generateThumbnail(file);

              const resp = await postDTO(
                `/api/websites/${websiteId}/media/upload`,
                UploadMediaResponseDTO,
                () => new UploadMediaDTO(
                  file.name,
                  file.size,
                  fileType,
                  thumbnail ? { size: thumbnail.size, type: 'image/png' } : null
                )
              );

              if (resp.status !== 200) {
                throw new Error(resp.body.error || 'An error occurred');
              }

              const handleUploadProgress = (key: keyof UploadMetadata, progress) => {
                setUploadProgress((current) => ({
                  ...current,
                  [key]: progress
                }));
              };

              const uploads = [
                s3Upload(
                  resp.body.image.url,
                  fileType,
                  file,
                  (p) => handleUploadProgress('file', p)
                ),
                thumbnail && resp.body.thumbnail && s3Upload(
                  resp.body.thumbnail.url,
                  thumbnail.type,
                  thumbnail,
                  (p) => handleUploadProgress('thumbnail', p)
                )
              ].filter(Boolean);

              uploadBytes.current = {
                file: file.size,
                thumbnail: thumbnail ? thumbnail.size : 0
              };

              const uploaded = await Promise.all(uploads);
              if (!uploaded.every((upload) => upload.status === 200)) {
                throw new Error('Failed to upload file');
              }

              const confirmResp = await postDTO(
                `/api/websites/${websiteId}/media/upload/confirm`,
                ConfirmMediaUploadResponseDTO,
                () => new ConfirmMediaUploadDTO(
                  resp.body.id,
                  {
                    image: {
                      name: resp.body.image.origFileName,
                      s3Name: resp.body.image.name,
                      size: file.size,
                      type: fileType
                    },
                    thumbnail: thumbnail && resp.body.thumbnail ? {
                      s3Name: resp.body.thumbnail.name
                    } : undefined
                  },
                  resp.body.hmac
                )
              );

              if (confirmResp.status === 200) {
                setUsedStorage((v) => v + file.size);
              }

              handleFormResponseNotification(confirmResp);
              setUploading(false);
            } catch (e) {
              setError(e.message || 'An error occurred');
              setUploading(false);
            }
          }}
          onReject={(files) => setError(files[0].errors[0].message)} maxSize={config.maxSize}>
          <Stack align="center" style={{ pointerEvents: 'none' }}>
            <Box>
              <Dropzone.Accept>
                <IconUpload
                  style={{ width: rem(52), height: rem(52), color: 'var(--mantine-color-blue-6)' }}
                  stroke={1.5} />
              </Dropzone.Accept>
              <Dropzone.Reject>
                <IconX
                  style={{ width: rem(52), height: rem(52), color: 'var(--mantine-color-red-6)' }}
                  stroke={1.5} />
              </Dropzone.Reject>
              <Dropzone.Idle>
                <IconFileUpload
                  style={{ width: rem(52), height: rem(52), color: 'var(--mantine-color-dimmed)' }}
                  stroke={1.5} />
              </Dropzone.Idle>
            </Box>

            <Stack align="center" gap={0}>
              <Text size="xl">
                Drag file here or click to select a file
              </Text>
              <Text size="sm" c="dimmed">
                Maximum size: {bytesToReadableUnits(config.maxSize)}
              </Text>
            </Stack>
          </Stack>
        </Dropzone>
        {uploading && <Progress value={calculateUploadProgress(uploadBytes.current, uploadProgress)} />}
      </Stack>
    </Modal>
  );
}
