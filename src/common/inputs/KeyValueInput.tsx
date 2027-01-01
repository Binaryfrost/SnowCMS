import { NumberInput, NumberInputProps } from '@mantine/core';
import { Input } from '../InputRegistry';
import ExpressError from '../errors/base/ExpressError';
import { useInputValidator, useSettingsHandler } from './hooks';
import KeyValueInputArray, {
  createKeyValueEntries,
  KeyValueEntry,
  KeyValuePair,
  stripKeyValueIds
} from './common/KeyValueInputArray';

// TODO: Write migration to remove legacy value
type LegacyValue = Record<string, string>
type Value = KeyValueEntry[]

interface KeyValueInputSettings {
  maxInputs?: number
  maxKeyLength?: number
  maxValueLength?: number
}

function isKeyValueEntries(v: unknown): v is Value {
  return Array.isArray(v) && v.every((entry) => Array.isArray(entry) &&
    entry.length === 2 && typeof entry[0] === 'string' && Array.isArray(entry[1]));
}

function toEntries(v: LegacyValue | KeyValuePair[] | Value | null | undefined): Value {
  if (!v) return [];
  if (isKeyValueEntries(v)) return v;
  return createKeyValueEntries(Array.isArray(v) ? v : Object.entries(v));
}

function toPairs(v: LegacyValue | KeyValuePair[] | Value | null | undefined): KeyValuePair[] {
  if (!v) return [];
  if (isKeyValueEntries(v)) return stripKeyValueIds(v);
  if (Array.isArray(v)) return v;
  return Object.entries(v);
}

function LengthInput({ ...p }: NumberInputProps) {
  const lengthLimitDescription = 'Set to 0 to disable length limit';
  return (
    <NumberInput description={lengthLimitDescription} required
      allowNegative={false} allowDecimal={false} {...p} />
  );
}

const input: Input<LegacyValue | Value, KeyValueInputSettings> = {
  id: 'key-value',
  name: 'Key Value',

  deserialize: (value) => toEntries(JSON.parse(value)),
  serialize: (value) => JSON.stringify(toPairs(value)),

  renderInput: ({
    name, description, value, required, settings, onChange, registerValidator, unregisterValidator
  }) => {
    const internalState = toEntries(value);

    const error = useInputValidator(
      (v) => {
        const is = toPairs(v);

        if (required && is.length === 0) {
          return `${input.name} is required`;
        }

        if (is.some(([key, value]) => !key || !value)) {
          return 'Some inputs have an empty key or value';
        }
      },
      registerValidator,
      unregisterValidator
    );

    return (
      <KeyValueInputArray
        name={name}
        description={description}
        error={error}
        required={required}
        maxInputs={settings.maxInputs}
        maxKeyLength={settings.maxKeyLength}
        maxValueLength={settings.maxValueLength}
        value={internalState}
        onChange={(v) => {
          if (typeof v === 'function') {
            onChange(v(internalState));
          } else {
            onChange(v);
          }
        }} />
    );
  },

  defaultSettings: {
    maxInputs: 0,
    maxKeyLength: 0,
    maxValueLength: 0
  },

  renderSettings: ({
    settings, onChange
  }) => {
    const setSetting = useSettingsHandler(settings, onChange);

    return (
      <>
        <LengthInput label="Max Inputs" value={settings.maxInputs}
          onChange={(v: number) => setSetting('maxInputs', v)} />
        <LengthInput label="Max Key Length" value={settings.maxKeyLength}
          onChange={(v: number) => setSetting('maxKeyLength', v)} />
        <LengthInput label="Max Value Length" value={settings.maxValueLength}
          onChange={(v: number) => setSetting('maxValueLength', v)} />
      </>
    );
  },

  validate: (stringifiedValue, required, settings) => {
    if (!stringifiedValue && required) {
      throw new ExpressError('Empty value for Key Value Input');
    }

    const value = input.deserialize(stringifiedValue || '[]');
    if (typeof value !== 'object') {
      throw new ExpressError('Key Value Input must be an object');
    }

    const kvEntries = toPairs(value);

    if (settings.maxInputs > 0 && kvEntries.length > settings.maxInputs) {
      throw new ExpressError('Key Value Input has more inputs than allowed');
    }

    if (kvEntries.some(([k, v]) => !k || !v)) {
      throw new ExpressError('Some inputs have an empty key or value');
    }

    if (settings.maxKeyLength > 0 && kvEntries.some(([k]) => k.length > settings.maxKeyLength)) {
      throw new ExpressError('At least one key of Key Value Input is longer than allowed');
    }

    if (settings.maxValueLength > 0 &&
      kvEntries.some(([, v]) => v.length > settings.maxValueLength)) {
      throw new ExpressError('At least one value of Key Value Input is longer than allowed');
    }
  },

  validateSettings: (settings) => {
    const fieldsToValidate = ['maxInputs', 'maxKeyLength', 'maxValueLength'];
    fieldsToValidate.forEach((field) => {
      if (typeof settings[field] !== 'number') {
        throw new ExpressError(`${field} must be a number`);
      }

      if (settings[field] < 0) {
        throw new ExpressError(`${field} cannot be negative`);
      }
    });
  },

  renderHtml: (value) => {
    const v = toPairs(value);

    return v.reduce((a, [k, v]) => ({
      ...a,
      [k]: v
    }), {});
  }
};

export default input;
