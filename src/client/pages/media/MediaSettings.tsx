import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Select, Stack, TagsInput, Title } from '@mantine/core';
import MediaFilterDTO from '@binaryfrost/snowcms-client/dto/media/MediaFilterDTO';
import MediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/MediaSettingsDTO';
import UpdateMediaSettingsDTO from '@binaryfrost/snowcms-client/dto/media/UpdateMediaSettingsDTO';
import UpdateMediaSettingsResponseDTO from '@binaryfrost/snowcms-client/dto/media/UpdateMediaSettingsResponseDTO';
import Page from '../../components/Page';
import DataGetter from '../../components/DataGetter';
import FormSkeleton from '../../components/FormSkeleton';
import { putDTO } from '../../util/api';
import { handleFormResponseNotification } from '../../util/form';

interface MediaSettingsFormProps {
  websiteId: string
  settings: MediaSettingsDTO
}

function MediaSettingsForm({ websiteId, settings }: MediaSettingsFormProps) {
  const [filterType, setFilterType] = useState<'allow' | 'block'>(
    settings.mediaFilter?.type || 'block'
  );
  const [mimeTypes, setMimeTypes] = useState<string[]>(
    settings.mediaFilter?.mimeTypes || []
  );
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const resp = await putDTO(
      `/api/websites/${websiteId}/media/settings`,
      UpdateMediaSettingsResponseDTO,
      () => new UpdateMediaSettingsDTO(new MediaFilterDTO(filterType, mimeTypes))
    );
    handleFormResponseNotification(resp);
    setSaving(false);
  }

  return (
    <Stack>
      <Select
        label="Filter Type"
        description="Allow only the listed mime types, or block them from being uploaded"
        data={[
          { value: 'allow', label: 'Allow' },
          { value: 'block', label: 'Block' }
        ]}
        value={filterType}
        onChange={(value) => setFilterType((value as 'allow' | 'block') || 'block')}
      />
      <TagsInput
        label="Mime Types"
        description="The built-in block list always applies regardless of this filter"
        data={['image/*', 'image/png', 'image/jpeg']}
        splitChars={[',', ' ']}
        value={mimeTypes}
        onChange={setMimeTypes}
      />
      <Button onClick={save} loading={saving}>
        Save Media Settings
      </Button>
    </Stack>
  );
}

export function Component() {
  const { websiteId } = useParams();

  return (
    <Page title="Media Settings">
      <Title>Media Settings</Title>
      <DataGetter<MediaSettingsDTO>
        key={websiteId}
        dto={MediaSettingsDTO}
        url={`/api/websites/${websiteId}/media/settings`}
        skeletonComponent={<FormSkeleton inputs={2} />}
      >
        {({ data: settings }) => (
          <MediaSettingsForm websiteId={websiteId} settings={settings} />
        )}
      </DataGetter>
    </Page>
  );
}
