import { useEffect, useReducer, useState } from 'react';
import { Box, Button } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconUpload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import type MediaConfigDTO from '@binaryfrost/snowcms-client/dto/media/MediaConfigDTO';
import type MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import MediaGallery, { type MediaGalleryProps } from './MediaGallery';
import { getMediaConfig, getMediaSettings } from '../pages/media/Media';
import MediaUploadForm from './forms/MediaUploadForm';
import SearchInput from './SearchInput';
import { useIsMobile } from '../util/mobile';
import ConditionalFlexDirection from './ConditionalFlexDirection';

export type SelectMediaProps = Omit<MediaGalleryProps, 'refresh'>

export default function SelectMedia({ websiteId, mimeTypes, select }: SelectMediaProps) {
  /*
    We need a way to force the DataGetter to fetch the updated image list.
    Refreshing the page works fine for the media page but not for modals.
  */
  const [key, forceUpdate] = useReducer((x) => x + 1, 0);
  const [search, setSearch] = useState('');
  const [config, setConfig] = useState<MediaConfigDTO>(null);
  const [mediaFilter, setMediaFilter] = useState<MediaFilterDTO>(null);
  const [opened, { open, close }] = useDisclosure(false);
  const [mediaDisabled, setMediaDisabled] = useState(false);
  const isMobile = useIsMobile();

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

  return (
    <Box>
      {!mediaDisabled && (
        <ConditionalFlexDirection group={() => !isMobile} groupProps={{
          align: 'start'
        }} stackProps={{
          mb: 'xs',
          gap: 0
        }}>
          <Button leftSection={<IconUpload />} onClick={() => {
            if (!config) {
              notifications.show({
                message: 'Media features are disabled or config has not yet loaded. Please try again later.',
                color: 'yellow'
              });
              return;
            }
            open();
          }} mb="sm">Upload File</Button>
          <SearchInput setSearch={setSearch} />
        </ConditionalFlexDirection>
      )}

      {config && (
        <MediaUploadForm websiteId={websiteId} config={config}
          opened={opened} mimeTypes={mimeTypes} mediaFilter={mediaFilter} close={() => {
            close();
            forceUpdate();
          }} />
      )}

      <MediaGallery key={key} websiteId={websiteId} select={select}
        refresh={forceUpdate} search={search} mimeTypes={mimeTypes} />
    </Box>
  );
}
