import { useState } from 'react';
import { Checkbox, Select, Stack } from '@mantine/core';
import type { Input } from '../InputRegistry';
import { useInputValidator, useSettingsHandler } from './hooks';
import KeyValueInputArray, {
  createKeyValueEntries,
  KeyValueEntry,
  stripKeyValueIds
} from './common/KeyValueInputArray';
import ExpressError from '../errors/base/ExpressError';

interface SelectInputSettings {
  options: [string, string][]
}

const input: Input<string, SelectInputSettings> = {
  id: 'select',
  name: 'Select',

  deserialize: (data) => data,
  serialize: (data) => data,

  renderInput: ({
    name, description, value, required, settings, onChange, registerValidator, unregisterValidator
  }) => {
    const error = useInputValidator((v) => (!v && required ? `${name} is required` : null), registerValidator, unregisterValidator);

    return (
      <Select
        label={name}
        description={description}
        value={value}
        data={settings.options.map(([value, label]) => ({
          label,
          value
        }))}
        required={required}
        error={error}
        onChange={onChange}
        allowDeselect={false}
        searchable />
    );
  },

  validate: (serializedValue, required, settings) => {
    if (!serializedValue && required) {
      throw new ExpressError('Empty value for Select Input');
    }

    if (serializedValue && !settings.options.map(([key]) => key).includes(serializedValue)) {
      throw new ExpressError('Invalid option selected');
    }
  },

  defaultSettings: {
    options: [],
  },

  renderSettings: ({ settings, onChange, registerValidator, unregisterValidator }) => {
    const errors = useInputValidator((v) => ({
      options: (() => {
        if (!v.options || v.options.length === 0) return 'At least one option must be set';
        if (v.options?.some(([key, value]) => !key?.trim() || !value?.trim())) {
          return 'A key or value was left empty';
        }
      })()
    }), registerValidator, unregisterValidator);
    const setSetting = useSettingsHandler(settings, onChange);
    const [entries, setEntries] = useState<KeyValueEntry[]>(
      () => createKeyValueEntries(settings.options || [])
    );

    return (
      <Stack>
        <KeyValueInputArray
          name="Options"
          value={entries}
          labels={['Value', 'Label']}
          onChange={((v) => {
            const next = typeof v === 'function' ? v(entries) : v;
            setEntries(next);
            setSetting('options', stripKeyValueIds(next));
          })}
          error={errors?.options}
          required />
      </Stack>
    );
  },

  renderHtml: (value) => value
};

export default input;
