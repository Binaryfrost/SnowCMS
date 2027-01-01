import { TextInput } from '@mantine/core';
import { v7 as uuid } from 'uuid';
import FlexGrow from '../../../client/components/FlexGrow';
import InputArray, { InputArrayProps } from './InputArray';

export type KeyValuePair = [string, string]
export type KeyValueEntry = [string, KeyValuePair]

export function createKeyValueEntries(pairs: KeyValuePair[]): KeyValueEntry[] {
  return (pairs || []).map(([key, value]) => [uuid(), [key, value]]);
}

export function stripKeyValueIds(entries: KeyValueEntry[]): KeyValuePair[] {
  return entries.map(([, pair]) => pair);
}

export interface KeyValueInputArrayProps extends Pick<InputArrayProps<any>, 'name' | 'description' | 'error' | 'required' | 'maxInputs'> {
  value: KeyValueEntry[]
  labels?: [string, string]
  maxKeyLength?: number
  maxValueLength?: number
  onChange: ((entries: KeyValueEntry[] | ((current: KeyValueEntry[]) => KeyValueEntry[])) => void)
}

export default function KeyValueInputArray({
  value, labels = ['Key', 'Value'], maxKeyLength, maxValueLength, onChange, ...inputArrayProps
}: KeyValueInputArrayProps) {
  function update(index: number, input: 'key' | 'value', v: string) {
    if (index > value.length - 1) return;
    onChange((entries) => entries.map((entry, i) => {
      if (i !== index) return entry;
      const [id, [key, val]] = entry;
      return [id, input === 'key' ? [v, val] : [key, v]];
    }));
  }

  return (
    <InputArray {...inputArrayProps} inputs={value} getItemId={([id]) => id}
      addInput={() => {
        onChange((entries) => [
          ...entries,
          [uuid(), ['', '']]
        ]);
      }} removeInput={(index) => {
        onChange((entries) => entries.filter((_, i) => i !== index));
      }} onReorder={(from, to) => {
        onChange((entries) => {
          const next = [...entries];
          const [moved] = next.splice(from, 1);
          next.splice(to, 0, moved);
          return next;
        });
      }}>
      {([, [key, val]], index) => (
        <>
          <FlexGrow>
            <TextInput label={labels[0]} value={key}
              maxLength={maxKeyLength || undefined}
              onChange={(e) => update(index, 'key', e.target.value)} />
          </FlexGrow>

          <FlexGrow>
            <TextInput label={labels[1]} value={val}
              maxLength={maxValueLength || undefined}
              onChange={(e) => update(index, 'value', e.target.value)} />
          </FlexGrow>
        </>
      )}
    </InputArray>
  );
}
