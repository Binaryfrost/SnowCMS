import { Box, Checkbox, Code, List, Text, TextInput } from '@mantine/core';
import SafeUrlResultDTO from '@binaryfrost/snowcms-client/dto/security/SafeUrlResultDTO';
import type { Input } from '../InputRegistry';
import ExpressError from '../errors/base/ExpressError';
import { useInputValidator, useSettingsHandler } from './hooks';
import { serverInputFetch } from '../plugins/plugins';
import { UNSAFE_SOURCE_HEADER } from '../constants';
import Logger from '../Logger';

const logger = new Logger('RemoteDataInput');

interface RemoteDataSettings {
  url: string
}

const input: Input<string, RemoteDataSettings> = {
  id: 'remote-data',
  name: 'Remote Data',

  serialize: (data) => data,
  deserialize: (data) => data,

  renderInput: ({
    name, description, value, required, settings, onChange, registerValidator, unregisterValidator
  }) => {
    const { url } = settings;
    const error = useInputValidator(
      (v) => {
        if (required && !url && !v) return 'URL is required';
        return null;
      },
      registerValidator,
      unregisterValidator
    );

    return (
      <TextInput label={name}
        description={[description, url &&
          `Leave blank to use default (${url})`].filter(Boolean).join('. ')}
        required={required} error={error} value={value || ''}
        onChange={(e) => onChange(e.target.value)} />
    );
  },

  defaultSettings: {
    url: ''
  },

  renderSettings: ({ settings, onChange }) => {
    const setSetting = useSettingsHandler(settings, onChange);

    return (
      <>
        <Box>
          <Text>
            The following placeholder variables are available:
          </Text>
          <List>
            <List.Item><Code>{'{website}'}</Code>: Website ID</List.Item>
            <List.Item><Code>{'{collection}'}</Code>: Collection ID</List.Item>
            <List.Item><Code>{'{entry}'}</Code>: Entry ID</List.Item>
          </List>
        </Box>
        <TextInput label="URL" description={'URL to request when rendering this Input. ' +
          'If not set, a field will be shown in the Collection Entry form'}
          value={settings.url} onChange={(e) => setSetting('url', e.target.value)} />
      </>
    );
  },

  validate: (stringifiedValue, required) => {
    if (required && !stringifiedValue) {
      throw new Error('Required Remote Data Input does not have a value');
    }
  },

  validateSettings: (settings) => {
    if (settings.url && typeof settings.url !== 'string') {
      throw new ExpressError('URL, if it exists, must be a string');
    }
  },

  renderHtml: async (value, settings, req) => {
    const url = value || settings.url;
    if (!url) return null;

    const { websiteId, collectionId, id } = req.params as any;
    const urlWithPlaceholdersReplaced = url
      .replace(/\{website\}/g, websiteId)
      .replace(/\{collection\}/g, collectionId)
      .replace(/\{entry\}/g, id);

    const safeUrlResp = await serverInputFetch(req, '/api/security/ssrf/check-url', {
      method: 'POST',
      body: JSON.stringify({
        url: urlWithPlaceholdersReplaced
      })
    });
    const safeUrlResult = SafeUrlResultDTO.fromJSON(await safeUrlResp.json());
    if (!safeUrlResult.safe) {
      logger.log(`RemoteDataInput request to ${safeUrlResult.hostname || 'unparseable URL'} for Collection Entry ${id}, Collection ${collectionId}, website ${websiteId} blocked by SSRF filter`);
      return null;
    }

    const resp = await fetch(urlWithPlaceholdersReplaced, {
      headers: {
        // Getting the version here is easier said than done
        'User-Agent': 'SnowCMS/0.0.0',
        [UNSAFE_SOURCE_HEADER]: 'RemoteDataInput'
      }
    });
    if (resp.status >= 400) return null;

    const contentType = resp.headers.get('Content-Type') || 'application/octet-stream';

    if (contentType.includes('text/')) {
      return resp.text();
    }

    if (contentType.includes('application/json')) {
      return resp.json();
    }

    return urlWithPlaceholdersReplaced;
  }
};

export default input;
