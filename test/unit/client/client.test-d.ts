import { describe, expectTypeOf, it } from 'vitest';
import type SnowCMSClient from '@binaryfrost/snowcms-client';
import CollectionEntryWithRenderedDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithRenderedDataDTO';
import CreateUpdateCollectionEntryDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CreateUpdateCollectionEntryDTO';
import CollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftDTO';
import CreateUpdateCollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CreateUpdateCollectionEntryDraftDTO';

interface TypedEntryData {
  title: string
  views: number
}

declare const client: SnowCMSClient;
declare const json: any;

describe('SnowCMSClient types', () => {
  it('types collection entry data', () => {
    expectTypeOf(client.getCollectionEntriesData<TypedEntryData>([]))
      .resolves.toEqualTypeOf<{
        id: string
        collectionId: string
        createdAt: number
        updatedAt: number
        data: TypedEntryData
      }[]>();

    expectTypeOf(client.getCollectionEntriesData([]))
      .resolves.toEqualTypeOf<{
        id: string
        collectionId: string
        createdAt: number
        updatedAt: number
        data: Record<string, any>
      }[]>();
  });

  it('types rendered collection entry responses as plain JSON', () => {
    expectTypeOf(client.getCollectionEntry('c1', 'e1'))
      .resolves.not.toHaveProperty('clone');
    expectTypeOf(client.getCollectionEntryBySlug('c1', 'slug'))
      .resolves.not.toHaveProperty('clone');
  });

  it('preserves generic data types through DTOs', () => {
    const rendered = CollectionEntryWithRenderedDataDTO.fromJSON<TypedEntryData>(json);
    expectTypeOf(rendered.data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(rendered.toJSON().data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(rendered.clone().data).toEqualTypeOf<TypedEntryData>();

    const entry = CreateUpdateCollectionEntryDTO.fromJSON<TypedEntryData>(json);
    expectTypeOf(entry.data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(entry.toJSON().data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(entry.clone().data).toEqualTypeOf<TypedEntryData>();

    const draft = CollectionEntryDraftDTO.fromJSON<TypedEntryData>(json);
    expectTypeOf(draft.data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(draft.toJSON().data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(draft.clone().data).toEqualTypeOf<TypedEntryData>();

    const draftInput = CreateUpdateCollectionEntryDraftDTO.fromJSON<TypedEntryData>(json);
    expectTypeOf(draftInput.data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(draftInput.toJSON().data).toEqualTypeOf<TypedEntryData>();
    expectTypeOf(draftInput.clone().data).toEqualTypeOf<TypedEntryData>();

    expectTypeOf(CollectionEntryWithRenderedDataDTO.fromJSON(json).data)
      .toEqualTypeOf<Record<string, any>>();
  });
});

export function assertRejectsPrimitiveData() {
  // @ts-expect-error data must be an object
  const rendered = new CollectionEntryWithRenderedDataDTO('e1', 'c1', 100, 200, 'text');
  // @ts-expect-error generic data must be an object
  CollectionEntryWithRenderedDataDTO.fromJSON<'text'>(json);
  // @ts-expect-error data must be an object
  const entry = new CreateUpdateCollectionEntryDTO('text');
  // @ts-expect-error generic data must be an object
  CreateUpdateCollectionEntryDTO.fromJSON<'text'>(json);
  // @ts-expect-error data must be an object
  const draft = new CollectionEntryDraftDTO('d1', null, 'c1', 100, 200, 'text');
  // @ts-expect-error generic data must be an object
  CollectionEntryDraftDTO.fromJSON<'text'>(json);
  // @ts-expect-error data must be an object
  const draftInput = new CreateUpdateCollectionEntryDraftDTO('text');
  // @ts-expect-error generic data must be an object
  CreateUpdateCollectionEntryDraftDTO.fromJSON<'text'>(json);
  // @ts-expect-error entry data must be an object
  client.getCollectionEntriesData<'text'>([]);

  return [rendered, entry, draft, draftInput];
}
