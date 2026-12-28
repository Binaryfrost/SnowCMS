import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Group, Progress, Stack, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useDisclosure } from '@mantine/hooks';
import { IconUpload } from '@tabler/icons-react';
import MediaConfigDTO from '@binaryfrost/snowcms-client/dto/media/MediaConfigDTO';
import MediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/MediaSettingsDTO';
import type MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import HeaderWithAddButton from '../../components/HeaderWithAddButton';
import Page from '../../components/Page';
import { getDTO } from '../../util/api';
import GenericSkeleton from '../../components/GenericSkeleton';
import { bytesToReadableUnits } from '../../util/media';
import MediaGallery from '../../components/MediaGallery';
import MediaUploadForm from '../../components/forms/MediaUploadForm';
import useRefresh from '../../util/refresh';
import SearchInput from '../../components/SearchInput';
import MediaStorageUsage from '../../components/MediaStorageUsage';

export async function getMediaConfig(websiteId: string): Promise<MediaConfigDTO> {
  const resp = await getDTO(`/api/websites/${websiteId}/media/config`, MediaConfigDTO);

  if (resp.status !== 200) {
    notifications.show({
      message: `Failed to load media config: ${resp.body.error || 'An error occurred'}`,
      color: 'red'
    });
    return null;
  }

  return resp.body;
}

export async function getMediaSettings(websiteId: string): Promise<MediaSettingsDTO | null> {
  const resp = await getDTO(`/api/websites/${websiteId}/media/settings`, MediaSettingsDTO);
  return resp.status === 200 ? resp.body : null;
}

export function Component() {
  const { websiteId } = useParams();
  const refresh = useRefresh();
  const [search, setSearch] = useState('');
  const [config, setConfig] = useState<MediaConfigDTO>(null);
  const [mediaFilter, setMediaFilter] = useState<MediaFilterDTO>(null);
  const [opened, { open, close }] = useDisclosure(false);
  const [mediaDisabled, setMediaDisabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setConfig(null);
    setMediaDisabled(false);
    setMediaFilter(null);

    getMediaConfig(websiteId).then((m) => {
      if (cancelled) return;

      if (!m) {
        setMediaDisabled(true);
        return;
      }

      setConfig(m);
    });

    getMediaSettings(websiteId).then((settings) => {
      if (!cancelled && settings) {
        setMediaFilter(settings.mediaFilter);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [websiteId]);

  const storagePercentage = config ? (config.usedStorage / config.maxStorage) * 100 : 0;
  const warnPercentage = 90;
  const storageFull = config?.usedStorage >= config?.maxStorage;

  return (
    <Page title="Media">
      <Group justify="space-between" mb="sm">
        <HeaderWithAddButton tooltipLabel={storageFull ? 'Storage Full' : 'Upload Media'}
          titleProps={{
            children: 'Media'
          }} actionIconProps={{
            children: <IconUpload />,
            disabled: !config || storageFull,
            onClick: open
          }} iconButtonProps={{
            role: 'USER'
          }} />
        {!mediaDisabled && <SearchInput setSearch={setSearch} />}
      </Group>

      <Stack gap="sm">
        {!mediaDisabled && <MediaStorageUsage config={config} />}
        <MediaGallery websiteId={websiteId} refresh={refresh} search={search} />
      </Stack>

      {config && (
        <MediaUploadForm websiteId={websiteId} config={config} opened={opened} mediaFilter={mediaFilter} close={() => {
          close();
          setTimeout(() => {
            refresh();
          });
        }} />
      )}
    </Page>
  );
}
