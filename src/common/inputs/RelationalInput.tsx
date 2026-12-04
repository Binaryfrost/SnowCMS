import { useParams } from 'react-router-dom';
import { Checkbox, Select, Text } from '@mantine/core';
import CollectionListDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionListDTO';
import CollectionEntryListDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryListDTO';
import type CollectionDTO from '@binaryfrost/snowcms-client/dto/collection/CollectionDTO';
import type CollectionEntryWithMetadataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithMetadataDTO';
import type { Input } from '../InputRegistry';
import DataGetter from '../../client/components/DataGetter';
import { shortenUuid } from '../../client/components/ShortUuid';
import FormSkeleton from '../../client/components/FormSkeleton';
import ExpressError from '../errors/base/ExpressError';
import { serverGetAllPagesFetch, serverInputFetch } from '../plugins/plugins';
import { useInputValidator, useSettingsHandler } from './hooks';

/*
 * Setting field to select other collection. In Collection Entry, allow selecting specific entry
 * of that other collection, showing the title (or ID if title is not set) and storing the ID.
 * Return the referenced Collection Entry object in the API.
 */

interface RelationalInputSettings {
  collectionId: string
}

const input: Input<string, RelationalInputSettings> = {
  id: 'relational',
  name: 'Relational Input',

  deserialize: (data) => data,
  serialize: (data) => data,

  renderInput: ({
    name, description, value, required, settings, onChange, registerValidator, unregisterValidator
  }) => {
    const { websiteId } = useParams();
    const error = useInputValidator(
      (v) => (required && !v ? `${name} is required` : null),
      registerValidator,
      unregisterValidator
    );

    return settings.collectionId ? (
      <DataGetter.AllPages<CollectionEntryWithMetadataDTO>
        dto={CollectionEntryListDTO}
        skeletonComponent={<FormSkeleton inputs={1} withButton={false} />}
        listKey="entries"
        url={`/api/websites/${websiteId}/collections/${settings.collectionId}/entries`}>
        {(entries) => (
          <Select label={name} description={description}
            data={entries.map((e) => ({
              value: e.id,
              label: `${e.title || 'Untitled Entry'} (${shortenUuid(e.id)})`
            }))} required={required} error={error}
            value={value} onChange={onChange} />
        )}
      </DataGetter.AllPages>
    ) : (
      <Text c="red">No Collection selected</Text>
    );
  },

  defaultSettings: {
    collectionId: ''
  },

  renderSettings: ({ settings, onChange, registerValidator, unregisterValidator }) => {
    const { websiteId, collectionId } = useParams();
    const errors = useInputValidator(
      (v) => ({
        collectionId: (!v.collectionId ? 'Collection is required' : null)
      }),
      registerValidator,
      unregisterValidator
    );

    const setSetting = useSettingsHandler(settings, onChange);

    return (
      <DataGetter.AllPages<CollectionDTO> dto={CollectionListDTO} url={`/api/websites/${websiteId}/collections`}
        listKey="collections"
        skeletonNum={1}>
        {(collections) => (
          <Select label="Collection" required data={collections
            .filter((c) => c.id !== collectionId)
            .map((c) => ({
              value: c.id,
              label: `${c.name} (${shortenUuid(c.id)})`
            }))} searchable nothingFoundMessage="No collection found with that name"
            error={errors?.collectionId} value={settings.collectionId}
            onChange={(v) => setSetting('collectionId', v)} />
        )}
      </DataGetter.AllPages>
    );
  },

  validate: async (stringifiedValue, required, settings, req) => {
    if (required && !stringifiedValue) {
      throw new Error('Required Relational Input does not have a value');
    }

    const value = input.deserialize?.(stringifiedValue);
    if (!value || !settings?.collectionId) return;

    const resp = await serverInputFetch(
      req,
      `/api/websites/${req.params.websiteId}/collections` +
      `/${settings.collectionId}/entries/${value}`);

    if (resp.status !== 200) {
      throw new ExpressError('Relational Input referenced non-existent entry');
    }
  },

  validateSettings: async (settings, req) => {
    if (!settings.collectionId) {
      throw new ExpressError('Collection ID is required');
    }

    if (typeof settings.collectionId !== 'string') {
      throw new ExpressError('Collection ID must be a string');
    }

    if (settings.collectionId === req.params.collectionId) {
      throw new ExpressError('Cannot reference same Collection');
    }

    const collections = await serverGetAllPagesFetch<CollectionDTO>(
      req,
      `/api/websites/${req.params.websiteId}/collections`,
      'collections'
    );

    if (collections.filter((c) => c.id === settings.collectionId).length === 0) {
      throw new ExpressError('Collection with that ID does not exist');
    }
  },

  renderHtml: async (value, settings, req) => {
    if (!value || !settings?.collectionId) return null;

    return {
      collection: settings.collectionId,
      entry: value
    };
  }
};

export default input;
