import { ExpressError, Input, useInputValidator, useSettingsHandler } from '@binaryfrost/snowcms';
import { NumberInput, Stack } from '@mantine/core';

interface NumberInputSettings {
  minimum: number
  maximum: number
}

const input: Input<number | undefined, NumberInputSettings> = {
  id: 'number',
  name: 'Number',
  description: 'Allows inputting an integer number',

  serialize: (v) => v?.toString(10) || '',
  deserialize: (v) => v !== '' ? parseInt(v, 10) : undefined,

  renderInput: ({
    name, description, required, settings, value, onChange, registerValidator, unregisterValidator
  }) => {
    const { minimum, maximum } = settings;
    const error = useInputValidator((v) => {
      // 0 is a valid input
      if (required && !v && v !== 0) return `${name} is required`;
      if (!v) return null;
      if (minimum && v < minimum) return `${name} must be at least ${minimum}`;
      if (maximum && v > maximum) return `${name} must be at most ${maximum}`;
      return null;
    }, registerValidator, unregisterValidator);

    return (
      <NumberInput
        label={name}
        description={description}
        required={required}
        min={minimum || undefined}
        max={maximum || undefined}
        error={error}
        allowDecimal={false}
        value={value}
        onChange={(v) => onChange(typeof v === 'number' ? v : undefined)} />
    );
  },

  validate: (serializedValue, required, settings, req) => {
    if (required && !serializedValue) {
      throw new ExpressError('Required Number Input does not have a value');
    }

    const value = input.deserialize!(serializedValue);
    if (!value) return;
    const { minimum, maximum } = settings!;

    if (minimum && value < minimum) {
      throw new ExpressError('Number Input value is smaller than allowed');
    }

    if (maximum && value > maximum) {
      throw new ExpressError('Number Input value is larger than allowed');
    }
  },

  defaultSettings: {
    minimum: 0,
    maximum: 0
  },

  renderSettings: ({ settings, onChange, registerValidator, unregisterValidator }) => {
    const errors = useInputValidator<NumberInputSettings>(
      (v) => ({
        minimum: v.minimum < 0 ? 'Minimum must be positive' : null,
        maximum: v.maximum < 0 ? 'Maximum must be positive' : null
      }),
      registerValidator,
      unregisterValidator
    );

    const changeSetting = useSettingsHandler(settings, onChange);

    return (
      <Stack>
        <NumberInput label="Minimum" allowDecimal={false}
          description="Set to 0 to disable minimum" required
          error={errors?.minimum} value={settings.minimum}
          onChange={(v) => changeSetting('minimum', typeof v === 'number' ? v : 0)} />

        <NumberInput label="Maximum" allowDecimal={false}
          description="Set to 0 to disable maximum" required
          error={errors?.maximum} value={settings.maximum}
          onChange={(v) => changeSetting('maximum', typeof v === 'number' ? v : 0)} />
      </Stack>
    );
  },

  validateSettings: (settings, req) => {
    if (typeof settings.minimum !== 'number') {
      throw new ExpressError('Minimum must be a number');
    }
    if (typeof settings.maximum !== 'number') {
      throw new ExpressError('Maximum must be a number');
    }

    if (settings.minimum < 0) {
      throw new ExpressError('Minimum cannot be negative');
    }
    if (settings.maximum < 0) {
      throw new ExpressError('Maximum cannot be negative');
    }
  },

  renderHtml: (value) =>  value
}

export default input;
